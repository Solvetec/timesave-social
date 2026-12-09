const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
function setup(){
 const fields={v17Caption:{value:''},v1723DraftTitle:{value:''}};let unload, calls=0, finish;
 const ctx=vm.createContext({auth:'a',media:[],v17State:{targets:[]},$ : id=>fields[id],document:{querySelector:()=>null},window:{addEventListener:(name,fn)=>{unload=fn;}},confirm:()=>false,toast:()=>{},nav:()=>{},json:()=>{calls++;return new Promise(r=>finish=r);}});
 vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../static/v1723.js'),'utf8'),ctx);
 ctx.v2181DraftEnter();return {ctx,fields,unload,calls:()=>calls,finish:()=>finish({id:'1',title:'Saved',updated_at:Date.now()})};
}
test('dirty caption warns and canceled replacement preserves it',()=>{const t=setup();t.fields.v17Caption.value='Text';assert.equal(t.ctx.v2181DraftDirty(),true);let warned=false;t.unload({preventDefault(){warned=true;}});assert.equal(warned,true);t.ctx.v1723New();assert.equal(t.fields.v17Caption.value,'Text');});
test('save does not clear newer changes or issue duplicate writes',async()=>{const t=setup();t.fields.v17Caption.value='first';const pending=t.ctx.v1723SaveDraft();await t.ctx.v1723SaveDraft();assert.equal(t.calls(),1);t.fields.v17Caption.value='second';t.finish();await pending;assert.equal(t.ctx.v2181DraftDirty(),true);});
test('unchanged successful save clears warning',async()=>{const t=setup();t.fields.v17Caption.value='first';const pending=t.ctx.v1723SaveDraft();t.finish();await pending;assert.equal(t.ctx.v2181DraftDirty(),false);});
test('new authentication does not retain previous draft id',async()=>{const t=setup();const pending=t.ctx.v1723SaveDraft();t.finish();await pending;t.ctx.auth='b';t.ctx.v2181DraftEnter();assert.equal(vm.runInContext('v1723ActiveDraftId',t.ctx),'');});
