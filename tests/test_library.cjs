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
