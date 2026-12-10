// Run with Node 18+: node --test tests/test_media_preview.cjs
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync('static/v9.js','utf8');
function fixture(){
 const nodes=new Map(), revoked=[], events=[], requests=[];
 const $=id=>{if(!nodes.has(id))nodes.set(id,{value:'',hidden:false,src:'',style:{setProperty(){}},dataset:{},classList:{toggle(){}},closest(){return null},pause(){this.paused=true},load(){this.loads=(this.loads||0)+1},removeAttribute(k){delete this[k]},addEventListener(){}});return nodes.get(id)};
 const ctx=vm.createContext({$,nav(){},showComposerPreview(){},renderMediaChoices(){},auth:'A',media:[{id:'m',mime:'video/mp4'}],AbortController,Event,URL:{revokeObjectURL:u=>revoked.push(u)},document:{dispatchEvent:e=>events.push(e.type)},fetch:(url,opt)=>new Promise(resolve=>requests.push({resolve,opt})),toast(){}});
 vm.runInContext(source,ctx);$('composerMedia').value=$('v9VideoSource').value='m';
 return {$,ctx,revoked,events,requests,run:s=>vm.runInContext(s,ctx)};
}
const tick=()=>new Promise(r=>setImmediate(r));
const response=url=>({ok:true,json:async()=>({url})});
test('logout aborts both requests and releases existing previews',async()=>{
 const f=fixture();f.run('showComposerPreview();v9ChooseVideoSource();');
 assert.equal(f.requests.length,2);
 f.run("v9VideoPreviewURL='blob:private';v2306ResetMediaPreview();auth='';");
 assert.ok(f.requests.every(r=>r.opt.signal.aborted));
 assert.deepEqual(f.revoked,['blob:private']);
 assert.deepEqual(f.events,['ts-media-session-reset']);
 f.requests.forEach(r=>r.resolve(response('/private')));await tick();
 assert.equal(f.$('composerVideoPreview').src,undefined);assert.equal(f.$('v9PreviewVideo').src,undefined);
});
test('composer never reuses preview from another session for same media id',async()=>{
 const f=fixture();f.run('showComposerPreview()');f.requests[0].resolve(response('/A'));await tick();
 assert.equal(f.$('composerVideoPreview').src,'/A');
 f.run("auth='B';showComposerPreview()");assert.equal(f.requests.length,2);assert.equal(f.$('composerVideoPreview').src,undefined);
 f.requests[1].resolve(response('/B'));await tick();assert.equal(f.$('composerVideoPreview').src,'/B');
});
test('studio ignores old session response',async()=>{
 const f=fixture();f.run('v9ChooseVideoSource()');f.run("auth='B';v9ChooseVideoSource()");
 f.requests[1].resolve(response('/B'));await tick();f.requests[0].resolve(response('/A'));await tick();
 assert.equal(f.$('v9PreviewVideo').src,'/B');
});
