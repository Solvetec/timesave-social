const {test}=require('node:test');const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');
const src=fs.readFileSync('static/v17.js','utf8');
const sample=[{id:'a',mime:'image/png',bytes:8,original_name:'Alpha'},{id:'b',mime:'video/mp4',bytes:20,original_name:'Beta'},{id:'c',mime:'image/jpeg',bytes:2,original_name:'Gamma'}];
const ctx=vm.createContext({media:sample});vm.runInContext(src.slice(src.indexOf('function v17SortMedia('),src.indexOf('function v17UpdateDefaultsUI(')),ctx);
const ids=expr=>Array.from(vm.runInContext(expr,ctx),x=>x.id);
test('all media and actual size ordering',()=>{assert.deepEqual(ids("v17SortMedia('all','','big')"),['b','a','c']);assert.deepEqual(ids("v17SortMedia('all','','small')"),['c','a','b']);});
test('type and case insensitive search',()=>{assert.deepEqual(ids("v17SortMedia('image',' GAM ','new')"),['c']);assert.deepEqual(ids("v17SortMedia('video','','new')"),['b']);assert.deepEqual(sample.map(x=>x.id),['a','b','c']);});
