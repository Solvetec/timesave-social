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
const billingSource=fs.readFileSync(require('node:path').join(__dirname,'../static/v211.js'),'utf8');
function accessSetup(api){
 const els=Object.fromEntries(['starterAccessNotice','starterAccessTitle','starterAccessText','appShell'].map(k=>[k,{hidden:false,dataset:{}}]));
 const ctx=vm.createContext({auth:'a',api,$o:k=>els[k],window:{},document:{hidden:false},navigator:{onLine:true},AbortController,setTimeout,clearTimeout,Date});
 vm.runInContext(billingSource.slice(billingSource.indexOf('  let accessSeq'),billingSource.indexOf('  function stopVideo')),ctx);
 return {ctx,els,refresh:ctx.window.v2200RefreshAccess};
}
test('starter access distinguishes active, blocked, disabled and unknown',()=>{
 const t=accessSetup(); const state=e=>t.ctx.accessPresentation(e)[0];
 assert.equal(state({enforced:true,features:['core','advanced_video']}),'active');
 assert.equal(state({enforced:true,features:[]}),'blocked');
 assert.equal(state({enforced:false,features:[]}),'test');
 assert.equal(state(null),'unknown');
});
test('starter status ignores stale requests and changed session',async()=>{
 const pending=[];const t=accessSetup(()=>new Promise(r=>pending.push(r)));
 const a=t.refresh(),b=t.refresh();pending[1]({entitlements:{enforced:true,features:[]}});await b;
 pending[0]({entitlements:{enforced:true,features:['core','advanced_video']}});await a;
 assert.equal(t.els.starterAccessNotice.dataset.accessState,'blocked');
 const c=t.refresh();t.ctx.auth='b';pending[2]({entitlements:{enforced:true,features:['core','advanced_video']}});await c;
 assert.equal(t.els.starterAccessNotice.dataset.accessState,'unknown');
});
test('Stripe reconciliation rereads actual access after payment or cancellation',async()=>{
 let active=true; const t=accessSetup(async()=>({entitlements:{enforced:true,features:active?['core','advanced_video']:[]}}));
 await t.refresh(); assert.equal(t.els.starterAccessNotice.dataset.accessState,'active');
 await t.ctx.reconcileAccess(async()=>{active=false;return {payment_status:'paid'};},()=>true);
 assert.equal(t.els.starterAccessNotice.dataset.accessState,'blocked');
 await t.ctx.reconcileAccess(async()=>{active=true;return {entitlements_granted:true};},()=>true);
 assert.equal(t.els.starterAccessNotice.dataset.accessState,'active');
});
test('Stripe reconciliation ignores detached or changed session',async()=>{
 let reads=0; const t=accessSetup(async()=>{reads++;return {};}); let current=true;
 const result=await t.ctx.reconcileAccess(async()=>{current=false;return {payment_status:'paid'};},()=>current);
 assert.equal(result,null);assert.equal(reads,0);
});
test('failed reconciliation rereads access but reports the original error',async()=>{
 const t=accessSetup(async()=>({entitlements:{enforced:true,features:[]}}));
 await assert.rejects(t.ctx.reconcileAccess(async()=>{throw new Error('Stripe unavailable');},()=>true),/Stripe unavailable/);
 assert.equal(t.els.starterAccessNotice.dataset.accessState,'blocked');
});

test('automatic access check updates the server snapshot and skips rapid repeats',async()=>{
 let reads=0, active=false;const t=accessSetup(async()=>{reads++;return {entitlements:{enforced:true,features:active?['core','advanced_video']:[]}};});
 await t.ctx.pollAccess();assert.equal(t.els.starterAccessNotice.dataset.accessState,'blocked');
 active=true;await t.ctx.pollAccess();assert.equal(reads,1);
 vm.runInContext('lastPollAt=-Infinity',t.ctx);await t.ctx.pollAccess();assert.equal(t.els.starterAccessNotice.dataset.accessState,'active');assert.equal(reads,2);
});
test('automatic access skips hidden offline and logged out sessions',async()=>{
 let reads=0;const t=accessSetup(async()=>{reads++;return {};});
 t.ctx.document.hidden=true;await t.ctx.pollAccess();t.ctx.document.hidden=false;t.ctx.navigator.onLine=false;await t.ctx.pollAccess();t.ctx.navigator.onLine=true;t.ctx.auth='';await t.ctx.pollAccess();assert.equal(reads,0);
});
test('automatic access does not overlap or overwrite manual refresh',async()=>{
 const pending=[];const t=accessSetup(()=>new Promise(r=>pending.push(r)));
 const a=t.ctx.pollAccess();await t.ctx.pollAccess();assert.equal(pending.length,1);
 const b=t.refresh();pending[1]({entitlements:{enforced:true,features:[]}});await b;
 pending[0]({entitlements:{enforced:true,features:['core','advanced_video']}});await a;
 assert.equal(t.els.starterAccessNotice.dataset.accessState,'blocked');
});
test('automatic access ignores responses after logout and resets pending request',async()=>{
 let resolve;const t=accessSetup(()=>new Promise(r=>resolve=r));const a=t.ctx.pollAccess();t.ctx.resetAccessPoll();t.ctx.auth='b';resolve({entitlements:{enforced:true,features:['core','advanced_video']}});await a;assert.equal(t.els.starterAccessNotice.dataset.accessState,undefined);
});

const authSource=fs.readFileSync(require('node:path').join(__dirname,'../static/v18.js'),'utf8');
function registrationSetup(fetch){
 const ids=['v18RegCode','v18RegName','v18RegEmail','v18RegPass','v2203RegConfirm','v18RegBtn','v18EmailLoginBtn','loginButton','loginMessage','v2203RegHeading','v2203RegTab','v2203CodeLabel','v2203RegInfo'];
 const els=Object.fromEntries(ids.map(id=>[id,{value:'',textContent:'',disabled:false}]));
 Object.assign(els.v18RegName,{value:'Test'});els.v18RegEmail.value='test@example.com';els.v18RegPass.value=els.v2203RegConfirm.value='password123';
 const ctx=vm.createContext({$:id=>els[id],document:{querySelectorAll:()=>[]},fetch,toast(){}});
 vm.runInContext(authSource.slice(authSource.indexOf('let v18CurrentUser'),authSource.indexOf('// 1. Dark')),ctx);
 vm.runInContext(authSource.slice(authSource.indexOf('async function v18Register()'),authSource.indexOf('// 3. Sync')),ctx);
 let sessions=[];ctx.v18FinishSession=async token=>sessions.push(token);
 return {ctx,els,sessions};
}
test('registration honors configured public signup and invitation mode',()=>{
 const t=registrationSetup();const check=()=>t.ctx.v2203RegistrationError('','Test','test@example.com','password123','password123');
 assert.match(check(),/Einladungscode/);t.ctx.v2203SignupMode(true);assert.equal(check(),'');assert.match(t.els.v2203RegInfo.textContent,/19,99/);t.ctx.v2203SignupMode(false);assert.match(check(),/Einladungscode/);
});
test('registration validates password confirmation and email before sending',async()=>{
 let calls=0;const t=registrationSetup(async()=>{calls++;});t.ctx.v2203SignupMode(true);t.els.v2203RegConfirm.value='different';await t.ctx.v18Register();assert.match(t.els.loginMessage.textContent,/stimmen nicht/);assert.equal(calls,0);t.els.v2203RegConfirm.value='password123';t.els.v18RegEmail.value='invalid';await t.ctx.v18Register();assert.match(t.els.loginMessage.textContent,/E-Mail/);assert.equal(calls,0);
});
test('registration locks manual authentication and rejects a missing session token',async()=>{
 let calls=0,resolve;const t=registrationSetup(()=>{calls++;return new Promise(r=>resolve=r);});t.ctx.v2203SignupMode(true);const p=t.ctx.v18Register();assert.equal(t.els.loginButton.disabled,true);await t.ctx.v18Register();assert.equal(calls,1);resolve({ok:true,json:async()=>({})});await p;assert.match(t.els.loginMessage.textContent,/Serverantwort/);assert.equal(t.sessions.length,0);assert.equal(t.els.loginButton.disabled,false);
});
test('successful registration starts session and clears both password fields',async()=>{
 const t=registrationSetup(async()=>({ok:true,json:async()=>({token:'valid-session',user:{display_name:'Test'}})}));t.ctx.v2203SignupMode(true);await t.ctx.v18Register();assert.deepEqual(t.sessions,['valid-session']);assert.equal(t.els.v18RegPass.value,'');assert.equal(t.els.v2203RegConfirm.value,'');
});
