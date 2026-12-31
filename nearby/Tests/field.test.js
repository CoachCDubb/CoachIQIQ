import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBook,update,accept,follow,propose,readCopy,protocol} from '../Web/field-book.js';
import {replay} from '../../foundation/gridiron.js';
const id=n=>n.toString(16).padStart(32,'0');
const start=()=>createBook(id(1),'Emberbay','Silver Bay','2027-09-17');
const add=(b,e)=>({...b,log:[...b.log,e]});
const setup=()=>update(start(),{...add(start(),{type:'Start',side:1,spot:25}),crew:['lead','assistant','lead']});
const run={type:'Run',yards:6};
test('retry, undo, same down and late duplicate cannot replay a request',()=>{
 const b=setup(),r=propose(b,add(b,run),id(2)),saved=accept(b,r);
 assert.equal(accept(saved,r),saved);
 const undo=update(saved,{...saved,log:b.log});
 assert.equal(accept(undo,r),undo);
 assert.equal(follow({...follow(null,b),pending:r},undo).pending,null);
});
test('a concurrent change preserves the assistant request for comparison',()=>{
 const b=setup(),r=propose(b,add(b,run),id(3)),other=update(b,add(b,run));
 assert.throws(()=>accept(other,r));
 const helper=follow({...follow(null,b),pending:r},other);
 assert.deepEqual(readCopy(JSON.stringify({...helper,format:protocol})).pending,r);
 assert.throws(()=>follow(helper,b));
 assert.throws(()=>follow(helper,{...other,id:id(5)}));
 assert.throws(()=>follow(helper,{...other,crew:['lead','lead','lead']}));
});
test('assistant cannot start, reassign, correct, edit history, lock or enter the wrong unit',()=>{
 const b=setup();
 for(const change of [add(b,{type:'Period'}),add(b,{type:'Correction'}),{...add(b,run),crew:b.crew.map(()=>'lead')},{...add(b,run),final:true},{...b,log:[{},run]}])assert.throws(()=>propose(b,change,id(5)));
 const other=update(b,add(b,{type:'Punt',spot:25}));
 assert.throws(()=>accept(other,{version:other.version,game:other.id,id:id(7),play:run}));
 assert.throws(()=>accept(b,{version:b.version,game:id(9),id:id(7),play:run}));
 assert.throws(()=>readCopy(JSON.stringify({format:'CoachIQ Nearby 1',book:b,role:'lead'})));
});
test('Friday night • 4 quarters, 160 snaps, returns, only one copy per request through retries and restarts',()=>{
 let b=setup(),helper=follow(null,b),n=8;
 function play(e){
  if(b.crew[replay(b.log).turn]==='assistant'&&e.type!=='Period'){
   const r=propose(helper.book,add(helper.book,e),id(n++));
   helper=readCopy(JSON.stringify({format:protocol,...helper,pending:r}));
   b=accept(b,r);
   assert.equal(accept(b,r),b);
  }else b=update(b,add(b,e));
  helper=follow(helper,JSON.parse(JSON.stringify(b)));
  assert.equal(helper.pending,null);
 }
 for(let q=1;q<=4;q++){
  if(q>1)play({type:'Period',reset:q===3,side:0});
  if(q===3)play({type:'Kickoff',spot:25});
  for(let i=0;i<10;i++){
   for(const yards of [4,8,20,43])play({type:'Run',yards});
   play({type:'PAT good'});play({type:'Kickoff',spot:25});
  }
 }
 const s=replay(b.log);
 assert.equal(s.stats[0].plays+s.stats[1].plays,160);
 assert.deepEqual(s.scores,[140,140]);
 assert.deepEqual(b,helper.book);
 assert.equal(b.receipts.length,80);
});

test('recovering an older lead and recording a different sequence never overwrites the assistant',()=>{
 const b=setup(),one=update(b,add(b,run)),two=update(b,add(b,{type:'Incomplete'}));
 const newer=update(two,add(two,run));
 assert.throws(()=>follow(follow(null,one),newer),/disagree/);
 const stale=propose(one,add(one,run),id(9));
 assert.throws(()=>accept(two,stale));
});
