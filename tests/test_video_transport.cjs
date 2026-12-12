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

// Run the actual shared API transport and localization catalog, without a network.
test('API errors are localized without changing unknown messages or retrying writes',async()=>{
 const html=fs.readFileSync('static/index.html','utf8');
 const api=html.slice(html.indexOf('function tsApiMessage('),html.indexOf('const json=(url,obj'));
 const handlers={},notices=[];let lang='en',calls=0,response;
 const ctx=vm.createContext({auth:'A',navigator:{onLine:true},window:{addEventListener:(n,f)=>handlers[n]=f},toast:(...args)=>notices.push(args),fetch:async()=>{calls++;return response;}});
 vm.runInContext(fs.readFileSync('static/media-language.js','utf8'),ctx);
 ctx.window.tsLanguage={get:()=>lang,media:v=>lang==='en'&&Object.hasOwn(ctx.window.tsMediaLanguage,v)?ctx.window.tsMediaLanguage[v]:v};
 vm.runInContext(api,ctx);
 response={ok:false,status:400,json:async()=>({detail:'Nur aktive reguläre Benutzerkonten sind zulässig.'})};
 await assert.rejects(vm.runInContext("api('/api/admin/users/A/review-access',{method:'POST'})",ctx),{message:'Only active regular user accounts are eligible.'});
 lang='de';await assert.rejects(vm.runInContext("api('/api/admin/users/A/review-access',{method:'POST'})",ctx),{message:'Nur aktive reguläre Benutzerkonten sind zulässig.'});
 lang='en';response={ok:false,status:400,json:async()=>({detail:'Provider detail: customer media 123'})};
 await assert.rejects(vm.runInContext("api('/api/test',{method:'POST'})",ctx),{message:'Provider detail: customer media 123'});
 response={ok:false,status:503,json:async()=>({})};
 await assert.rejects(vm.runInContext("api('/api/test',{method:'POST'})",ctx),{message:'Server response interrupted. Check the status before repeating the operation.'});
 assert.equal(calls,4);handlers.offline();handlers.online();assert.deepEqual(notices,[['Internet connection lost. Check ongoing operations once reconnected.',true],['Internet connection restored. Refresh if needed.']]);
});

test('video render feedback follows selected language and preserves unknown messages',async()=>{
 const src=fs.readFileSync('static/v9.js','utf8');
 const catalog=JSON.parse(fs.readFileSync('static/media-language.js','utf8').split(/=(.*)/s)[1].trim().replace(/;$/,''));
 let language='en'; const nodes=new Map();const messages=[];let calls=0;
 const $=id=>{if(!nodes.has(id))nodes.set(id,{value:'',checked:false});return nodes.get(id);};
 const ctx=vm.createContext({$,tsLanguage:{media:v=>language==='en'&&Object.hasOwn(catalog,v)?catalog[v]:v},toast:(...a)=>messages.push(a),v9VideoBusy:false,api:async()=>{calls++;return {id:'new',message:'Video gestaltet und als neues MP4 gespeichert. Original unverändert.'}},refresh:async()=>{},nav(){},chosen:null});
 vm.runInContext(src.slice(src.indexOf('function v9Text'),src.indexOf('\n',src.indexOf('function v9Text'))),ctx);
 vm.runInContext(src.slice(src.indexOf('async function v9RenderVideo'),src.indexOf('// A progressive dashboard helper')),ctx);
 const render=()=>vm.runInContext('v9RenderVideo(false)',ctx);
 await render();assert.equal(messages.at(-1)[0],'Select an image or video first.');assert.equal(calls,0);
 $('v9VideoSource').value='m';$('v9VideoDuration').value='2';await render();assert.equal(messages.at(-1)[0],'Video duration must be between 3 and 30 seconds.');
 $('v9VideoDuration').value='5';$('v9VideoTrim').value='-1';await render();assert.equal(messages.at(-1)[0],'Start time must be between 0 and 600 seconds.');assert.equal(calls,0);
 $('v9VideoTrim').value='0';await render();assert.equal(calls,1);assert.equal($('v9VideoProgress').textContent,'✓ Video edited and saved as a new MP4. Original unchanged.');assert.equal(messages.at(-1)[0],'New MP4 saved to your media library. Original unchanged.');
 assert.equal(vm.runInContext('v9Text("Mein persönlicher Titel")',ctx),'Mein persönlicher Titel');
 language='de';$('v9VideoSource').value='';await render();assert.equal(messages.at(-1)[0],'Bitte zuerst ein Bild oder Video auswählen.');
});


test('service worker limits offline fallback to current public shell assets', async()=>{
 const handlers={}; const matches=[]; const ctx=vm.createContext({URL,self:{location:{origin:'https://example.test'},addEventListener:(name,fn)=>handlers[name]=fn},fetch:async()=>{throw Error('offline')},caches:{open:async(name)=>({match:async(req)=>{matches.push([name,req.url]);return 'cached icon';}})}});
 vm.runInContext(fs.readFileSync('static/sw.js','utf8'),ctx);
 function request(path,method='GET'){let response;handlers.fetch({request:{url:new URL(path,'https://example.test').href,method},respondWith:p=>response=p});return response;}
 for(const path of ['/','/login','/dashboard','/api','/api/media/1','/oauth/google/callback','/legal/privacy','/public/file','/static/index.html','/static/icons/icon-192.png?v=old','/static/icons/icon-192.png?v=24.11&token=private','https://other.test/static/icons/icon-192.png?v=24.11']) assert.equal(request(path),undefined,path);
 assert.equal(request('/static/icons/icon-192.png?v=24.11','POST'),undefined);
 assert.equal(await request('/static/icons/icon-192.png?v=24.11'),'cached icon');
 assert.deepEqual(matches,[['timesave-social-shell-v24.11','https://example.test/static/icons/icon-192.png?v=24.11']]);
});
