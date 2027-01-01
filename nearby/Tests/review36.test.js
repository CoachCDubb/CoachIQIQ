import test from 'node:test';
import assert from 'node:assert/strict';
import {create,request,apply,undo,repair,board,receiveBoard,validate} from '../Web/game.js';
import {ball} from '../Web/gameday.js';
import {courtShots,shotReport} from '../../foundation/shot-data.js';
import {schoolEvents} from '../../foundation/ipad-sync.js';
import {reportLines,run} from '../Web/review.js';
import {assign,suggested} from '../Web/crew.js';

const fresh=()=>({...create('local','Emberbay','Flintvale',['00','2'],[]),maps:true});
const add=(g,play)=>apply(g,request(g,String(g.events.length+1).padStart(32,'0'),play));

test('linked shot remains one attempt through late map, correction, school replay and undo',()=>{
 let g=add(fresh(),{kind:'fg',side:0,value:2,made:true,player:'00'});
 const loc=request(g,'location',{kind:'spot',shot:g.events[0].id,spot:{x:250,y:50}});
 g=apply(g,loc);
 assert.equal(apply(g,loc),g);
 assert.equal(shotReport(courtShots(g.events),{key:'0-00'}).areas[0].label,'Rim');
 g=repair(g,g.events[0],{value:2,side:1,player:'00',made:false});
 assert.equal(shotReport(courtShots(g.events),{key:'0-00'}).sample.length,0);
 assert.equal(shotReport(courtShots(g.events),{side:1,key:'1-00'}).mapped.length,1);
 assert.equal(Object.keys(schoolEvents(g,'owner')).length,2);
 g=undo(g,g.events[0].id);
 assert.equal(courtShots(g.events).length,0);
 assert.ok(Object.values(schoolEvents(g,'owner')).every(e=>e.void));
});
test('end of free throw trip follows correction and undo',()=>{
 let g=add(fresh(),{kind:'ft',value:1,made:true});
 g.events[0].endTrip=true;
 assert.equal(ball(g).side,1);
 g=repair(g,g.events[0],{side:0,player:'2',value:1,made:false});
 assert.equal(ball(g).side,0);
 g=undo(g,g.events[0].id);
 assert.equal(ball(g).side,null);
});
for(let count=1;count<=8;count++)test(count+' iPads share a single chart and report across periods',()=>{
 let g=assign(fresh(),suggested(count));
 for(let i=0;i<3;i++)g=add(g,{kind:'fg',value:2,made:true});
 assert.ok(run(g));
 g=add(g,{kind:'period'});
 assert.equal(run(g),'');
 const seat=g.crew.owners.spot;
 g=apply(g,request(g,'spot',{kind:'spot',shot:g.events[0].id,spot:{x:250,y:32}}),seat);
 validate(g);
 const report=reportLines(g,board(g));
 assert.ok(report.includes('1 of 3 field goal attempts mapped'));
 for(const n of g.crew.seats){
  const next=receiveBoard({seat:n,game:null,pending:[]},JSON.parse(JSON.stringify(g)));
  assert.deepEqual(reportLines(next.game,board(next.game)),report);
 }
});
