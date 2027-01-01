import {test} from 'node:test';
import assert from 'node:assert/strict';
import {snapshot} from '../Web/timeout.js';
const fg=(side,player,value=2)=>({kind:'fg',player,side,value,made:true,period:1});
test('timeout view splits periods, keeps the five, excludes voids and counts technical points once',()=>{
 const five=['0','00','2','3','4'];
 const game={period:2,events:[{period:1,side:0,kind:'sub',five},fg(0,'00'),fg(1,'0',3),
  {kind:'period',period:2}, {...fg(1,'0'),period:2,void:true},{...fg(0,'0'),period:2},
  {...fg(0,'',1),kind:'ft',period:2,technical:true},{kind:'oreb',side:0,period:2},{kind:'to',side:1,period:2}]};
 const all=snapshot(game,false),part=snapshot(game,true);
 assert.deepEqual(all.teams.map(t=>t.pts),[5,3]);
 assert.deepEqual(part.teams.map(t=>t.pts),[3,0]);
 assert.equal(part.streak,3);
 assert.equal(part.teams[0].points.size,1);
 assert.equal(part.teams[1].turnovers,1);
 assert.deepEqual(part.rows[0].samples,[1,0]);
 assert.deepEqual(part.rows[0].boards,[1,0]);
 assert.equal(part.teams[0].offensive,1);
 assert.equal(all.teams[0].points.get('00'),2);
});
test('changes of lead and period boundaries reset the scoring run',()=>{
 const events=[fg(0,'1'),fg(1,'1'),fg(1,'1'),{kind:'to',side:1}];
 assert.equal(snapshot({events},false).streak,4);
 assert.equal(snapshot({events:[...events,{kind:'period'}]},false).streak,0);
});
