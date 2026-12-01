const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
function server() {
  const rows=[], opened=[];
  let initialized=false, released=0;
  const sheet={appendRow:row=>rows.push(row),setFrozenRows(){},getDataRange:()=>({getValues:()=>rows}),getRange:(row,column)=>({setNumberFormat(){},setValue:value=>{rows[row-1][column-1]=value;},setValues:values=>{rows[row-1]=values[0];}})};
  const context={Date,JSON,Number,String,Array,Error,isNaN,
    PropertiesService:{getScriptProperties:()=>({getProperty:key=>({FAMILY_KEY:'test-family-key',LEDGER_ID:'private',SPREADSHEET_ID:'public'})[key]})},
    SpreadsheetApp:{openById:id=>{opened.push(id); assert.equal(id,'private'); return {getSheetByName:()=>initialized?sheet:null,insertSheet:name=>{assert.equal(name,'할일');initialized=true;return sheet;}};},flush(){}},
    LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){released++;}})},
    ContentService:{MimeType:{JSON:'json'},createTextOutput:text=>({setMimeType:()=>text})}
  };
  vm.createContext(context);
  ['Payments.gs','Todos.gs'].forEach(file=>vm.runInContext(fs.readFileSync(require.resolve('../apps-script/'+file),'utf8'),context));
  return {post:payload=>JSON.parse(context.doPost({postData:{contents:JSON.stringify(payload)}})),rows,opened,get released(){return released;}};
}
const item={id:'todo-id-1234567890',title:'컵 하나 치우기',week:'2026-11-23',date:'2026-11-29',done:false,steps:[],deleted:false};
const save=(server,item,version,request='request-id-1234567890')=>server.post({action:'todos.save',key:'test-family-key',item,expectedVersion:version,requestId:request});
test('todo reads and writes require the family key and never access the public schedule', () => {
  const service=server();
  assert.equal(service.post({action:'todos.list'}).ok,false);
  assert.equal(service.opened.length,0);
  assert.equal(service.post({action:'todos.list',key:'test-family-key'}).ok,true);
  assert.deepEqual(service.opened,['private']);
  assert.equal(service.rows.length,0);
  assert.equal(service.released,0);
});
test('optimistic versions prevent overwrites and repeated saves are idempotent', () => {
  const service=server();
  assert.equal(save(service,item,0).ok,true);
  assert.equal(save(service,item,0).ok,true);
  assert.equal(service.rows.length,2);
  assert.equal(save(service,{...item,title:'나중의 수정'},0,'different-id-123456789').code,'conflict');
  assert.equal(save(service,{...item,done:true},1,'completed-id-123456789').items[0].done,true);
  const completed=service.post({action:'todos.list',key:'test-family-key'}).items[0];
  const moved=save(service,{...completed,date:'',week:'2026-11-30'},2,'moved-id-1234567890');
  assert.equal(moved.items[0].done,true);
  assert.equal(moved.items[0].completedAt,completed.completedAt);
  assert.equal(service.released,5);
});
test('todo validation blocks formula injection, invalid dates and malformed steps', () => {
  const service=server();
  assert.equal(save(service,{...item,date:'2026-02-30'},0).ok,false);
  assert.equal(save(service,{...item,steps:[{text:'x',done:'true'}]},0).ok,false);
  assert.equal(service.rows.length,1);
  assert.equal(save(service,{...item,title:'=IMPORTXML("x","y")'},0).ok,true);
  assert.ok(service.rows[1][1].startsWith("'="));
});
test('deletion is reversible and completion remains recorded until explicitly unchecked', () => {
  const service=server();
  save(service,{...item,done:true},0);
  const deleted=save(service,{...item,done:true,deleted:true},1,'deleted-id-123456789');
  assert.equal(deleted.items[0].deleted,true);
  assert.equal(deleted.items[0].done,true);
  assert.equal(save(service,{...item,done:false},2,'restored-id-123456789').items[0].completedAt,'');
});
test('order is shared, survives older clients, and legacy rows keep their positions',()=>{
 const service=server();save(service,item,0);
 save(service,{...item,id:'second-id-123456789'},0,'second-request-123456');
 const moved=save(service,{...item,id:'second-id-123456789',order:-1},1,'order-request-1234567');
 assert.equal(moved.items[1].order,-1);
 const edited=save(service,{...item,id:'second-id-123456789',title:'수정'},2,'older-request-1234567');
 assert.equal(edited.items[1].order,-1);
 assert.equal(save(service,{...item,order:'bad'},1,'invalid-request-12345').ok,false);
});
