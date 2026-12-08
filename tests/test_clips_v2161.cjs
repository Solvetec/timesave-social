const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('static/v195.js','utf8');const ctx={document:{readyState:'loading',addEventListener(){}}};vm.createContext(ctx);vm.runInContext(src.replace('  function parseSrtOrScript','  globalThis.suggestClips=suggestClips;\n  function parseSrtOrScript'),ctx);const f=ctx.suggestClips;
const cues=[{start:0,end:5,text:'eins'},{start:6,end:12,text:'zwei'},{start:20,end:24,text:'drei'},{start:25,end:40,text:'vier'}];
assert.equal(f(cues,30,15).length,2);assert.equal(f(cues,30,15)[0].end,12);assert.equal(f(cues,30,30)[1].end,30);assert.equal(f([],30).length,0);assert.equal(f(cues,NaN).length,0);assert.equal(f([{start:-1,end:3,text:'bad'}],30).length,0);console.log('6 clip suggestion assertions passed');
