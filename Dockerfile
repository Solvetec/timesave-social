FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    TZ=Europe/Berlin \
    APP_TIMEZONE=Europe/Berlin \
    TIMESAVE_CLOUD_MODE=1 \
    TIMESAVE_FREE_PREVIEW=1 \
    TIMESAVE_DATA_DIR=/var/data/timesave \
    UVICORN_LIMIT_CONCURRENCY=100 \
    UVICORN_TIMEOUT_KEEP_ALIVE=15 \
    UVICORN_FORWARDED_ALLOW_IPS="*"

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        ffmpeg \
        fonts-dejavu-core \
        ca-certificates \
        tzdata \
        util-linux \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system --gid 10001 appuser \
    && useradd --system --uid 10001 --gid appuser --home /opt/timesave --shell /usr/sbin/nologin appuser \
    && mkdir -p /var/data/timesave /tmp/timesave \
    && chown -R appuser:appuser /var/data/timesave /tmp/timesave

WORKDIR /opt/timesave

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY --chown=appuser:appuser app ./app
COPY --chown=appuser:appuser static ./static

EXPOSE 10000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD python -c "import os, urllib.request; urllib.request.urlopen(f'http://127.0.0.1:{os.environ.get(\"PORT\", \"10000\")}/api/health', timeout=4)" || exit 1

# Initial ownership migration only; fail closed rather than ignoring permission errors.
CMD ["sh", "-c", "set -eu; data=\"${TIMESAVE_DATA_DIR:-/var/data/timesave}\"; mkdir -p \"$data\" /tmp/timesave; if [ \"$(stat -c %u \"$data\")\" != 10001 ]; then chown -R appuser:appuser \"$data\"; fi; chown appuser:appuser /tmp/timesave; setpriv --reuid=10001 --regid=10001 --init-groups --no-new-privs sh -c 'test -r \"$1\" && test -w \"$1\" && test -x \"$1\" && test -w /tmp/timesave' sh \"$data\"; exec setpriv --reuid=10001 --regid=10001 --init-groups --no-new-privs uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-10000} --workers 1 --proxy-headers --forwarded-allow-ips \"${UVICORN_FORWARDED_ALLOW_IPS:-*}\" --limit-concurrency ${UVICORN_LIMIT_CONCURRENCY:-100} --timeout-keep-alive ${UVICORN_TIMEOUT_KEEP_ALIVE:-15} --timeout-graceful-shutdown 30"]
