import test from 'node:test';
import assert from 'node:assert/strict';
import {createBook,accept,update,propose,afterFills,readCopy,protocol,follow} from '../Web/field-book.js';
import {liveCredit,tasks,playerStrip} from '../../foundation/grid-live.js';
import {replay} from '../../foundation/gridiron.js';
import {boxScore} from '../../foundation/grid-players.js';

const id=n=>String(n).padStart(32,'0');
const run={type:'Run',yards:4};
function setup(){
 const b=createBook(id(1),'Pine Harbor','Lake Union','2027-01-01');
 return update(b,{...b,creditSeat:'assistant',crew:['ipad3','lead','lead'],log:[{type:'Start',side:0,spot:25}]});
}
const plus=(b,play)=>({...b,log:[...b.log,play]});
const add=(b,play)=>update(b,plus(b,play));
const fill=(b,role='runner',number='4')=>propose(b,{version:b.version,fill:{index:1,role,number}},id(25),2);
test('a delayed credit follows a new snap, persists and is acknowledged once',()=>{
 const b=add(setup(),run),r=fill(b);
 const saved=readCopy(JSON.stringify({format:protocol,role:'assistant',seat:2,book:b,pending:r}));
 const next=add(b,{type:'Complete',yards:7});
 const player={number:'4',id:'b'.repeat(36)};
 assert.equal(accept(next,r,2,[player]).log[1].credit.runner,'4@'+player.id);
 assert.equal(accept(next,r,2,[player,player]).log[1].credit.runner,'4');
 const filled=accept(next,r,2);
 assert.equal(follow(saved,filled).pending,null);
 assert.equal(accept(filled,r),filled);
 assert.deepEqual(replay(next.log),replay(filled.log));
 assert.equal(boxScore(filled.log,replay(filled.log)).teams[0][0].rush,4);
 assert.deepEqual(tasks(filled.log,replay(filled.log)).map(t=>t.role),['target','qb']);
});
test('a helper cannot rewrite a play or overwrite another credit, even after undo and re-entry',()=>{
 const b=add(setup(),run),r=fill(b);
 for(const invalid of [{role:'qb'},{number:'-1'},{index:9},{number:'4@'+id(9)}])
  assert.throws(()=>accept(b,{...r,...invalid}));
 assert.throws(()=>accept(b,r,3));
 assert.throws(()=>accept(accept(b,r),{...r,id:id(26)}));
 assert.throws(()=>accept(update(b,{...b,creditSeat:'ipad4'}),r));
 assert.throws(()=>accept(update(b,{...b,final:true}),r));
 assert.throws(()=>accept(add(update(b,{...b,log:b.log.slice(0,1)}),run),r));
 assert.throws(()=>fill(add(setup(),{type:'Complete',yards:5,credit:{qb:'4@'+'d'.repeat(36)}}),'target','4'));
});
test('a concurrent snap crosses a credit only, never a competing snap',()=>{
 const b=add(setup(),run),score=plus(b,run),r=propose(b,score,id(88),3);
 const changed=accept(b,fill(b));
 const lead=update(changed,afterFills(changed,score)),helper=accept(changed,r,3);
 assert.deepEqual(lead.log,helper.log);
 assert.equal(lead.log[1].credit.runner,'4');
 assert.equal(replay(lead.log).ball,33);
 assert.throws(()=>accept(lead,r,3));
 assert.throws(()=>update(lead,afterFills(lead,score)));
});
test('our QB stays on offense, no tackles on touchdowns, roster text escaped',()=>{
 assert.deepEqual(liveCredit('Complete',{side:0},34,'8','12'),{target:'8',qb:'12'});
 assert.deepEqual(liveCredit('Incomplete',{side:0},34,'8','12'),{qb:'12'});
 assert.deepEqual(liveCredit('Complete',{side:1},34,'8','12'),{tackle:'8'});
 assert.deepEqual(liveCredit('Run',{side:1},100,'8','12'),{});
 assert.deepEqual(liveCredit('Complete',{side:0},39,'12','12'),{qb:'12'});
 assert.ok(!playerStrip([{number:'4',local:true,name:'<script>'}],{},'runner','',null,[]).includes('<script>'));
});
