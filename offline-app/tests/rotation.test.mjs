import test from 'node:test';
import assert from 'node:assert/strict';
import {rotation,lineupInsights,seasonFive} from '../dist/basketball.js';
import * as M from '../dist/model.js';

const a=['0','00','2','3','4'],b=['0','00','2','3','5'];
const trip=(lineup,points,teamSide='offense',props={})=>({lineup,points,teamSide,...props});
test('returning five retain totals while their new stretch starts fresh',()=>{
 const log=[trip(a,2),trip([...a].reverse(),3,'defense'),trip(b,0),trip(a,3)];
 const r=rotation(log,a);
 assert.equal(r.units.length,2);
 assert.equal(r.units[0].margin,2);
 assert.equal(r.latest.scored,3);
 assert.equal(r.latest.defense,null);
 assert.equal(r.prior.key,'#0 #00 #2 #3 #5');
 assert.equal(r.pairs.length,14);
 assert.equal(r.pairs.find(u=>u.key==='#0 #00').off,3);
 const starter=r.individuals.find(u=>u.key==='#4');
 assert.equal(starter.bench.off,1);
 assert.equal(starter.bench.scored,0);
 assert.equal(starter.bench.net,null);
 const next=rotation(log,b);
 assert.equal(next.latest.off,0);
 assert.equal(next.prior.scored,3);
});
test('gaps and missing fives interrupt stretches without assigning unknown trips to bench players',()=>{
 const log=[trip(a,3),trip(b,2,'offense',{voided:true}),trip(null,2),trip(b,3)];
 const r=rotation(log);
 assert.equal(r.total,3);
 assert.equal(r.covered,2);
 assert.equal(r.prior,null);
 assert.equal(r.individuals.find(u=>u.key==='#4').bench.off,1);
 const g={possessions:[trip(a,2,'offense',{sequence:1}),trip(b,0,'defense',{sequence:2})],trackingGaps:[{boundarySequence:1}]};
 assert.equal(rotation(M.activeLog(g)).prior,null);
});
test('rank each end independently with a sample floor and suppress ties',()=>{
 const series=(five,n,points,allowed)=>Array.from({length:n},()=>[trip(five,points),trip(five,allowed,'defense')]).flat();
 const first=series(a,5,3,2),second=series(b,5,2,0);
 assert.deepEqual(rotation([...first,...second.slice(0,8)]).leaders,{});
 const r=rotation([...first,...second]);
 assert.deepEqual(r.leaders.off.players,a);
 assert.deepEqual(r.leaders.def.players,b);
 assert.equal(r.leaders.pair,undefined);
 assert.deepEqual(rotation([...first,...series(b,5,3,2)]).leaders,{});
});
test('individual, pair and five rows share the same turnover and rebound accounting',()=>{
 const log=[trip(a,0,'offense',{offensiveRebounds:1,turnover:true}),
  trip(a,0,'defense',{forcedTurnover:true,offensiveRebounds:1,playEvents:[{type:'miss2',rebound:'offensive'}]}),
  trip(a,0,'defense',{playEvents:[{type:'miss3',rebound:'defensive'}]}),
  trip(a,0,'defense',{playEvents:[{type:'miss2'},{type:'miss2',rebound:'dead'}]})];
 const r=rotation(log);
 for(const u of [r.units[0],r.pairs[0],r.individuals[0]])assert.deepEqual([u.losses,u.forced,u.oreb,u.dreb,u.conceded,u.unknown],[1,1,1,1,1,1]);
});
test('a pair can lead across different fives that individually have too few trips',()=>{
 const log=[];
 for(let i=0;i<6;i++){
  const five=['00','0',...Array.from({length:3},(_,k)=>String(3*i+k+1))];
  log.push(trip(five,2),trip(five,0,'defense'));
 }
 const other=['21','22','23','24','25'];
 for(let i=0;i<5;i++)log.push(trip(other,0),trip(other,2,'defense'));
 const r=rotation(log);
 assert.equal(r.leaders.pair.key,'#0 #00');
 assert.equal(r.leaders.pair.net,2);
 assert.equal(r.leaders.off,undefined);
});
test('snapshot separates scoring trips from points and counts stops even after a basket',()=>{
 const r=rotation([trip(a,2),trip(b,3),trip(b,0,'offense',{turnover:true}),
  trip(b,0,'defense'),trip(b,2,'defense'),trip(b,0,'defense'),trip(b,3,'defense',{voided:true})]);
 assert.equal(r.latest.scoringTrips,1);
 assert.equal(r.latest.off,2);
 assert.equal(r.latest.stops,2);
 assert.equal(r.latest.def,3);
 assert.equal(r.latest.losses,1);
 assert.equal(r.prior.stops,0);
});
test('lineup rankings and sub deltas require comparable groups and known boards',()=>{
 const log=[];
 for(const unit of [a,b])for(let i=0;i<5;i++){
  log.push(trip(unit,unit===a?3:2));
  log.push(trip(unit,0,'defense',{offensiveRebounds:unit===a?0:1,playEvents:[{type:'miss2',rebound:unit===a?'defensive':'offensive'}]}));
 }
 const s=lineupInsights(rotation(log));
 assert.deepEqual(s.best.players,a);
 assert.deepEqual(s.worst.players,b);
 assert.deepEqual(s.boards.players,a);
 assert.equal(s.change,-1);
 assert.equal(lineupInsights(rotation(log.slice(1))).best,null);
 log.at(-1).playEvents.push({type:'miss3'});
 assert.equal(lineupInsights(rotation(log)).boards,null);
 log.at(-1).gapBefore=true;
 assert.equal(lineupInsights(rotation(log)).change,null);
 for(const p of log)if(p.teamSide==='offense')p.points=2;
 assert.equal(lineupInsights(rotation(log)).best,null);
});
test('season five pools identical names and numbers and excludes gaps and reassigned jerseys',()=>{
 const g={id:'live',team:'A',gameDate:'2026-03-10',season:'Winter',ourRoster:a.map(jersey=>({jersey,name:'Player '+jersey}))};
 const prior=(id,n,points)=>({...g,id,status:'completed',possessions:Array.from({length:n},()=>[trip([...a].reverse(),points),trip(a,1,'defense')]).flat()});
 const history=[prior('1',4,3),prior('2',6,2)];
 assert.equal(seasonFive(g,history,a).net,1.4);
 for(const patch of [{season:'Fall'},{trackingGaps:[{}]},{gameDate:'2026-03-11'},{ourRoster:[]},{trackingProgram:'Elsewhere'},{ourRoster:g.ourRoster.map(p=>p.jersey==='00'?{...p,name:'Other'}:p)}]){
  assert.equal(seasonFive(g,[history[0],{...history[1],...patch}],a),null);
 }
});
