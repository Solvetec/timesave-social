"""Bound API write bodies before parsing, including chunked uploads."""
from contextlib import nullcontext
from starlette.concurrency import run_in_threadpool
from starlette.datastructures import Headers
from starlette.exceptions import HTTPException
from starlette.formparsers import MultiPartException
from starlette.responses import JSONResponse

MIB = 1024 ** 2
UPLOAD_PATHS = {'/api/media', '/api/tiktok/photos/import', '/api/cloud/migrate'}


def body_limit(path):
    return {'/api/media': 1024 * MIB + 16 * MIB,
            '/api/tiktok/photos/import': 16 * MIB,
            '/api/cloud/migrate': 3 * 1024 * MIB + 16 * MIB}.get(path, 10 * MIB)


class RequestLimits:
    def __init__(self, app, authorize, admission):
        self.app, self.authorize, self.admission = app, authorize, admission

    async def __call__(self, scope, receive, send):
        if scope['type'] != 'http':
            return await self.app(scope, receive, send)
        path = scope['path'].rstrip('/')
        if not path.startswith('/api/') or scope['method'] not in {'POST', 'PUT', 'PATCH', 'DELETE'}:
            return await self.app(scope, receive, send)
        is_upload = path in UPLOAD_PATHS and scope['method'] == 'POST'
        headers = Headers(scope=scope)
        limit = body_limit(path) if is_upload else 10 * MIB
        lengths = headers.getlist('content-length')
        async def reject(status, detail, extra=None):
            await JSONResponse({'detail': detail}, status_code=status, headers=extra)(scope, receive, send)
        if lengths:
            raw = lengths[0]
            if len(lengths) != 1 or not raw.isascii() or not raw.isdecimal() or len(raw) > 20 or headers.get('transfer-encoding'):
                return await reject(400, 'Ungültiger Content-Length-Header.')
            if int(raw) > limit:
                return await reject(413, 'Anfrage überschreitet das zulässige Größenlimit.')
        slot = nullcontext()
        if is_upload:
            try:
                owner = await run_in_threadpool(self.authorize, path, headers)
                slot = self.admission.acquire(owner)
                slot.__enter__()
            except HTTPException as exc:
                return await reject(exc.status_code, exc.detail, exc.headers)
        else:
            slot.__enter__()
        total = 0
        exceeded = False
        replaced = False
        started = False
        detail = 'Anfrage überschreitet das zulässige Größenlimit.'
        multipart = headers.get('content-type', '').lower().startswith('multipart/form-data')

        async def limited_receive():
            nonlocal total, exceeded
            msg = await receive()
            if msg['type'] == 'http.request':
                total += len(msg.get('body', b''))
                if total > limit:
                    exceeded = True
                    # Starlette's multipart parser closes its temporary files on this exception.
                    if multipart:
                        raise MultiPartException(detail)
                    raise HTTPException(413, detail)
            return msg

        async def limited_send(msg):
            nonlocal replaced, started
            if replaced:
                return
            if msg['type'] == 'http.response.start':
                if exceeded:
                    replaced = True
                    await reject(413, detail)
                    return
                started = True
            await send(msg)

        try:
            await self.app(scope, limited_receive, limited_send)
        except (HTTPException, MultiPartException):
            if not exceeded or started:
                raise
            if not replaced:
                await reject(413, detail)
        finally:
            slot.__exit__(None, None, None)
