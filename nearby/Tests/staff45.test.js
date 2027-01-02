import test from 'node:test';
import assert from 'node:assert/strict';
import {replay} from '../../foundation/gridiron.js';
import {gains,quickPlay} from '../../foundation/grid-fast.js';
import {createBook,update,propose,accept} from '../Web/field-book.js';

test('quick yards agree with full play entry on both sides of midfield and on fourth down',()=>{
 for(const side of [0,1])for(const spot of [1,2,25,46,50,87,98,99])for(const down of [1,4]){
  const log=[{type:'Start',side,spot},...Array(down-1).fill({type:'Incomplete'})];
  const state=replay(log);
  for(const type of ['Run','Complete','Incomplete']){
   for(const yards of type==='Incomplete'?[0]:gains){
    const quick=quickPlay(state,type,yards);
    if(spot+yards<=0||spot+yards>=100){
     assert.equal(quick,null);
     continue;
    }
    const actual=replay([...log,quick]),detailed=replay([...log,{type,yards,note:''}]);
    assert.deepEqual(actual,detailed);
    assert.equal(actual.side,down===4&&spot+yards<state.line?1-side:side);
   }
  }
 }
});

test('quick entry requires scrimmage and the assigned device, including after a lost receipt',()=>{
 const start={type:'Start',spot:25,side:1};
 assert.equal(quickPlay(replay([{...start,kick:true}]),'Run',1),null);
 const book=createBook('a'.repeat(32),'Pine Harbor','Lake Union','2027-01-01');
 const b=update(book,{log:[start],crew:['lead','assistant','lead'],version:0});
 const state=replay(b.log);
 for(const [type,yards] of [['Incomplete',5],['Run',11],['Safety',0]])assert.equal(quickPlay(state,type,yards),null);
 const change={...b,log:[start,quickPlay(state,'Complete',10)]};
 assert.throws(()=>propose(b,change,'d'.repeat(32),3));
 const request=propose(b,change,'c'.repeat(32),2),next=accept(b,request,2);
 assert.equal(accept(next,request,2),next);
 assert.equal(replay(next.log).ball,35);
});
