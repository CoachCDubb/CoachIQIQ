import {test} from 'node:test';
import assert from 'node:assert/strict';
import {create,request,board,apply,undo,ownerChange,receiveBoard,canFinish} from '../Web/game.js';
const createGame=()=>create('test','Comets','Falcons',['0','00','2','3','4','5'],['oreb','dreb','foul']);
const five=['0','00','2','3','4'];
test('full game, independent credits, lost acknowledgments and recovery from disk',()=>{
 let g=createGame(),serial=0,local={game:g,pending:[]};
 const play=p=>g=apply(g,request(g,String(++serial),p));
 play({kind:'sub',five});
 for(let period=1;period<=5;period++){
  if(period>1)play({kind:'period'});
  for(let i=0;i<100;i++){
   const req=request(g,String(++serial),{kind:'dreb',side:i%2,player:'00'});
   local.pending.push(req);
   play({kind:'fg',made:true,value:2,side:i%2,player:'0'});
   g=apply(g,req,true);
   g=JSON.parse(JSON.stringify(g));
   assert.equal(apply(g,req,true),g);
   local=receiveBoard(JSON.parse(JSON.stringify(local)),g);
   assert.deepEqual(local.pending,[]);
  }
 }
 play({kind:'ft',value:1,made:true});
 const state=board(g);
 assert.deepEqual(state.teams.map(t=>t.total.pts),[501,500]);
 assert.equal(state.teams[0].players.get('00').dreb,250);
 assert.equal(state.teams[0].players.get('0').pts,500);
 assert.deepEqual(board(receiveBoard(local,g).game),state);
});
test('stale plays are retained for review, acknowledged plays never come back after undo',()=>{
 let g=createGame();
 const req=request(g,'a',{kind:'dreb'}),later=request(g,'b',{kind:'foul'});
 g=apply(g,req,true);
 g=undo(g,'a');
 g=apply(g,request(g,'c',{kind:'sub',five}));
 assert.equal(apply(g,req,true),g);
 assert.equal(board(g).teams[0].total.dreb,0);
 assert.throws(()=>apply(g,later,true),/changed/);
 assert.deepEqual(receiveBoard({game:g,pending:[req,later]},g).pending,[later]);
 assert.throws(()=>apply(g,request(g,'d',{kind:'fg',made:true,value:3}),true));
 assert.throws(()=>apply(g,request(g,'e',{kind:'sub',five}),true));
 assert.throws(()=>apply(g,request(g,'f',{kind:'fg',made:true,value:100})));
 assert.throws(()=>receiveBoard({game:g,pending:[]},{...g,id:'wrong'}));
});
test('finals require current acknowledged board and zero pending plays',()=>{
 const g=createGame(),ack={game:g.id,rev:g.rev,pending:0,ready:true};
 assert.ok(canFinish(g,true,ack));
 for(const a of [{ready:false},{pending:1},{game:'wrong'},{rev:-1}])assert.ok(!canFinish(g,true,{...ack,...a}));
 assert.ok(!canFinish(g,false,ack));
 assert.ok(!canFinish(ownerChange(g,['foul']),true,ack));
 assert.throws(()=>apply({...g,final:true},request(g,'x',{kind:'foul'}),true));
});

import {matchup} from '../Web/transfer.js';
test('scheduled game transfer strips account, player and school document identifiers',()=>{
 const fields={format:'CoachIQ matchup 1',team:'Varsity',opponent:'East',day:'2027-03-04',time:'19:30',roster:['0','00']};
 assert.deepEqual(matchup({...fields,email:'private',names:['private'],id:'private'}),fields);
 assert.throws(()=>matchup({...fields,roster:['0','0']}));
 assert.throws(()=>matchup({...fields,format:'CoachIQ Nearby 1'}));
});

import {repair,validate} from '../Web/game.js';
test('credit edits stay on the same lineup and cannot override an undo or a newer correction',()=>{
 let g=createGame();
 g=apply(g,request(g,'five',{kind:'sub',five}));
 const req=request(g,'rebound',{kind:'oreb',player:'00'});
 g=apply(g,req,true);
 const original=g.events[1];
 g=apply(g,request(g,'swap',{kind:'sub',five:['0','5','2','3','4']}));
 g=apply(g,request(g,'period',{kind:'period'}));
 g=repair(g,original,{side:0,player:'0'});
 assert.deepEqual(g.events[1].edits,[{editor:'lead',side:0,player:'00',made:false,value:0}]);
 assert.equal(g.events[1].period,1);
 assert.equal(g.events[1].time,2);
 assert.equal(board(g).teams[0].players.get('0').oreb,1);
 assert.equal(apply(g,req,true),g);
 assert.throws(()=>repair(g,original,{side:0,player:'5'}));
 assert.throws(()=>repair({...g,final:true},g.events[1],{side:1,player:'00'}));
 const removed=undo(g,'rebound');
 assert.throws(()=>repair(removed,removed.events[1],{side:0,player:'5'}));
 assert.equal(board(removed).teams[0].total.oreb,0);
 assert.deepEqual(validate(JSON.parse(JSON.stringify(g))),g);
});
test('corrupt event identity, point values, authors and periods are rejected on receipt',()=>{
 let game=createGame();
 game=apply(game,request(game,'one',{kind:'fg',value:2,made:true,player:'00'}));
 game=apply(game,request(game,'two',{kind:'ft',value:1,made:true,player:'0'}));
 for(const patch of [{period:2},{by:'stranger'},{value:3},{id:'one'},{void:1},{made:'false'}]){
  const other=structuredClone(game);
  Object.assign(other.events[1],patch);
  assert.throws(()=>receiveBoard({game,pending:[]},other));
 }
});

import {readStation} from '../Web/game.js';
test('reload keeps original waiting IDs across stale assignments and rejects incomplete records',()=>{
 const game=createGame(),item=request(game,'saved-1',{kind:'oreb',player:'00'});
 const saved={game:ownerChange(game,[]),role:'manager',pending:[item],ready:null};
 assert.deepEqual(readStation(JSON.stringify(saved)),saved);
 for(const patch of [{pending:[item,item]},{pending:[{...item,game:'other'}]},{role:'lead'},{binding:{}},{ready:saved.game.rev},{pending:null},{pending:[{...item,play:{kind:'sub'}}]}]){
  assert.throws(()=>readStation(JSON.stringify({...saved,...patch})));
 }
});
test('a different score at the same revision cannot replace the local play log',()=>{
 const g=createGame();
 const shot=apply(g,request(g,'shot',{kind:'fg',value:3,made:true}));
 const miss=apply(g,request(g,'shot',{kind:'fg',value:3,made:false}));
 assert.throws(()=>receiveBoard({game:shot,pending:[]},miss),/different game logs/);
});
test('a restored lead cannot replace existing plays by reaching a higher revision',()=>{
 const g=createGame(),prior=apply(g,request(g,'old',{kind:'ft',value:1}));
 const newer=ownerChange(apply(g,request(g,'other',{kind:'ft',value:1})),['oreb']);
 assert.throws(()=>receiveBoard({game:prior,pending:[]},newer),/history/);
});
