import test from 'node:test';
import assert from 'node:assert/strict';
import {trainingGames} from '../dist/model.js';
import {performance,formWindows,rotations,development,opponentRead} from '../dist/season-intel.js';
const game=(points,other=1)=>({possessions:[{teamSide:'offense',points},{teamSide:'defense',points:other}],finalScore:{our:points,opponent:other}});
test('rates weight trips and respect voids, while posted margins include corrections',()=>{
 const a=game(3),b=game(0);
 b.possessions.push({teamSide:'offense',points:0,turnover:true},{teamSide:'defense',points:3,voided:true});
 a.finalScore.our=4;
 const x=performance([a,b]);
 assert.deepEqual([x.attack,x.defense,x.net,x.rate,x.margin],[1,1,0,1/3,2]);
 assert.equal(performance([]).net,null);
});
test('two recent groups are disjoint, skip open gaps and never infer untracked defense',()=>{
 const list=[game(3),game(2),game(1),game(1),game(0),game(0),game(0),game(0)];
 list[0].trackingGaps=[{resolved:false}];
 list[3].possessions.pop();
 const x=formWindows(list);
 assert.deepEqual([x.skipped,x.recent.n,x.recent.attack,x.prior.n,x.prior.attack],[2,3,1,3,0]);
});
test('profiles follow unique linked IDs only in the matching program across jersey changes',()=>{
 const id='01234567-1111-2222-3333-000000000000';
 function sample(jersey,name,link){
  const g=game(2);
  g.rosterProgram='abc';
  g.ourRoster=[{name,jersey,playerId:link}];
  g.possessions[0].playEvents=[{type:'made2',jersey}];
  g.possessions[0].lineup=[jersey,'1','2','3','4'];
  return g;
 }
 const games=[sample('00','A',id),sample('0','A',id),sample('00','A'),sample('00','B')];
 const linked=development(games,'abc').filter(p=>p.linked);
 assert.equal(linked.length,1);
 assert.equal(linked[0].all.points,4);
 assert.equal(development(games,'other').some(p=>p.linked),false);
 assert.equal(rotations(games,'abc').rows.length,3);
});
test('cross-game units, pairs, bench rates and shooting zones preserve source data',()=>{
 const games=trainingGames().slice(0,5),before=structuredClone(games);
 const units=rotations(games);
 assert.equal(units.rows.length,2);
 assert.equal(units.covered,units.total);
 const people=rotations(games,'','individuals');
 assert.equal(people.rows.length,6);
 assert.equal(rotations(games,'','pairs').rows.length,14);
 const sub=people.rows.find(r=>r.names[0].startsWith('#44 '));
 assert.equal(sub.bench.off+sub.off,performance(games).off);
 const opp=opponentRead(games);
 assert.equal(opp.zones.reduce((n,z)=>n+z.n,0),opp.located);
 assert.ok(opp.located>0);
 assert.deepEqual(games,before);
});
