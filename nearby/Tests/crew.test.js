import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assign,suggested,owner,confirmations,jobs} from '../Web/crew.js';
import {apply,create,request,readStation,receiveBoard,canFinish,board} from '../Web/game.js';

const game=n=>assign(create('demo','Emberbay','Flintvale',[],[]),suggested(n));
test('every count has one owner per responsibility and all seats must confirm',()=>{
 for(let count=1;count<=8;count++){
  const g=game(count),peers=new Map();
  for(const k of Object.keys(jobs))assert.ok(owner(g,k)>=1&&owner(g,k)<=count);
  for(let n=2;n<=count;n++){
   assert.ok(!canFinish(g,true,confirmations(g,peers,10)));
   peers.set(n,{online:true,at:1,ack:{game:g.id,rev:g.rev,pending:0,ready:true}});
  }
  assert.ok(canFinish(g,true,confirmations(g,peers,10)));
  if(count===1)continue;
  assert.equal(confirmations(g,peers,19000),null);
  peers.get(2).ack.pending=1;
  assert.ok(!canFinish(g,true,confirmations(g,peers,10)));
 }
 assert.throws(()=>game(9));assert.throws(()=>game(0));
 assert.throws(()=>assign(game(2),{seats:[2],owners:{ast:3}}));
});
test('seat authority, concurrent requests, mapping, stale queue, replay and restart',()=>{
 let g=game(8);
 const play=(id,kind,props)=>request(g,id,{kind,...props});
 const steal=play('steal','stl'),shot=play('goal','fg',{made:true,value:2});
 assert.throws(()=>apply(g,steal,2));
 g=apply(apply(g,steal,3),shot);
 const map=play('dot','spot',{shot:'goal',spot:{x:210,y:143}});
 assert.throws(()=>apply(g,map,5));
 const local=readStation(JSON.stringify({game:g,role:'manager',seat:4,pending:[map]}));
 g=apply(g,map,4);
 assert.equal(board(g).teams[0].total.pts,2);
 assert.equal(apply(g,map,4),g);
 assert.equal(receiveBoard(local,g).pending.length,0);
 assert.throws(()=>apply(g,{...map,id:'other'},4));
 const sub=play('five','sub',{five:['00','1','2','3','4']});
 assert.throws(()=>apply(g,sub));
 g=apply(g,sub,5);
 const stale=play('missed','dreb');
 g=assign(g,suggested(3));
 assert.throws(()=>apply(g,stale,2),/changed/);
 assert.equal(apply(g,steal,3),g);
 assert.equal(readStation(JSON.stringify({role:'lead',game:g,pending:[]})).game.line,1);
});
test('split rebound duties cannot resolve the same miss twice',()=>{
 let g=assign(game(3),{seats:[2,3],owners:{oreb:2,dreb:3}});
 g=apply(g,request(g,'miss',{kind:'fg',value:2}));
 const second=request(g,'b',{kind:'dreb',side:1,miss:'miss'});
 g=apply(g,request(g,'a',{kind:'oreb',side:0,miss:'miss'}),2);
 assert.throws(()=>apply(g,second,3),/rebound/);
 assert.equal(g.events.length,2);
});
