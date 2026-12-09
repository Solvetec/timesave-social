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
