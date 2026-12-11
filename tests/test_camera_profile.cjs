const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
// Load the actual camera module with a test-only export; no camera permissions.
const source=fs.readFileSync('static/v197.js','utf8').replace(/\}\)\(\);\s*$/, 'globalThis.cameraTest={recordingProfile,frameGate,buildVideoConstraints,getOutputDimensions,drawVideoToCanvas,camState};})();');
const ctx=vm.createContext({window:{addEventListener(){},matchMedia(){return {matches:false}}},document:{readyState:'loading',addEventListener(){}},navigator:{userAgent:''}});
vm.runInContext(source,ctx);
const {recordingProfile,frameGate,buildVideoConstraints,getOutputDimensions,camState}=ctx.cameraTest;
test('default HD and full HD at 30 fps',()=>{assert.equal(recordingProfile('hd',30).bitrate,3000000);assert.equal(recordingProfile('fhd',30).short,1080);});
test('24 fps profile respects actual camera and scales bitrate',()=>{assert.equal(recordingProfile('fhd',24,60).rate,24);assert.equal(recordingProfile('hd',24,15).rate,15);assert.equal(recordingProfile('hd',24,15).bitrate,1500000);});
test('unknown camera rate uses target; unsupported target defaults to 30',()=>{for(const r of [0,undefined,NaN,-1])assert.equal(recordingProfile('hd',24,r).rate,24);assert.equal(recordingProfile('hd',999).target,30);});
test('24fps deadline cadence on 60fps input',()=>{const gate=frameGate(24);let count=0;for(let i=0;i<600;i++)if(gate(i*1000/60))count++;assert.ok(Math.abs(count-240)<=1,count);});
test('no catch-up burst after long gap',()=>{const gate=frameGate(24);assert.equal(gate(0),true);assert.equal(gate(10000),true);assert.equal(gate(10001),false);});
test('camera constraints and dimensions follow selected profile',()=>{camState.fps=24;camState.quality='fhd';assert.equal(buildVideoConstraints().frameRate.max,24);assert.equal(getOutputDimensions('9:16').dh,1920);assert.equal(getOutputDimensions('16:9').dw,1920);});

function sessionHarness(){
 const handlers={};
 const source=fs.readFileSync('static/v197.js','utf8').replace(/\}\)\(\);\s*$/, 'globalThis.cameraTest={captureContext,permitCapture,handleNativeCaptureInput,camState};})();');
 const c=vm.createContext({auth:'old',window:{addEventListener(){}},document:{getElementById(){return null},readyState:'loading',addEventListener(n,f){handlers[n]=f}},navigator:{userAgent:''}});
 vm.runInContext(source,c);
 return {c,handlers,...c.cameraTest};
}
test('camera permission result is invalidated by session reset even with same token',async()=>{
 const h=sessionHarness();let resolve;h.c.window.tsCheckFeature=()=>new Promise(r=>resolve=r);
 const pending=h.permitCapture('video');h.camState.busy=true;h.handlers['ts-media-session-reset']();resolve(true);
 assert.equal(await pending,false);assert.equal(h.camState.busy,false);
});
test('native capture cannot open old file after permission resolves in a new session',async()=>{
 const h=sessionHarness();let resolve;h.c.window.tsCheckFeature=()=>new Promise(r=>resolve=r);
 const input={files:[{name:'old.mp4'}],value:'old.mp4'};
 const pending=h.handleNativeCaptureInput(input,'video');assert.equal(input.value,'');h.c.auth='new';resolve(true);await pending;
 assert.equal(h.camState.pendingFile,null);
});

test('canvas state is restored after a frame drawing failure',()=>{
 const calls=[]; const c={save(){calls.push('save')},restore(){calls.push('restore')},translate(){},scale(){},rotate(){},drawImage(){throw Error('frame lost')}};
 const canvas={width:0,height:0,getContext(){return c}};
 assert.throws(()=>ctx.cameraTest.drawVideoToCanvas({videoWidth:1920,videoHeight:1080},canvas),/frame lost/);
 assert.deepEqual(calls,['save','restore']);
});
test('canvas recording keeps exact output dimensions for landscape and portrait',()=>{
 const c={save(){},restore(){},translate(){},scale(){},rotate(){},drawImage(){}};
 const canvas={width:0,height:0,getContext(){return c}};
 camState.quality='fhd';
 for(const [aspect,w,h] of [['16:9',1920,1080],['9:16',1080,1920],['1:1',1080,1080],['4:5',1080,1350]]){
  camState.aspect=aspect;ctx.cameraTest.drawVideoToCanvas({videoWidth:1920,videoHeight:1080},canvas);assert.equal(canvas.width,w);assert.equal(canvas.height,h);
 }
 assert.throws(()=>ctx.cameraTest.drawVideoToCanvas({videoWidth:1920,videoHeight:1080},{getContext(){return null}}),/Canvas 2D unavailable/);
});
