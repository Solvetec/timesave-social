const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const view={scrollHeight:1000,clientHeight:100,scrollTop:0},button={textContent:''};
const nodes={v2159PromptRead:view,v2159PromptPlay:button,v2159PromptText:{value:'Test'}};
let next=0;const frames=new Map();
const ctx={window:{addEventListener(){}},document:{readyState:'loading',hidden:false,addEventListener(){},getElementById:id=>nodes[id]},requestAnimationFrame:fn=>{frames.set(++next,fn);return next},cancelAnimationFrame:id=>frames.delete(id)};
vm.createContext(ctx);vm.runInContext(fs.readFileSync('static/v197.js','utf8').replace("  window.addEventListener('beforeunload', stopStream);","  globalThis.test={prompt,camState,startPrompt,pausePrompt,resetPrompt};"),ctx);
const {prompt,camState,startPrompt,pausePrompt,resetPrompt}=ctx.test;
const tick=t=>{const [id,fn]=frames.entries().next().value;frames.delete(id);fn(t)};
camState.stream={};camState.mode='video';prompt.enabled=true;startPrompt();startPrompt();assert.equal(frames.size,1);tick(0);tick(100);assert.equal(view.scrollTop,3.5);pausePrompt();assert.equal(frames.size,0);startPrompt();tick(1000);tick(1100);assert.equal(view.scrollTop,7);resetPrompt();assert.equal(view.scrollTop,0);assert.equal(frames.size,0);startPrompt();ctx.document.hidden=true;tick(1200);assert.equal(prompt.running,false);ctx.document.hidden=false;prompt.offset=899;startPrompt();tick(1300);tick(1400);assert.equal(view.scrollTop,900);assert.equal(prompt.running,false);camState.mode='photo';startPrompt();assert.equal(frames.size,0);console.log('Teleprompter: start, duplicate prevention, pace, pause, resume, reset, hidden tab, end and photo guard passed');
