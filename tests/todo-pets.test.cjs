const test=require('node:test'),assert=require('node:assert/strict');
const {position}=require('../todo-pets.js');
test('walking stays on the shelf and lands at the exact destination',()=>{
 assert.deepEqual(position({x:0,y:60},{x:100,y:60},.5,false),{x:50,y:60});
 assert.deepEqual(position({x:0,y:60},{x:100,y:60},2,false),{x:100,y:60});
});
test('a jump follows an arc between shelves and lands without drift',()=>{
 const from={x:20,y:160},to={x:100,y:80};
 assert.ok(position(from,to,.5,true).y<80);
 const end=position(from,to,1,true);assert.equal(end.x,to.x);assert.ok(Math.abs(end.y-to.y)<1e-10);
});
test('cats reserve distinct resting spots with enough space between them',()=>{
 const {apart}=require('../todo-pets.js');
 assert.equal(apart({x:10,y:10},{x:10,y:10}),false);
 assert.equal(apart({x:10,y:10},{x:70,y:10}),false);
 assert.equal(apart({x:10,y:10},{x:100,y:10}),true);
 assert.equal(apart({x:10,y:10},{x:10,y:100}),true);
});
