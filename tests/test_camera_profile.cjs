const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
// Load the actual camera module with a test-only export; no camera permissions.
const source=fs.readFileSync('static/v197.js','utf8').replace(/\}\)\(\);\s*$/, 'globalThis.cameraTest={recordingProfile,frameGate,buildVideoConstraints,getOutputDimensions,camState};})();');
const ctx=vm.createContext({window:{addEventListener(){},matchMedia(){return {matches:false}}},document:{readyState:'loading',addEventListener(){}},navigator:{userAgent:''}});
vm.runInContext(source,ctx);
const {recordingProfile,frameGate,buildVideoConstraints,getOutputDimensions,camState}=ctx.cameraTest;
test('default HD and full HD at 30 fps',()=>{assert.equal(recordingProfile('hd',30).bitrate,3000000);assert.equal(recordingProfile('fhd',30).short,1080);});
test('24 fps profile respects actual camera and scales bitrate',()=>{assert.equal(recordingProfile('fhd',24,60).rate,24);assert.equal(recordingProfile('hd',24,15).rate,15);assert.equal(recordingProfile('hd',24,15).bitrate,1500000);});
test('unknown camera rate uses target; unsupported target defaults to 30',()=>{for(const r of [0,undefined,NaN,-1])assert.equal(recordingProfile('hd',24,r).rate,24);assert.equal(recordingProfile('hd',999).target,30);});
test('24fps deadline cadence on 60fps input',()=>{const gate=frameGate(24);let count=0;for(let i=0;i<600;i++)if(gate(i*1000/60))count++;assert.ok(Math.abs(count-240)<=1,count);});
test('no catch-up burst after long gap',()=>{const gate=frameGate(24);assert.equal(gate(0),true);assert.equal(gate(10000),true);assert.equal(gate(10001),false);});
test('camera constraints and dimensions follow selected profile',()=>{camState.fps=24;camState.quality='fhd';assert.equal(buildVideoConstraints().frameRate.max,24);assert.equal(getOutputDimensions('9:16').dh,1920);assert.equal(getOutputDimensions('16:9').dw,1920);});
