import test from 'node:test';
import assert from 'node:assert/strict';
import {analyze,players,situations} from '../dist/analytics.js';
import {trainingGames} from '../dist/model.js';
const trip=(sequence,points=0,details={})=>({sequence,points,period:1,teamSide:sequence%2?'offense':'defense',playEvents:[],...details});
const game={possessions:Array.from({length:14},(_,i)=>trip(i+1,i%2?0:2))};

test('six-trip stretches and points after turnovers respect gaps and period breaks',()=>{
 const possessions=game.possessions.map(p=>({...p,period:p.sequence>9?2:1,forcedTurnover:p.sequence%2===0}));
 const g={possessions,trackingGaps:[{boundarySequence:4}]};
 const d=analyze(g);
 assert.equal(d.swings.length,0);
 assert.equal(d.teams[0].after,10);
 assert.equal(d.teams[1].to,1);
 assert.equal(analyze(g,'2').teams[0].after,4);
 assert.equal(analyze(g,'last').log.length,10);
 g.trackingGaps[0].resolved=true;
 assert.equal(analyze(g).swings[0].margin,6);
 assert.equal(analyze(g).teams[0].after,12);
});
test('no phantom points from voids, pending boards, technical shots or adjustments',()=>{
 const g={possessions:[trip(1,3,{voided:true}),trip(2,2),trip(3,2)],technicalFreeThrows:[{side:'our',made:true}],scoreAdjustments:[{side:'our',delta:1}]};
 const d=analyze(g,'all',true);
 assert.deepEqual(d.margins,[0,-2]);
 assert.equal(d.teams[0].ppp,null);
 assert.equal(d.teams[0].orb,null);
 assert.equal(d.teams[1].efg,null);
 assert.equal(g.possessions.length,3);
});
test('offensive rebounds are not extra trips and unanswered boards do not count as losses',()=>{
 const plays=[{type:'miss2',rebound:'offensive',jersey:'00'},{type:'miss3',jersey:'0'},{type:'made3',spot:{x:44,y:40},jersey:'0'},{type:'ftMade',jersey:''}];
 const g={possessions:[trip(1,4,{playEvents:plays,offensiveRebounds:1,extraCredits:{'assist-2':'00'}})]};
 const [a]=analyze(g).teams;
 assert.deepEqual([a.ppp,a.orb,a.boards,a.efg,a.located,a.ftr],[4,1,1,.5,1,1/3]);
 const rows=players(g.possessions,'offense');
 assert.deepEqual(rows.map(r=>[r.jersey,r.pts]),[['0',3],['',1],['00',0]]);
 assert.equal(rows[2].assist,1);
});
test('training finals reconcile across periods and preserve all source data',()=>{
 const g=trainingGames()[1],snapshot=structuredClone(g);
 const d=analyze(g);
 assert.equal(d.margins.at(-1),g.finalScore.our-g.finalScore.opponent);
 assert.equal(d.rotation.covered,d.log.length);
 assert.equal(d.rotation.units.length,2);
 assert.equal(d.rotation.individuals.find(r=>r.players[0]==='44').bench.off,24);
 for(const [i,side] of ['offense','defense'].entries()){
  assert.equal(players(d.log,side).reduce((n,r)=>n+r.pts,0),d.teams[i].points);
  assert.equal([1,2,3,4].reduce((n,p)=>n+analyze(g,String(p)).teams[i].points,0),d.teams[i].points);
 }
 assert.deepEqual(g,snapshot);
});
test('situation samples deduplicate repeated tags and distinguish untracked trips',()=>{
 const log=[trip(1,2,{situations:['ATO'],playEvents:[{type:'ato'},{type:'ato'}]}),
  trip(2,0,{trackedTags:['transition','paintTouch'],forcedTurnover:true})];
 const rows=situations(log);
 assert.deepEqual(rows.map(r=>r.name),['ATO','No paint touch','Half court']);
 assert.equal(rows[0].samples[0].n,1);
 assert.equal(rows[1].samples[0].ppp,null);
 assert.equal(rows[2].samples[1].losses,1);
});
