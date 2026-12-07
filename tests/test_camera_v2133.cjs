const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
let code = fs.readFileSync('static/v197.js','utf8');
code = code.replace("  window.addEventListener('beforeunload', stopStream);", "  globalThis.testCamera = { camState, getOutputDimensions, drawVideoToCanvas, buildVideoConstraints };\n  window.addEventListener('beforeunload', stopStream);");
const context = {window:{addEventListener(){}}, document:{readyState:'loading',addEventListener(){}}};
vm.createContext(context); vm.runInContext(code,context);
const {camState,getOutputDimensions,drawVideoToCanvas,buildVideoConstraints}=context.testCamera;
for(const [quality,short] of [['hd',720],['fhd',1080]]) {
 camState.quality=quality;
 for(const [aspect,w,h] of [['9:16',short,short*16/9],['16:9',short*16/9,short],['1:1',short,short],['4:5',short,short*1.25]]) {
  const d=getOutputDimensions(aspect); assert.equal(d.dw,w); assert.equal(d.dh,h); assert.equal(d.dw/d.dh,d.ratio);
  camState.aspect=aspect;
  for(const angle of [0,90,180,270]) {
   camState.extraRotateDeg=angle; let drawn;
   const canvas={width:0,height:0,getContext(){return {save(){},restore(){},translate(){},rotate(){},scale(){},drawImage(...a){drawn=a;}}}};
   drawVideoToCanvas({videoWidth:1920,videoHeight:1080},canvas);
   assert.equal(canvas.width,w); assert.equal(canvas.height,h);
   const swap=angle%180!==0; assert.ok((swap?drawn[4]:drawn[3])+1e-8>=w); assert.ok((swap?drawn[3]:drawn[4])+1e-8>=h);
  }
 }
 assert.equal(buildVideoConstraints().frameRate.ideal,30);
}
for(const zoom of [1,1.5,2,3]) {
 camState.zoom=zoom;camState.aspect='16:9';camState.extraRotateDeg=0;camState.quality='hd';camState.brightness=120;let args,filter;
 const ctx={save(){},restore(){},translate(){},rotate(){},scale(){},drawImage(...a){args=a;filter=this.filter;}};
 drawVideoToCanvas({videoWidth:1280,videoHeight:720},{width:0,height:0,getContext(){return ctx;}});
 assert.equal(args[3],1280*zoom);assert.equal(args[4],720*zoom);assert.ok(filter.includes('brightness(120%)'));
}
console.log('32 camera geometry cases, 2 quality constraint cases and 4 zoom/color cases passed');
