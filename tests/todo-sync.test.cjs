const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const M = require('../todo-model.js');
function client(local, server, connected=true) {
  const values = new Map([['home-dashboard-todos-v1',JSON.stringify(local)],['home-dashboard-v2-payment-key',JSON.stringify(connected?'test-family':'')]]);
  const element = {hidden:false,children:[],classList:{toggle(){}},querySelector:()=>({}),querySelectorAll:()=>[],addEventListener(){}};
  let interval;
  const context = {window:{Schedule:{weekStart:()=> '2026-11-30',seoulKey:()=> '2026-12-01'},DashboardTodoModel:M,DashboardConfig:{payments:{endpoint:'test'}},addEventListener(){}},document:{hidden:false,getElementById:()=>element,querySelector:()=>element,addEventListener(){}},localStorage:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)},MutationObserver:class {observe(){}},setTimeout:()=>1,clearTimeout(){},setInterval:(fn,ms)=>{interval=ms;},fetch:async(url,opts)=>{const body=JSON.parse(opts.body);if(body.action==='todos.list' && server.failList)throw new Error('temporary network failure');if(body.action==='todos.save')server.push({...body.item,version:1});return {ok:true,json:async()=>({ok:true,items:server.slice()})};}};
  let source=fs.readFileSync(require.resolve('../todos.js'),'utf8');
  source=source.replace('  sync();\n','');
  source=source.replace(/\}\(\)\);\s*$/,`render=function(){};setBusy=function(value){busy=value;};window.test={sync,save,items:()=>sharedItems,local:()=>localItems};}());`);
  vm.runInNewContext(source,context);
  return {api:context.window.test,interval,values};
}
test('existing device tasks automatically reach another family client without a share click',async()=>{
 const task=M.clean({id:'auto-share-test-1234',title:'할 일',date:'2026-12-01',week:'2026-11-30',steps:[],version:1,local:true});
 const server=[];const first=client([task],server);const second=client([],server);
 await first.api.sync();await second.api.sync();
 assert.equal(first.api.local().length,0);assert.equal(second.api.items()[0].title,'할 일');assert.equal(first.interval,5000);
});
test('unconnected tasks stay safely on the device',async()=>{
 const task=M.clean({id:'auto-share-test-1234',title:'보관',date:'2026-12-01',week:'2026-11-30',steps:[],version:1,local:true});
 const server=[];const first=client([task],server,false);await first.api.sync();assert.equal(server.length,0);assert.equal(first.api.local().length,1);
});
test('save retries the server after a temporary list failure instead of blocking an open edit',async()=>{
 const task=M.clean({id:'retry-save-test-1234',title:'수정 전',date:'2026-12-01',week:'2026-11-30',steps:[],version:1});
 const server=[task];const first=client([],server);await first.api.sync();
 server.failList=true;await first.api.sync();
 assert.equal(await first.api.save({...task,title:'수정 후'}),true);
 assert.equal(first.api.items().at(-1).title,'수정 후');assert.equal(first.api.local().length,0);
});
