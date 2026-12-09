const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const html=fs.readFileSync(require('node:path').join(__dirname,'../static/index.html'),'utf8');
const source=html.slice(html.indexOf('async function api(url,opt={})'),html.indexOf('\nconst json='));
function setup(responses){
 let calls=0; const ctx=vm.createContext({auth:'a',navigator:{onLine:true},TypeError,window:{addEventListener(){}},setTimeout:f=>f(),fetch:async()=>{const r=responses[calls++];if(r instanceof Error)throw r;return typeof r==='function'?r():r;}});
 vm.runInContext(source,ctx);return {ctx,api:ctx.api,calls:()=>calls};
}
const ok={ok:true,json:async()=>({ok:true})};
const err=status=>({ok:false,status,json:async()=>({detail:'Fehler'})});
test('safe read retries temporary gateway error once',async()=>{const t=setup([err(503),ok]);assert.equal((await t.api('/api/jobs')).ok,true);assert.equal(t.calls(),2);});
test('safe read retries network failure once',async()=>{const t=setup([new TypeError('network'),ok]);await t.api('/api/media');assert.equal(t.calls(),2);});
test('writes never replay',async()=>{const t=setup([new TypeError('network'),ok]);await assert.rejects(t.api('/api/jobs',{method:'POST'}),/Status prüfen/);assert.equal(t.calls(),1);});
test('unlisted reads and auth errors never replay',async()=>{const a=setup([err(503),ok]);await assert.rejects(a.api('/api/storage/backup'));assert.equal(a.calls(),1);const b=setup([err(401),ok]);await assert.rejects(b.api('/api/jobs'),/Fehler/);assert.equal(b.calls(),1);});
test('offline does not retry',async()=>{const t=setup([new TypeError('network'),ok]);t.ctx.navigator.onLine=false;await assert.rejects(t.api('/api/jobs'),/Keine Internetverbindung/);assert.equal(t.calls(),1);});
test('session change prevents stale response',async()=>{const t=setup([()=>{t.ctx.auth='b';return ok;}]);await assert.rejects(t.api('/api/jobs'),/Anmeldung/);});
test('aborted request is not retried',async()=>{const e=new Error('aborted');e.name='AbortError';const t=setup([e,ok]);await assert.rejects(t.api('/api/jobs',{signal:{aborted:true}}),/aborted/);assert.equal(t.calls(),1);});
test('successful response with broken JSON is not treated as success',async()=>{const t=setup([{ok:true,json:async()=>{throw new SyntaxError('bad json');}}]);await assert.rejects(t.api('/api/jobs'),/Serverantwort/);});
