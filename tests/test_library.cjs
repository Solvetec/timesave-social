const {test}=require('node:test');const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');
const src=fs.readFileSync('static/v17.js','utf8');
const sample=[{id:'a',mime:'image/png',bytes:8,original_name:'Alpha'},{id:'b',mime:'video/mp4',bytes:20,original_name:'Beta'},{id:'c',mime:'image/jpeg',bytes:2,original_name:'Gamma'}];
const ctx=vm.createContext({media:sample});vm.runInContext(src.slice(src.indexOf('function v17SortMedia('),src.indexOf('function v17UpdateDefaultsUI(')),ctx);
const ids=expr=>Array.from(vm.runInContext(expr,ctx),x=>x.id);
test('all media and actual size ordering',()=>{assert.deepEqual(ids("v17SortMedia('all','','big')"),['b','a','c']);assert.deepEqual(ids("v17SortMedia('all','','small')"),['c','a','b']);});
test('type and case insensitive search',()=>{assert.deepEqual(ids("v17SortMedia('image',' GAM ','new')"),['c']);assert.deepEqual(ids("v17SortMedia('video','','new')"),['b']);assert.deepEqual(sample.map(x=>x.id),['a','b','c']);});

test('customer translation preserves user-supplied values and placeholders',()=>{
 const code=fs.readFileSync('static/account-workspace.js','utf8');
 const c=vm.createContext({window:{}});
 vm.runInContext(fs.readFileSync('static/media-language.js','utf8'),c);
 vm.runInContext(code.slice(code.indexOf('function ts2343Text('),code.indexOf('// 4. Admin User')),c);
 vm.runInContext('window.tsLanguage={media:k=>window.tsMediaLanguage[k]||k}',c);
 assert.equal(vm.runInContext('ts2343Text("Neues Passwort für {name} gespeichert.",{name:"{name} <Anna>"})',c),'New password saved for {name} <Anna>.');
 vm.runInContext('window.tsLanguage={media:k=>k}',c);
 assert.equal(vm.runInContext('ts2343Text("Neues Passwort für {name} gespeichert.",{name:"Anna"})',c),'Neues Passwort für Anna gespeichert.');
});

test('story translations preserve counts, German fallback and arbitrary values',()=>{
 const c=vm.createContext({window:{},document:{addEventListener(){}},refresh:()=>{}});
 vm.runInContext(fs.readFileSync('static/media-language.js','utf8'),c);
 vm.runInContext(fs.readFileSync('static/v175.js','utf8'),c);
 vm.runInContext("window.tsLanguage={get:()=> 'en',media:k=>window.tsMediaLanguage[k]||k}",c);
 assert.equal(vm.runInContext("v175Format('{total} Story-Vorlage(n) im Zeitraum · WhatsApp offen: {wa} · TikTok-Story offen: {tt}',{total:4,wa:2,tt:1})",c),'4 Story template(s) in this period · WhatsApp pending: 2 · TikTok Story pending: 1');
 assert.equal(vm.runInContext("v175Locale()",c),'en-GB');
 vm.runInContext("window.tsLanguage={get:()=> 'de',media:k=>k}",c);
 assert.equal(vm.runInContext("v175Text('WhatsApp-Status erledigt')",c),'WhatsApp-Status erledigt');
});
test('subscription presentation translates labels without changing access state',()=>{
 const c=vm.createContext({window:{}});
 vm.runInContext(fs.readFileSync('static/media-language.js','utf8'),c);
 const source=fs.readFileSync('static/v211.js','utf8');
 vm.runInContext(source.slice(source.indexOf('  const tr ='),source.indexOf('  const $o ='))+source.slice(source.indexOf('  function accessPresentation('),source.indexOf('  function renderAccess(')),c);
 vm.runInContext("window.tsLanguage={get:()=> 'en',media:k=>window.tsMediaLanguage[k]||k}",c);
 assert.equal(vm.runInContext("accessPresentation({enforced:true,plan_code:'reviewer',features:['core']})[0]",c),'active');
 assert.equal(vm.runInContext("accessPresentation({enforced:true,plan_code:'reviewer',features:['core']})[1]",c),'Temporary reviewer access');
 assert.equal(vm.runInContext("euro(19.99)",c),'€19.99');
 vm.runInContext("window.tsLanguage={get:()=> 'de',media:k=>k}",c);
 assert.equal(vm.runInContext("accessPresentation({enforced:true,features:[]})[0]",c),'blocked');
});

test('library search matches multiple terms and normalized Unicode without mutating names',()=>{
 sample.push({id:'d',mime:'image/png',original_name:'Sommer Cafe\u0301 2026.png'});
 try { assert.deepEqual(ids("v17SortMedia('all','2026 café','new')"),['d']); assert.deepEqual(ids("v17SortMedia('all','café winter','new')"),[]); assert.equal(sample[3].original_name,'Sommer Cafe\u0301 2026.png'); } finally {sample.pop();}
});

test('publishing target cards translate carousel labels while preserving valid selections and personal text',()=>{
 const root={innerHTML:'',querySelectorAll:()=>[]};
 const nodes={v17SelectedTargets:root,v17SelectedCount:{},v17TikTokBox:{},v17YoutubeBox:{}};
 const target={provider:'tiktok',format:'post',kind:'image',mediaId:'jpg',mediaIds:['jpg'],coverIndex:0,connectionId:'acct',tiktokTitle:'Mein Titel',captionOverride:'Mein Text',autoMusic:true};
 const state={targets:[target],defaultImage:'jpg'};
 const c=vm.createContext({window:{},$:id=>nodes[id],v17State:state,v17ProviderDefs:[{provider:'tiktok',icon:'',name:'TikTok'}],accounts:[{id:'acct',provider:'tiktok',label:'Mein Konto'}],media:[{id:'jpg',mime:'image/jpeg',original_name:'Mein Bild.jpg'},{id:'png',mime:'image/png',original_name:'Mein Bild.png'}],fmtNames:{post:'Beitrag'},esc:x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;'),tsLanguage:{get:()=> 'en'}});
 vm.runInContext(src.slice(src.indexOf('function tsMediaT('),src.indexOf('function tsMediaT(')+src.slice(src.indexOf('function tsMediaT(')).indexOf('\n'))+'\n'+src.slice(src.indexOf('function v17RenderSelectedTargets('),src.indexOf('async function v17QueryTikTok')),c);
 const before=JSON.stringify(state);vm.runInContext('v17RenderSelectedTargets()',c);
 assert.match(root.innerHTML,/photo &amp; carousel selection \(1\/35 JPGs\)/);assert.match(root.innerHTML,/Automatically add music/);assert.match(root.innerHTML,/Mein Bild\.jpg/);assert.match(root.innerHTML,/Mein Text/);assert.equal(JSON.stringify(state),before);
 c.tsLanguage.get=()=> 'de';vm.runInContext('v17RenderSelectedTargets()',c);assert.match(root.innerHTML,/Karussell-Auswahl/);assert.equal(JSON.stringify(state),before);
});
test('weekly calendar translates summaries without modifying scheduled jobs',()=>{
 const nodes={v17Week:{},v17WeekLabel:{},v17JobSummary:{}};
 const jobs=[{status:'scheduled',due_at:new Date().toISOString(),platform:'tiktok',original_name:'Mein Bild.jpg'}];
 const c=vm.createContext({$:id=>nodes[id],v17State:{weekOffset:0},jobs,icon:{},esc:String,tsMediaT:(de,en)=>en});
 vm.runInContext(src.slice(src.indexOf('function v17RenderWeek('),src.indexOf('function v17MontagePictures(')),c);
 const before=JSON.stringify(jobs);vm.runInContext('v17RenderWeek()',c);assert.match(nodes.v17JobSummary.innerHTML,/Scheduled: 1/);assert.match(nodes.v17Week.innerHTML,/Mein Bild\.jpg/);assert.match(nodes.v17Week.innerHTML,/No posts/);assert.equal(JSON.stringify(jobs),before);
 c.tsMediaT=(de,en)=>de;vm.runInContext('v17RenderWeek()',c);assert.match(nodes.v17JobSummary.innerHTML,/Geplant: 1/);assert.equal(JSON.stringify(jobs),before);
});

test('creative picker searches paths with multiple Unicode terms and preserves original entries',()=>{
 const code=fs.readFileSync('static/creative-tools.js','utf8');
 const c=vm.createContext({entries:[{path:'Urlaub/Cafe\u0301 Sommer 2026.jpg',mime:'image/jpeg'},{path:'Urlaub/Sommer 2026.mp4',mime:'video/mp4'},{path:'Winter/Café.jpg',mime:'image/jpeg'}]});
 vm.runInContext(code.slice(code.indexOf('function tsPickerMatches('),code.indexOf('// Original module: v2139.js')),c);
 const before=JSON.stringify(c.entries);
 const count=(query,type)=>vm.runInContext(`tsPickerMatches(entries,${JSON.stringify(query)},${JSON.stringify(type)}).length`,c);
 assert.equal(count('2026 CAFÉ Urlaub','image'),1);
 assert.equal(count('sommer 2026',''),2);
 assert.equal(count('sommer 2026','video'),1);
 assert.equal(count('café winter','video'),0);
 assert.equal(count('  ','image'),2);
 assert.equal(JSON.stringify(c.entries),before);
});

test('calendar date jump handles year boundaries, DST and invalid dates',()=>{
 const c=vm.createContext({v17State:{weekOffset:0},v17RenderWeek:()=>{}});
 vm.runInContext(src.slice(src.indexOf('function v17WeekOffsetForDate('),src.indexOf('function v17RenderWeek(')),c);
 const offset=(date,now)=>vm.runInContext(`v17WeekOffsetForDate(${JSON.stringify(date)},new Date(${JSON.stringify(now)}))`,c);
 assert.equal(offset('2027-01-03','2026-12-28T12:00:00'),0);
 assert.equal(offset('2027-01-04','2026-12-28T12:00:00'),1);
 assert.equal(offset('2026-12-27','2026-12-28T12:00:00'),-1);
 assert.equal(offset('2026-03-30','2026-03-23T12:00:00'),1);
 assert.equal(offset('2026-02-30','2026-02-01T12:00:00'),null);
 assert.equal(offset('','2026-02-01T12:00:00'),null);
});

test('week navigation clears out-of-week day filters and allows keyboard selection',()=>{
 const el={dataset:{},classList:{toggle(){}},querySelector:()=>null,setAttribute(k,v){this[k]=v},addEventListener(k,v){this[k]=v}};
 const root={classList:{toggle(){}},querySelectorAll:()=>[el]};
 let renders=0;
 const c=vm.createContext({byId:()=>root,getWeekOffset:()=>0,onlyBusyDays:false,selectedDayKey:'2000-01-01',renderJobCardsV192:()=>renders++});
 const code=fs.readFileSync('static/planning-tools.js','utf8');
 vm.runInContext(code.slice(code.indexOf('  function enhanceWeekCalendar()'),code.indexOf('  window.v196DeleteJob')),c);
 vm.runInContext('enhanceWeekCalendar()',c);assert.equal(c.selectedDayKey,'');assert.equal(renders,1);assert.equal(el.tabIndex,0);
 let prevented=false;el.keydown({key:'Enter',preventDefault(){prevented=true}});assert.equal(prevented,true);assert.equal(c.selectedDayKey,el.dataset.v192Day);assert.equal(el['aria-pressed'],'true');
 el.keydown({key:' ',preventDefault(){}});assert.equal(c.selectedDayKey,'');assert.equal(el['aria-pressed'],'false');assert.equal(renders,3);
});

test('media availability combines with search, type and sort without modifying records',()=>{
 sample.push({id:'missing',mime:'image/jpeg',original_name:'Alpha missing.jpg',missing:true,bytes:0});
 try {
  const before=JSON.stringify(sample);
  assert.deepEqual(ids("v17SortMedia('all','','small','missing')"),['missing']);
  assert.deepEqual(ids("v17SortMedia('image','alpha','new','available')"),['a']);
  assert.deepEqual(ids("v17SortMedia('video','','new','missing')"),[]);
  assert.deepEqual(ids("v17SortMedia('all','alpha','small','all')"),['missing','a']);
  assert.equal(JSON.stringify(sample),before);
 } finally {sample.pop();}
});

test('weekly calendar groups jobs once and orders mixed timezone offsets by instant',()=>{
 const nodes={v17Week:{},v17WeekLabel:{},v17JobSummary:{}};
 const now=new Date(); now.setHours(12,0,0,0);
 const date=now.toLocaleDateString('sv-SE');
 // Use same local day for the fixture in UTC or Europe/Berlin.
 const jobs=[{status:'scheduled',due_at:date+'T12:00:00+02:00',original_name:'Earlier'},{status:'scheduled',due_at:date+'T11:00:00Z',original_name:'Later'},{status:'cancelled',due_at:now.toISOString(),original_name:'Cancelled fixture'},{status:'scheduled',due_at:'invalid',original_name:'Invalid fixture'}];
 const c=vm.createContext({$:id=>nodes[id],v17State:{weekOffset:0},jobs,icon:{},esc:String,tsMediaT:(de,en)=>en});
 vm.runInContext(src.slice(src.indexOf('function v17RenderWeek('),src.indexOf('function v17MontagePictures(')),c);
 const before=JSON.stringify(jobs);vm.runInContext('v17RenderWeek()',c);
 assert.match(nodes.v17Week.innerHTML,/Earlier/);assert.match(nodes.v17Week.innerHTML,/Later/);assert.ok(nodes.v17Week.innerHTML.indexOf('Earlier')<nodes.v17Week.innerHTML.indexOf('Later'));
 assert.doesNotMatch(nodes.v17Week.innerHTML,/Cancelled fixture|Invalid fixture/);assert.equal(JSON.stringify(jobs),before);
 const code=fs.readFileSync('static/planning-tools.js','utf8');
 vm.runInContext(code.slice(code.indexOf('  function compareDue('),code.indexOf('  function renderJobCardsV192(')),c);
 assert.equal(vm.runInContext('compareDue(jobs[0],jobs[1])',c),-1);
 assert.equal(vm.runInContext('compareDue(jobs[1],jobs[0])',c),1);
 assert.equal(vm.runInContext('compareDue(jobs[3],jobs[3])',c),0);
});

test('publication feedback localizes known results without mutating job data',()=>{
 const code=fs.readFileSync('static/planning-tools.js','utf8');
 const catalog=JSON.parse(fs.readFileSync('static/media-language.js','utf8').split(/=(.*)/s)[1].trim().replace(/;$/,''));
 let lang='en';const job={result:'Veröffentlichungsstatus unklar; Zielplattform vor erneutem Versuch prüfen.',caption:'Veröffentlichung wird vorbereitet …'};
 const c=vm.createContext({window:{tsLanguage:{media:v=>lang==='en'&&Object.hasOwn(catalog,v)?catalog[v]:v}},job});
 const start=code.indexOf('  const publicationMessage =');assert.ok(start>=0);
 vm.runInContext(code.slice(start,code.indexOf('\n',start)),c);
 const before=JSON.stringify(job);
 assert.equal(vm.runInContext('publicationMessage(job.result)',c),'Publication status uncertain; check the destination platform before retrying.');
 assert.equal(vm.runInContext('publicationMessage("Vor dem Versand unterbrochen; automatisch wieder eingeplant.")',c),'Interrupted before sending; automatically rescheduled.');
 assert.equal(vm.runInContext('publicationMessage("Telegram: Upload läuft, Bestätigung steht aus …")',c),'Telegram: uploading, awaiting confirmation …');
 assert.equal(vm.runInContext('publicationMessage("Provider detail <unknown>")',c),'Provider detail <unknown>');
 assert.equal(vm.runInContext('publicationMessage(undefined)',c),undefined);
 lang='de';assert.equal(vm.runInContext('publicationMessage(job.result)',c),job.result);
 assert.equal(JSON.stringify(job),before);
 assert.ok(code.includes('escHtml(publicationMessage(j.result))'));
 assert.ok(code.includes('publicationMessage(pp?.message)'));
 assert.ok(code.includes('escHtml(j.caption)'));
 assert.ok(code.includes('publicationMessage(j.result),'));
});

test('creative picker retains only available selections and respects single selection',()=>{
 const code=fs.readFileSync('static/creative-tools.js','utf8');
 const c=vm.createContext({entries:[{id:'a'},{id:'b'}]});
 vm.runInContext(code.slice(code.indexOf('function tsPickerSelection('),code.indexOf('// Original module: v2139.js')),c);
 const selected=expr=>Array.from(vm.runInContext(expr,c));
 assert.deepEqual(selected("tsPickerSelection(entries,['missing','b','a','b'],true)"),['b','a']);
 assert.deepEqual(selected("tsPickerSelection(entries,['missing','b','a'],false)"),['b']);
 assert.deepEqual(selected("tsPickerSelection(entries,['missing'],false)"),[]);
 assert.deepEqual(selected("tsPickerSelection(entries,[],true)"),[]);
 assert.ok(code.includes('setFiles(Array.from(el.files||[]),true)'));
 assert.ok(code.includes('generation!==pickerGeneration'));
 assert.ok(code.includes("dlg.addEventListener('close',()=>{if(dlg.open)return;"));
});

 test('reachability errors are rendered as literal text, never HTML',()=>{
 const source=fs.readFileSync('static/planning-tools.js','utf8');
 const make=tag=>({tag,children:[],append(...items){this.children.push(...items)},set innerHTML(v){throw Error('HTML sink')}});
 const box={replaceChildren(...items){this.children=items}};
 const c=vm.createContext({document:{createElement:make},box,message:'<img src=x onerror=alert(1)>'});
 vm.runInContext(source.slice(source.indexOf('  function v19RenderReachError('),source.indexOf('  async function v19Api(')),c);
 vm.runInContext('v19RenderReachError(box,message)',c);
 assert.equal(box.children[0].children[1].textContent,' '+c.message);
 assert.equal(box.children[0].children[0].textContent,'✗ Fehler:');
 assert.ok(source.includes('v19RenderReachError(reachBox, err.message)'));
 });
