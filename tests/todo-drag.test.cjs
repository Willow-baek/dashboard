const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const M=require('../todo-model.js');
function setup(){
 class Target{constructor(){this.listeners={};this.style={};this.dataset={};this.attrs={};this.classes=new Set();this.classList={add:(...xs)=>xs.forEach(x=>this.classes.add(x)),remove:(...xs)=>xs.forEach(x=>this.classes.delete(x))};}addEventListener(k,fn){(this.listeners[k]||=[]).push(fn);}removeEventListener(k,fn){this.listeners[k]=(this.listeners[k]||[]).filter(x=>x!==fn);}emit(k,patch={}){const e={button:0,pointerId:1,clientX:90,clientY:10,preventDefault(){},stopImmediatePropagation(){this.stopped=true;},...patch};for(const fn of [...(this.listeners[k]||[])]){fn(e);if(e.stopped)break;}return e;}setAttribute(k,v){this.attrs[k]=v;}removeAttribute(k){delete this.attrs[k];}setPointerCapture(id){this.capture=id;}hasPointerCapture(id){return this.capture===id;}releasePointerCapture(){this.capture=null;}}
 const doc=new Target(),handle=new Target(),rows=['a','b','c'].map((id,i)=>{const r=new Target();r.dataset.todoId=id;r.getBoundingClientRect=()=>({left:0,right:120,top:i*50,bottom:i*50+40,height:40});return r;});
 const container={getBoundingClientRect:()=>({left:0,right:120,top:0,bottom:200}),closest:()=>null,querySelectorAll:()=>rows,scrollTop:0};rows.forEach(r=>r.parentElement=container);
 const tasks=rows.map((r,i)=>({id:r.dataset.todoId,order:i,date:'2026-12-01',steps:[],done:false}));const changes=[];
 const context={M,all:()=>tasks,today:()=> '2026-12-01',busy:false,dragging:false,document:doc,change:(...args)=>changes.push(args),Math};
 const source=fs.readFileSync(require.resolve('../todos.js'),'utf8');vm.runInNewContext(source.slice(source.indexOf('  function dragHandle('),source.indexOf('  function row(')),context);context.dragHandle(handle,rows[0],tasks[0]);
 return {doc,handle,rows,changes,context};
}
test('dragging the handle past several rows saves a single new shared order and suppresses click',()=>{
 const x=setup();x.handle.emit('pointerdown');x.doc.emit('pointermove',{clientY:139});assert.equal(x.context.dragging,true);assert.ok(x.rows[2].classes.has('todo-drop-after'));
 x.doc.emit('pointerup',{clientY:139});assert.equal(x.changes.length,1);assert.ok(x.changes[0][1].order>2);assert.equal(x.context.dragging,false);assert.equal(x.handle.emit('click').stopped,true);
});
test('short tap opens the menu normally and cancellation never saves',()=>{
 const x=setup();x.handle.emit('pointerdown');x.doc.emit('pointerup');assert.equal(x.handle.emit('click').stopped,undefined);assert.equal(x.changes.length,0);
 x.handle.emit('pointerdown');x.doc.emit('pointermove',{clientY:139});x.doc.emit('pointercancel');assert.equal(x.changes.length,0);assert.equal(x.context.dragging,false);assert.equal(x.rows[2].classes.size,0);
});
test('keyboard reordering and Escape cancellation remain available',()=>{
 const x=setup();x.handle.emit('keydown',{altKey:true,key:'ArrowDown'});assert.equal(x.changes.length,1);
 x.handle.emit('pointerdown');x.doc.emit('pointermove',{clientY:139});x.doc.emit('keydown',{key:'Escape'});assert.equal(x.changes.length,1);assert.equal(x.context.dragging,false);
});
