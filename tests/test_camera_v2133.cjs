const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
let code = fs.readFileSync('static/v197.js','utf8');
code = code.replace("  window.addEventListener('beforeunload', stopStream);", "  globalThis.testCamera = { camState, getOutputDimensions, drawVideoToCanvas, buildVideoConstraints, focusPoint };\n  window.addEventListener('beforeunload', stopStream);");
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

const {focusPoint}=context.testCamera;
for(const angle of [0,90,180,270])for(const mirror of [true,false]){
 const p=focusPoint(100,100,200,200,1920,1080,angle,mirror,2);assert.equal(p.x,.5);assert.equal(p.y,.5);
}
assert.ok(focusPoint(150,100,200,200,1920,1080,0,false,1).x>.5);
assert.ok(focusPoint(150,100,200,200,1920,1080,0,true,1).x<.5);
assert.ok(focusPoint(150,100,200,200,1920,1080,90,false,1).y<.5);
console.log('11 focus coordinate cases passed');

// Exercise the real asynchronous acquisition fallback without physical hardware.
(async()=>{
 const ctx={window:{addEventListener(){}},document:{readyState:'loading',addEventListener(){}},navigator:{userAgent:'Desktop'}};
 vm.createContext(ctx);vm.runInContext(code.replace('focusPoint };','focusPoint, acquireCamera };'),ctx);
 const {acquireCamera,buildVideoConstraints,camState}=ctx.testCamera;
 assert.equal(buildVideoConstraints().facingMode,undefined);
 camState.mobileCamera=true;assert.equal(buildVideoConstraints().facingMode.ideal,'environment');
 const calls=[];const stream={getTracks:()=>[]};
 const device={async getUserMedia(opts){calls.push(opts);if(calls.length<3)throw Object.assign(new Error('unsupported'),{name:'OverconstrainedError'});return stream;}};
 const video={deviceId:{exact:'webcam'},width:{ideal:1280}};
 assert.equal(await acquireCamera(device,video,true,()=>true),stream);
 assert.equal(calls[2].audio,false);assert.equal(calls[2].video.deviceId.exact,'webcam');
 let stopped=false;let current=true;
 assert.equal(await acquireCamera({async getUserMedia(){current=false;return {getTracks:()=>[{stop(){stopped=true;}}]};}},video,false,()=>current),null);assert.ok(stopped);
 let denied=0;await assert.rejects(acquireCamera({async getUserMedia(){denied++;throw Object.assign(new Error('denied'),{name:'NotAllowedError'});}},video,false,()=>true));assert.equal(denied,1);
 console.log('Camera acquisition fallback, cancellation and permission tests passed');
})().catch(err=>{console.error(err);process.exitCode=1;});

(async()=>{
 const ctx={window:{addEventListener(){}},document:{readyState:'loading',addEventListener(){}},navigator:{userAgent:'Desktop'},setTimeout,Date};
 vm.createContext(ctx);vm.runInContext(code.replace('focusPoint };','focusPoint, preferredCameras, automaticCamera, waitForCameraFrame };'),ctx);
 const {preferredCameras,automaticCamera,waitForCameraFrame}=ctx.testCamera;
 const list=[{kind:'videoinput',deviceId:'obs',label:'OBS Virtual Camera'},{kind:'videoinput',deviceId:'webcam',label:'USB Webcam'},{kind:'videoinput',deviceId:'other',label:'Integrated Camera'}];
 assert.equal(preferredCameras(list,'obs')[0].deviceId,'webcam');
 assert.equal(preferredCameras(list,'other')[0].deviceId,'other');
 const calls=[];let stopped=false;
 const stream=id=>({getVideoTracks:()=>[{label:id==='obs'?'OBS Virtual Camera':'USB Webcam',getSettings:()=>({deviceId:id})}],getTracks:()=>[{stop(){stopped=true;}}]});
 const devices={enumerateDevices:async()=>list,getUserMedia:async opts=>{const id=opts.video.deviceId?.exact||'obs';calls.push(id);return stream(id);}};
 await automaticCamera(devices,{},false,()=>true,false);assert.equal(calls.pop(),'webcam');
 await automaticCamera(devices,{deviceId:{exact:'obs'}},false,()=>true,false);assert.equal(calls.pop(),'obs');
 let enumerated=0;await automaticCamera({...devices,enumerateDevices:async()=>++enumerated===1?[]:list}, {},false,()=>true,false);assert.deepEqual(calls,['obs','webcam']);assert.ok(stopped);
 assert.equal(await waitForCameraFrame({videoWidth:640,videoHeight:480,readyState:2},()=>true),true);
 assert.equal(await waitForCameraFrame({videoWidth:0,videoHeight:0,readyState:0},()=>true,0),false);
 assert.equal(await waitForCameraFrame({},()=>false),false);
 console.log('Desktop camera priority, OBS selection, permission discovery and preview readiness tests passed');
})().catch(err=>{console.error(err);process.exitCode=1;});

(async()=>{
 const ctx={window:{addEventListener(){}},document:{readyState:'loading',addEventListener(){}},navigator:{userAgent:'Desktop'}};
 vm.createContext(ctx);vm.runInContext(code.replace('focusPoint };','focusPoint, preferredMicrophones, selectMicrophone };'),ctx);
 const {preferredMicrophones,selectMicrophone}=ctx.testCamera;
 const list=[{kind:'audioinput',deviceId:'obs',label:'OBS Virtual Audio'},{kind:'audioinput',deviceId:'default',label:'Default - USB Microphone'},{kind:'audioinput',deviceId:'usb',label:'USB Microphone'},{kind:'audioinput',deviceId:'internal',label:'Internal Audio'}];
 assert.equal(preferredMicrophones(list,'obs')[0].deviceId,'usb');
 assert.equal(preferredMicrophones(list,'internal')[0].deviceId,'internal');
 const calls=[];let stops=0;
 const device={enumerateDevices:async()=>list,getUserMedia:async opts=>{const id=opts.audio.deviceId?.exact||'obs';calls.push(id);const t={label:list.find(d=>d.deviceId===id).label,enabled:true,readyState:'live',stop(){stops++;}};return {getAudioTracks:()=>[t],getTracks:()=>[t]};}};
 assert.equal((await selectMicrophone(device,'',()=>true)).label,'USB Microphone');
 assert.equal((await selectMicrophone(device,'obs',()=>true)).label,'OBS Virtual Audio');
 assert.equal(await selectMicrophone(device,'none',()=>true),null);assert.deepEqual(calls,['usb','obs']);
 let enumerated=0;assert.equal((await selectMicrophone({...device,enumerateDevices:async()=>++enumerated===1?[]:list},'',()=>true)).label,'USB Microphone');assert.equal(stops,1);
 let current=true;assert.equal(await selectMicrophone({...device,getUserMedia:async opts=>{const stream=await device.getUserMedia(opts);current=false;return stream;}},'usb',()=>current),null);assert.equal(stops,2);
 const fail={...device,getUserMedia:async opts=>{if(opts.audio.deviceId?.exact==='usb')throw Object.assign(new Error('busy'),{name:'NotReadableError'});return device.getUserMedia(opts);}};
 assert.equal((await selectMicrophone(fail,'',()=>true)).label,'Internal Audio');assert.equal(await selectMicrophone(fail,'usb',()=>true),null);
 await assert.rejects(selectMicrophone({...device,getUserMedia:async()=>{throw Object.assign(new Error('denied'),{name:'NotAllowedError'});}},'',()=>true));
 console.log('Microphone priority, memory ranking, manual virtual selection, silence, permission discovery, cancellation, failure fallback and denial passed');
})().catch(err=>{console.error(err);process.exitCode=1;});

(async()=>{
 const ctx={window:{addEventListener(){}},document:{readyState:'loading',addEventListener(){}},navigator:{userAgent:'Desktop'}};
 vm.createContext(ctx);vm.runInContext(code.replace('focusPoint };','focusPoint, selectMicrophone };'),ctx);
 const calls=[];const track={enabled:true,readyState:'live'};
 const devices={async getUserMedia(opts){calls.push(opts.audio);if(calls.length===1)throw Object.assign(new Error('unsupported'),{name:'OverconstrainedError'});return {getAudioTracks:()=>[track],getTracks:()=>[track]};}};
 assert.equal(await ctx.testCamera.selectMicrophone(devices,'usb',()=>true),track);
 assert.equal(calls[0].echoCancellation.ideal,true);assert.equal(calls[0].noiseSuppression.ideal,true);assert.equal(calls[0].autoGainControl.ideal,true);
 assert.equal(calls[0].deviceId.exact,'usb');assert.equal(calls[1].deviceId.exact,'usb');assert.equal(calls[1].noiseSuppression,undefined);
 console.log('Microphone enhancement and device-preserving fallback passed');
})().catch(err=>{console.error(err);process.exitCode=1;});

// Verify the actual chunk accounting without allocating hundreds of MB.
{
 const c={window:{addEventListener(){}},document:{readyState:'loading',addEventListener(){}}};
 vm.createContext(c);vm.runInContext(code.replace('focusPoint };','focusPoint, captureChunk, RECORDING_SOFT_LIMIT };'),c);
 const {captureChunk,RECORDING_SOFT_LIMIT}=c.testCamera;
 const b={chunks:[],bytes:0};
 assert.equal(captureChunk(b,{size:0}),false);
 assert.equal(b.chunks.length,0);
 assert.equal(captureChunk(b,{size:RECORDING_SOFT_LIMIT-1}),false);
 assert.equal(captureChunk(b,{size:1}),true);
 assert.equal(captureChunk(b,{size:7}),true);
 assert.equal(b.bytes,RECORDING_SOFT_LIMIT+7);
 assert.equal(b.chunks.length,3);
 console.log('Recording chunk accounting and soft limit passed');
}
