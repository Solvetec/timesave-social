const {test}=require('node:test');const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');
const src=fs.readFileSync('static/cut-timeline.js','utf8');const ctx=vm.createContext({});vm.runInContext(src.slice(0,src.indexOf('function tsCutRefresh')),ctx);
const evalJson=expr=>JSON.parse(vm.runInContext('JSON.stringify('+expr+')',ctx));
test('range clamps to video duration',()=>assert.deepEqual(evalJson('tsCutBounds(10,99,100)'),{start:9,end:10}));
test('start retains end and minimum duration',()=>assert.deepEqual(evalJson('tsCutMove({start:2,end:8},10,"start",9)'),{start:7,end:8}));
test('end retains start and stays inside source',()=>assert.deepEqual(evalJson('tsCutMove({start:2,end:8},10,"end",99)'),{start:2,end:10}));
test('unavailable and subsecond sources have no cut range',()=>assert.equal(evalJson('tsCutBounds(.5,0,1)'),null));
test('long sources respect four hour trim limit',()=>assert.deepEqual(evalJson('tsCutMove({start:0,end:100},20000,"end",20000)'),{start:0,end:14400}));
