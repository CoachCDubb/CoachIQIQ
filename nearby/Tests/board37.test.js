import test from 'node:test';
import assert from 'node:assert/strict';
import {create,request,apply,validate,repair,undo,receiveBoard} from '../Web/game.js';
import {insight,tracker,graded} from '../Web/possessions.js';
import {schoolEvents} from '../../foundation/ipad-sync.js';
import {catalog} from '../../offline-app/dist/boards.js';
const game=()=>({...create('demo','East','West',[],['fg']),coaching:true,maps:true});
const key=i=>String(i).padStart(32,'0');
const add=(g,kind,side=0,value=0,made=false)=>apply(g,request(g,key(g.events.length+1),{kind,side,value,made,player:kind==='period'?'':'1'}),kind==='fg');
test('helper shot takes the lead’s pending tags once, including after receipt loss',()=>{
 const g={...game(),pendingTags:[{id:key(70),label:'Transition',side:0}]};
 const shot=add(g,'fg',0,2,true);
 const replay=apply(shot,request(g,key(1),{kind:'fg',side:0,value:2,made:true,player:'1'}),true);
 assert.equal(replay.notes.length,1);
 assert.deepEqual(receiveBoard({game:g,pending:[]},replay).game,shot);
 assert.equal(insight(replay,'live').data.transition[0],'Us 2 · Opponent 0');
 const changed=repair(replay,shot.events[0],{player:'1',side:0,value:3,made:true});
 const back=repair(changed,changed.events[0],{player:'1',side:0,value:2,made:true});
 for(const after of [changed,back,undo(shot,key(1))]){
  assert.equal(schoolEvents(after,'lead')['note'+key(70)].void,true);
  assert.equal(tracker(after).possessions[0]?.transition,undefined);
 }
});
test('all website views replay rebounds, shot streaks, halftime boundaries and timeout',()=>{
 let g=add(game(),'fg',0,2,false);
 for(const k of ['blk','oreb'])g=add(g,k,k==='blk'?1:0);
 g=add(g,'fg',0,3,true);
 assert.equal(tracker(g).possessions.length,1);
 assert.match(insight(g,'live').data.second[0],/Us 3/);
 g=add(add(g,'period'),'period');
 g.notes=[{kind:'timeout',id:key(99),at:g.events.length,period:3}];
 for(let n=0;n<15;n++){
  g=add(g,'to');g=add(g,'stl',1);g=add(g,'fg',1,2,true);g=add(g,'ast',1);
  for(const v of ['live','timeout','half']){
   const result=insight(g,v);
   for(const id of Object.keys(catalog))assert.ok(result.data[id],id);
  }
 }
 assert.match(insight(g,'timeout').data.since[0],/Opponent 30/);
 assert.match(insight(g,'half').data.shots[0],/Opponent —/);
});
test('school manual grade metrics ignore skipped and undone answers and honor halftime',()=>{
 const g=add(add(game(),'period'),'period');
 g.notes=['Yes','N/A','Yes','No','No'].map((answer,i)=>({kind:'grade',index:0,answer,period:i<3?1:3,at:i<3?0:2,void:i===4,id:key(i+50)}));
 const goal=metric=>[{metric,label:'Recovery',direction:'At least',target:2}];
 assert.equal(graded(g,goal('Coach tracked'))[0].value,2);
 assert.equal(graded(g,goal('Best streak'))[0].value,2);
 assert.equal(graded(g,goal('Execution %'))[0].value,66.67);
 assert.equal(graded(g,goal('Execution %'),true)[0].value,100);
 assert.throws(()=>validate({...g,notes:[...g.notes,g.notes[0]]}));
});
test('consecutive grades between plays retain tap order after publication',()=>{
 const g=add(game(),'fg',0,2,true);
 g.notes=['Yes','No','Yes'].map((answer,i)=>({id:key(100-i),kind:'grade',index:0,answer,at:1,period:1}));
 const next=add(g,'to',1);
 const log=Object.values(schoolEvents(next,'owner')).sort((a,b)=>a.time-b.time||a.id.localeCompare(b.id));
 assert.deepEqual(log.map(e=>e.answer||e.kind),['fg','Yes','No','Yes','to']);
});
