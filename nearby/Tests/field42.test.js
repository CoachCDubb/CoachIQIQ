import test from 'node:test';
import assert from 'node:assert/strict';
import {createBook,update,accept,follow,propose,readCopy,protocol,seats,operator} from '../Web/field-book.js';
import {fieldBrief} from '../Web/field-huddle.js';
import {fieldRooms,wire} from '../Web/field-rooms.js';
import {replay} from '../../foundation/gridiron.js';
import {rowsFor} from '../../foundation/grid-intel.js';
const id=n=>n.toString(16).padStart(32,'0');
function start(){
 const b=createBook(id(1),'Harbor Point','Summit Ridge','2027-09-17');
 return update(b,{...b,crew:['assistant','ipad3','ipad4'],log:[{type:'Start',side:0,spot:25}]});
}
const add=(b,e)=>({...b,log:[...b.log,e]});

test('four quarters, 8 stations, rotating scorers, duplicates and an offline observer',()=>{
 let b=start();
 const copies=Object.fromEntries(seats.map(n=>[n,follow(null,b)]));
 function play(e){
  if(e.type==='Period')b=update(b,add(b,e));
  else{
   const seat=2+replay(b.log).turn;
   const request=propose(copies[seat].book,add(b,e),id(1+b.version),seat);
   assert.throws(()=>accept(b,request,8));
   b=accept(b,request,seat);
   assert.equal(accept(b,request,seat),b);
  }
  for(const n of seats)if(n!==8||b.log.length>200)copies[n]=follow(copies[n],b);
 }
 for(let q=1;q<=4;q++){
  if(q>1)play({type:'Period',reset:q===3,side:0});
  if(q===3)play({type:'Kickoff',spot:25});
  for(let i=0;i<10;i++){
   for(const yards of [4,8,20,43])play({type:'Run',yards});
   play({type:'PAT good'});play({type:'Kickoff',spot:25});
  }
 }
 const s=replay(b.log),rows=rowsFor(b.log,s);
 assert.equal(rows.length,160);
 assert.deepEqual(s.scores,[140,140]);
 assert.equal(b.receipts.length,241);
 for(const n of seats)assert.deepEqual(copies[n].book,b);
 const brief=(unit,range='Game')=>fieldBrief(b.log,s,rows,unit,range,false);
 assert.match(brief(3),/first half · 40 snaps/);
 assert.match(brief(1,'Last 10'),/Previous 5 averaged/);
 assert.match(brief(2),/Own 25/i);
 assert.equal(brief(0,'Overtime'),'');
});

test('changing assignments invalidates a waiting play and rejects invalid seats',()=>{
 const b=start(),r=propose(b,add(b,{type:'Run',yards:6}),id(4));
 const reassigned=update(b,{...b,crew:[operator(8),'lead','lead']});
 assert.throws(()=>accept(reassigned,r,2));
 assert.throws(()=>accept(reassigned,r,8));
 assert.throws(()=>readCopy(JSON.stringify({format:protocol,role:'assistant',book:b,seat:9})));
 assert.throws(()=>readCopy(JSON.stringify({format:protocol,role:'lead',book:b,linked:[3,3]})));
});

test('all linked helpers must confirm the latest revision, including after cold launch',async()=>{
 let copy={book:start(),role:'lead',shared:true};
 const rooms=fieldRooms({current:()=>copy,draw(){},channel:async()=>'',persist:async c=>{copy=c;}});
 const ack=n=>rooms.receive(n,'data',JSON.stringify({type:'hello',protocol:wire,game:copy.book.id,version:copy.book.version,base:copy.book.trail.at(-1),seat:n}));
 assert.deepEqual(rooms.missing(),[2]);
 for(const n of seats){await rooms.host(n);await rooms.receive(n,'connected');await ack(n);}
 assert.ok(rooms.ready());
 copy.book=update(copy.book,add(copy.book,{type:'Incomplete'}));
 assert.deepEqual(rooms.missing(),seats);
 for(const n of seats)await ack(n);
 await rooms.receive(6,'lost');
 assert.deepEqual(rooms.missing(),[6]);
 await rooms.receive(6,'connected');
 await ack(6);
 assert.ok(rooms.ready());
 rooms.clear();
 assert.deepEqual(rooms.missing(),seats);
});
