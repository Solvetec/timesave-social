const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../static/v9.js'),'utf8');
function setup(){
 const nodes=new Map(),calls=[],alerts=[];
 const $=id=>{if(!nodes.has(id))nodes.set(id,{value:'',hidden:false,style:{},classList:{toggle(){}},dataset:{},removeAttribute(k){delete this[k]},pause(){},load(){},addEventListener(){}});return nodes.get(id)};
 const ctx=vm.createContext({$,nav(){},showComposerPreview(){},renderMediaChoices(){},auth:'a',media:[{id:'one',mime:'video/mp4'},{id:'two',mime:'video/mp4'}],AbortController,URL,toast:m=>alerts.push(m),fetch:(url,opts)=>new Promise((resolve,reject)=>calls.push({url,opts,resolve,reject}))});
 vm.runInContext(source,ctx);
 const select=id=>{$('v9VideoSource').value=id;return vm.runInContext('v9ChooseVideoSource()',ctx)};
 const resolve=(i,url)=>calls[i].resolve({ok:true,json:async()=>({url})});
 return {ctx,$,calls,alerts,select,resolve};
}
test('same pending source does not restart preview request',async()=>{const t=setup();const a=t.select('one');await t.select('one');assert.equal(t.calls.length,1);t.resolve(0,'/one');await a;assert.equal(t.$('v9PreviewVideo').src,'/one');await t.select('one');assert.equal(t.calls.length,1);});
test('late response cannot overwrite newer selection',async()=>{const t=setup();const a=t.select('one'),b=t.select('two');assert.equal(t.calls[0].opts.signal.aborted,true);t.resolve(1,'/two');await b;t.resolve(0,'/one');await a;assert.equal(t.$('v9PreviewVideo').src,'/two');});
test('failed preview permits retry',async()=>{const t=setup();const a=t.select('one');t.calls[0].reject(Error('failed'));await a;const b=t.select('one');assert.equal(t.calls.length,2);t.resolve(1,'/retry');await b;assert.equal(t.$('v9PreviewVideo').src,'/retry');});
test('session change prevents stale response and reuse',async()=>{const t=setup();const a=t.select('one');t.ctx.auth='b';t.resolve(0,'/old');await a;assert.equal(t.$('v9PreviewVideo').src,undefined);const b=t.select('one');t.resolve(1,'/new');await b;assert.equal(t.$('v9PreviewVideo').src,'/new');});
