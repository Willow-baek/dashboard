const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../todo-model.js');
const item = () => M.clean({id:'test-todo-12345678',title:'컵 하나 치우기',date:'2026-11-29',week:'2026-11-23',done:true,completedAt:'2026-11-29T01:00:00Z',steps:[{text:'컵 가져오기',done:true}],deleted:false,version:2});

test('moving tasks preserves completion, completed time and small steps across weeks', () => {
  const moved=M.move(item(),'tomorrow','2026-11-29','2026-11-23');
  assert.equal(moved.date,'2026-11-30');
  assert.equal(moved.week,'2026-11-30');
  assert.equal(moved.done,true);
  assert.equal(moved.completedAt,item().completedAt);
  assert.deepEqual(moved.steps,item().steps);
  assert.equal(M.move(item(),'week','2026-11-29','2026-11-23').date,'');
  assert.equal(M.move(item(),'next','2026-11-29','2026-11-23').week,'2026-11-30');
  assert.equal(M.move(item(),'next','2026-11-29','2026-11-23').date,'2026-11-30');
});
test('legacy undated tasks remain visible without changing their stored dates', () => {
  const legacy={...item(),date:''};
  assert.equal(M.displayDate(legacy,'2026-11-29'),'2026-11-29');
  assert.equal(M.displayDate({...legacy,week:'2026-11-30'},'2026-11-29'),'2026-11-30');
  assert.equal(M.displayDate(item(),'2026-11-30'),'2026-11-29');
  assert.equal(legacy.date,'');
});
test('completed tasks stay visible and achievements follow Seoul dates rather than device dates', () => {
  const tasks=[item(),{...item(),id:'deleted',deleted:true},{...item(),id:'other',week:'2026-11-30',completedAt:'2026-11-28T15:05:00Z'}];
  assert.equal(M.visible(tasks,'2026-11-23').length,1);
  assert.deepEqual(M.summary(tasks,'2026-11-29','2026-11-23'),{today:2,week:1});
});
test('checking or editing a local task keeps its original position', () => {
  const tasks=[{...item(),id:'first',done:false},{...item(),id:'second',done:false},{...item(),id:'third',done:false}];
  const updated=M.upsert(tasks,{...tasks[1],done:true,title:'완료한 일'});
  assert.deepEqual(updated.map(task=>task.id),['first','second','third']);
  assert.equal(updated[1].done,true);
  assert.equal(M.upsert(updated,{...item(),id:'fourth'}).length,4);
});
test('task input validates titles, dates and step limits without changing completion', () => {
  assert.throws(()=>M.clean({...item(),title:'  '}));
  assert.throws(()=>M.clean({...item(),date:'invalid'}));
  assert.throws(()=>M.clean({...item(),steps:Array(11).fill({text:'한 단계',done:false})}));
  assert.equal(M.clean({...item(),title:' 수정한 제목 '}).title,'수정한 제목');
  assert.equal(M.clean({...item(),title:'수정한 제목'}).done,true);
});
test('reordering changes one task while preserving completion and supports undo',()=>{
 const tasks=['a','b','c'].map((id,index)=>({...item(),id,order:index}));
 const moved=M.reorder(tasks,'b',-1);
 assert.deepEqual(M.ordered(M.upsert(tasks,moved)).map(x=>x.id),['b','a','c']);
 assert.equal(moved.done,true);assert.equal(moved.completedAt,tasks[1].completedAt);
 const down=M.reorder(tasks,'a',1);
 assert.deepEqual(M.ordered(M.upsert(tasks,down)).map(x=>x.id),['b','a','c']);
 assert.equal(M.reorder(tasks,'a',-1),null);assert.equal(M.reorder(tasks,'c',1),null);
 assert.deepEqual(M.ordered(M.upsert(M.upsert(tasks,moved),tasks[1])).map(x=>x.id),['a','b','c']);
});
test('dragging directly across several tasks uses the requested insertion position',()=>{
 const tasks=['a','b','c','d'].map((id,index)=>({...item(),id,order:index}));
 assert.deepEqual(M.ordered(M.upsert(tasks,M.reorder(tasks,'a',3))).map(x=>x.id),['b','c','d','a']);
 assert.deepEqual(M.ordered(M.upsert(tasks,M.reorder(tasks,'d',-3))).map(x=>x.id),['d','a','b','c']);
});
test('past dates stay only while an unfinished task remains, without deleting completed history',()=>{
 const completed={...item(),date:'2026-12-08',done:true};
 const pending={...completed,id:'pending',done:false};
 assert.equal(M.hasPendingOnDate([],'2026-12-08','2026-12-09'),false);
 assert.equal(M.hasPendingOnDate([completed],'2026-12-08','2026-12-09'),false);
 assert.equal(M.hasPendingOnDate([completed,pending],'2026-12-08','2026-12-09'),true);
 assert.equal(M.hasPendingOnDate([completed,{...pending,deleted:true}],'2026-12-08','2026-12-09'),false);
 assert.equal(M.hasPendingOnDate([completed,{...pending,done:true}],'2026-12-08','2026-12-09'),false);
 assert.equal(completed.done,true);
});
