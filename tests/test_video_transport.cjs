const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('static/v177.js','utf8');
const section=source.slice(source.indexOf('// Coalesce playback events'),source.indexOf('document.querySelectorAll(\'input[name="v177LengthMode"]\')'));
function fixture(){
 const nodes=new Map();
 const $=id=>{if(!nodes.has(id))nodes.set(id,{value:'0',duration:100,currentTime:0,currentSrc:'/a',hidden:false,seeking:false,handlers:{},addEventListener(n,f){this.handlers[n]=f},getAttribute(k){return this[k]},setAttribute(k,v){this[k]=v}});return nodes.get(id)};
 $('v9VideoSource').value='m';
 const ctx=vm.createContext({$,window:{addEventListener(){}},v177State:{isVideo:true,duration:100},v9LoadedSource:'m',v9PreviewAuth:'A',auth:'A',v177FmtClock:String,v177PaintOverlay(){},v177RenderTimeline(){},requestAnimationFrame:()=>1,cancelAnimationFrame(){}});
 vm.runInContext(section,ctx);return {$,run:s=>vm.runInContext(s,ctx),vid:$('v9PreviewVideo')};
}
test('pending target survives old timeupdate while seeking',()=>{const f=fixture();f.vid.seeking=true;f.run('v177SeekTo(80)');f.vid.currentTime=20;f.vid.handlers.timeupdate();assert.equal(f.$('v177Scrubber').value,'80');f.vid.seeking=false;f.vid.handlers.seeked();assert.equal(f.vid.currentTime,80);});
test('seeked synchronizes actual browser position',()=>{const f=fixture();f.vid.currentTime=42;f.vid.handlers.seeked();assert.equal(f.$('v177Scrubber').value,'42');});
test('error clears pending seek, duration and slider',()=>{const f=fixture();f.vid.seeking=true;f.run('v177SeekTo(80)');f.vid.handlers.error();assert.equal(f.run('v177PendingSeek'),null);assert.equal(f.$('v177Scrubber').disabled,true);assert.equal(f.$('v177Scrubber').value,'0');assert.equal(f.run('v177State.duration'),0);});
test('metadata restores usable slider',()=>{const f=fixture();f.vid.handlers.error();f.vid.currentTime=3;f.vid.handlers.loadedmetadata();assert.equal(f.$('v177Scrubber').disabled,false);assert.equal(f.$('v177Scrubber').value,'3');});

test("interrupted scrub commits latest target",()=>{const f=fixture();f.run("v177SliderTarget=67; v177FinishScrub()");assert.equal(f.vid.currentTime,67);});
test("invalid source cannot enqueue slider input",()=>{const f=fixture();f.$("v9VideoSource").value="other";f.$("v177Scrubber").handlers.input();assert.equal(f.run("v177SliderTarget"),null);});
