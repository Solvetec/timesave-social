const {test}=require('node:test');const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');
const src=fs.readFileSync(require('path').join(__dirname,'../static/v177.js'),'utf8');
function setup(){const handlers={},frames=new Map();let seq=0;const nodes={v9VideoSource:{value:'a'},v177Scrubber:{value:'0'},v177ClockNow:{}};const vid={duration:.7,currentTime:0,currentSrc:'/a',hidden:false,addEventListener(){}};const ctx=vm.createContext({v177Vid:vid,v177State:{isVideo:true},v9LoadedSource:'a',v9PreviewAuth:'s',auth:'s',v177FmtClock:String,$:id=>nodes[id]&&Object.assign(nodes[id],{addEventListener:(e,f)=>handlers[id+e]=f}),window:{addEventListener(){}},cancelAnimationFrame:id=>frames.delete(id),requestAnimationFrame:f=>{frames.set(++seq,f);return seq;}});vm.runInContext(src.slice(src.indexOf('let v177SeekFrame'),src.indexOf('document.querySelectorAll(\'input[name="v177LengthMode"]\')',src.indexOf('let v177SeekFrame'))),ctx);return{vid,ctx,nodes,handlers,frames,run:s=>vm.runInContext(s,ctx)};}
test('short video bounds and invalid values',()=>{const t=setup();assert.equal(t.run('v177SeekBy(5)'),true);assert.equal(t.vid.currentTime,.7);t.run('v177SeekBy(-5)');assert.equal(t.vid.currentTime,0);assert.equal(t.run('v177SeekTo(NaN)'),false);});
test('stale selection and session rejected',()=>{const t=setup();t.nodes.v9VideoSource.value='b';assert.equal(t.run('v177SeekTo(.5)'),false);t.nodes.v9VideoSource.value='a';t.ctx.auth='other';assert.equal(t.run('v177SeekTo(.5)'),false);});
test('queued slider cancelled on source switch',()=>{const t=setup();t.nodes.v177Scrubber.value='.5';t.handlers.v177Scrubberinput();assert.equal(t.frames.size,1);t.run('v177CancelSeek()');assert.equal(t.frames.size,0);assert.equal(t.vid.currentTime,0);});
test('slider change applies final position',()=>{const t=setup();t.nodes.v177Scrubber.value='.6';t.handlers.v177Scrubberinput();t.handlers.v177Scrubberchange();assert.equal(t.vid.currentTime,.6);assert.equal(t.frames.size,0);});

test('preview rotation swaps canvas dimensions and mirrors after rotation',()=>{
 const code=fs.readFileSync(require('path').join(__dirname,'../static/v1724.js'),'utf8');
 const nodes={v1724Rotation:{value:'90'},v1724Mirror:{checked:true},v9PreviewImage:{style:{}},v9PreviewVideo:{style:{}}};
 const ctx=vm.createContext({$:id=>nodes[id]});
 vm.runInContext(code.slice(code.indexOf('function v1724ApplyPreviewTransform'),code.indexOf("['v1724Speed'")),ctx);
 vm.runInContext('v1724ApplyPreviewTransform()',ctx);
 assert.equal(nodes.v9PreviewImage.style.width,'100cqh');assert.equal(nodes.v9PreviewVideo.style.height,'100cqw');
 assert.equal(nodes.v9PreviewImage.style.transform,'translate(-50%, -50%) scaleX(-1) rotate(90deg)');
 nodes.v1724Rotation.value='0';nodes.v1724Mirror.checked=false;vm.runInContext('v1724ApplyPreviewTransform()',ctx);
 assert.equal(nodes.v9PreviewImage.style.width,'100%');assert.equal(nodes.v9PreviewImage.style.height,'100%');
});

test('blur reuses a bounded canvas and clears on session change',()=>{
 let draws=0; const canvas={style:{},hidden:true,getContext:()=>({drawImage(){draws++;}})};
 const source={videoWidth:1920,videoHeight:1080,currentTime:0,currentSrc:'/video',readyState:2};
 const nodes={v2194BlurCanvas:canvas,v9PreviewVideo:source,v9VideoSource:{value:'a'},v1724Rotation:{value:'90'},v1724Mirror:{checked:true}};
 const ctx=vm.createContext({$:id=>nodes[id],v177State:{isVideo:true},v9PreviewAuth:'s',auth:'s',v9LoadedSource:'a'});
 vm.runInContext(src.slice(src.indexOf('let v2194BlurKey'),src.indexOf('let v177PaintKey')),ctx);
 const paint=()=>vm.runInContext("v2194PaintBlur('blur','none')",ctx);
 paint();assert.equal(canvas.width,320);assert.equal(canvas.height,180);assert.equal(canvas.hidden,false);assert.equal(draws,1);assert.equal(canvas.style.width,'100cqh');
 paint();assert.equal(draws,1);source.currentTime=1;paint();assert.equal(draws,2);
 ctx.auth='other';paint();assert.equal(canvas.hidden,true);
 ctx.auth='s';paint();assert.equal(draws,3);vm.runInContext("v2194PaintBlur('cover','none')",ctx);assert.equal(canvas.hidden,true);
});
test('vivid filter uses export saturation and contrast values',()=>{
 const ctx=vm.createContext({});vm.runInContext(src.slice(src.indexOf('function v2194VideoFilter'),src.indexOf('let v177PaintKey')),ctx);
 assert.equal(vm.runInContext("v2194VideoFilter('vivid',{brightness:0,contrast:100,saturation:100})",ctx),'saturate(1.35) brightness(1.015) contrast(1.08) brightness(1) contrast(1) saturate(1)');
});

test('text preview clamps the visible box to export safe margins',()=>{
 const ctx=vm.createContext({});vm.runInContext(src.slice(src.indexOf('function v2195TextCenter'),src.indexOf('function v177PaintOverlay')),ctx);
 assert.equal(vm.runInContext('v2195TextCenter(5,20)',ctx),13);
 assert.equal(vm.runInContext('v2195TextCenter(95,20)',ctx),87);
 assert.equal(vm.runInContext('v2195TextCenter(50,20)',ctx),50);
 assert.equal(vm.runInContext('v2195TextCenter(50,100)',ctx),53);
});

test('export polling recognizes central API connectivity errors and checks session',()=>{
 const ctx=vm.createContext({auth:'a'});
 vm.runInContext(src.slice(src.indexOf('let v2196PendingExport'),src.indexOf('// Upgrade v9RenderVideo')),ctx);
 for(const msg of ['Keine Internetverbindung. Bitte erneut versuchen, sobald du online bist.','Serverantwort nicht verfügbar. Bitte erneut versuchen.','HTTP 503']){
  ctx.msg=msg;assert.equal(vm.runInContext('v2196RetryablePoll({message:msg})',ctx),true);
 }
 assert.equal(vm.runInContext("v2196RetryablePoll({message:'HTTP 404'})",ctx),false);
 vm.runInContext("v2196ExportSession('a')",ctx);ctx.auth='b';assert.throws(()=>vm.runInContext("v2196ExportSession('a')",ctx),/Anmeldung/);
});

test('export start uncertainty keeps a valid random lookup identifier',()=>{
 const ctx=vm.createContext({crypto:require('node:crypto').webcrypto});
 vm.runInContext(src.slice(src.indexOf('let v2196PendingExport'),src.indexOf('// Upgrade v9RenderVideo')),ctx);
 const id=vm.runInContext('v2198ExportId()',ctx);
 assert.match(id,/^[0-9a-f]{32}$/);
 assert.notEqual(id,vm.runInContext('v2198ExportId()',ctx));
 assert.equal(vm.runInContext("v2198StartUncertain({message:'Verbindung oder Antwort unterbrochen. Bitte prüfen.'})",ctx),true);
 assert.equal(vm.runInContext("v2198StartUncertain({message:'Es läuft bereits ein Videoexport.'})",ctx),false);
});
