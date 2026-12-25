import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../dist/model.js';
import * as B from '../dist/basketball.js';
function game(){
 const g=M.createGame({team:'Our team',opponent:'Visitors',gameDate:'2026-10-26',periodLength:8});
 B.apply(g,B.preset('Advanced'));
 return g;
}
test('presets snapshot options, basic suppresses prompts and older games keep manual scoring',()=>{
 const g=game(),p=B.preset('Basic');
 B.apply(g,p);
 p.chart=true;
 assert.equal(B.config(g).chart,false);
 M.finishPossession(g,2);
 assert.equal(g.pendingCredit,null);
 assert.equal(B.config({}).fast,false);
 assert.equal(B.config({}).players,true);
 assert.equal(B.arcDistance({x:250,y:250}),0);
});
test('OREB is a single undo step, retains the trip and carries grades, five and situations through backup',()=>{
 const g=game();
 g.lineup=['0','1','2','3','4'];
 M.toggleSituation(g,'BLOB');
 const miss=()=>M.recordMiss(g,3,null,false,'12',{quality:'Good',rebound:'offensive'});
 miss();
 assert.equal(g.draft.offensiveRebounds,1);
 M.undoDraft(g);
 assert.equal(g.draft.offensiveRebounds,0);
 miss();
 g.draft.jersey='1';
 M.finishPossession(g,2,false,g.draft.id,null,{quality:'Great'});
 const log=M.activeLog(M.validateImportedGame(M.clone(g)));
 const a=B.study(log,'offense');
 assert.equal(a.trips,1);
 assert.equal(a.efg,'50%');
 assert.equal(a.second,2);
 assert.equal(a.unknown,0);
 assert.equal(a.quality[0].label,'Good');
 assert.equal(a.groups[0].label,'BLOB');
 assert.equal(B.units(log)[0].scored,2);
});
test('known boards exclude dead balls and unknowns',()=>{
 const g=game();
 M.recordMiss(g,2,null,false,'3',{rebound:'defensive'});
 M.recordMiss(g,2,null,false,'4',{rebound:'dead'});
 M.recordMiss(g,2,null,false,'3');
 assert.equal(B.study(g.possessions,'offense').orb,'0%');
 assert.equal(B.study(g.possessions,'defense').orb,'—');
 assert.equal(B.study(g.possessions,'offense').unknown,1);
});
test('turnover points require adjacent trips with no gap',()=>{
 const g=game();
 B.apply(g,B.preset('Basic'));
 M.finishPossession(g,0,true,g.draft.id,null,{ball:'Live',cause:'Bad pass'});
 M.finishPossession(g,3);
 const log=M.activeLog(g);
 assert.equal(B.study(log,'defense').livePts,3);
 assert.equal(B.study(log,'offense').types[0].label,'Bad pass');
 log[1].gapBefore=true;
 assert.equal(B.study(log,'defense').livePts,0);
});
test('kill opportunities, doubles, scoring after kills and filtered periods',()=>{
 const g=game();
 B.apply(g,B.preset('Basic'));
 for(let i=0;i<7;i++){
  if(i===4)M.advancePeriod(g);
  M.finishPossession(g,2);
  M.finishPossession(g,0);
 }
 const s=B.stops(g.possessions);
 assert.equal(s.kills,2);
 assert.equal(s.doubles,1);
 assert.equal(s.after,4);
 assert.equal(B.windowGame(g,'last5').possessions.length,5);
 assert.equal(B.windowGame(g,'1').possessions.length,8);
 assert.equal(B.momentum(g.possessions).at(-1),14);
 g.possessions[5].gapBefore=true;
 assert.equal(B.stops(g.possessions).kills,1);
});
