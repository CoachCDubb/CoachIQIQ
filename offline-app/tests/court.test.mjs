import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../dist/model.js';
import {shotConflicts,teamJerseys,shootingRows,shootingAttempts,shootingSplits,courtFouls,locatedShots,shotCharts,shotPoint,shotValue} from '../dist/court.js';

const game=()=>M.createGame({team:'Home',opponent:'Away',gameDate:'2026-10-30'});
const rim={x:250,y:52},wing={x:32,y:90};

test('court scales to the display and distinguishes corners, arc and lane',()=>{
 assert.deepEqual(shotPoint({left:10,top:30,width:250,height:210},135,56),rim);
 assert.deepEqual([rim,wing,{x:55,y:2},{x:250,y:260}].map(shotValue),[2,3,2,3]);
});

test('multiple shots survive backup, undo and reporting without duplicating possessions',()=>{
 const g=game();
 M.recordMiss(g,3,wing,true);
 M.recordMiss(g,2,rim,true);
 M.undoDraft(g);
 M.tapTag(g,{type:'offensiveRebound'});
 M.finishPossession(g,2,false,g.draft.id,rim);
 M.recordMiss(g,3,wing,false);
 const restored=M.validateImportedGame(JSON.parse(JSON.stringify(g)));
 const report=M.gameReport(restored);
 assert.equal(report.analytics.offense.possessions,1);
 assert.equal(report.analytics.offense.points,2);
 const log=report.objectiveGame.possessions;
 const html=shotCharts(log);
 assert.match(html,/Us · 1\/2/);
 assert.match(html,/Opponent · 0\/1/);
 assert.equal(shotCharts(log.map(p=>({...p,voided:true}))), '');
});

test('skips, free throws and invalid coordinates never create phantom locations',()=>{
 const g=game();
 M.finishPossession(g,2);
 M.finishPossession(g,3,false,g.draft.id,{x:-1,y:24});
 M.startFreeThrows(g);
 M.recordFreeThrow(g,true);
 M.finishFreeThrows(g,g.draft.id);
 assert.equal(shotCharts(g.possessions),'');
});

test('each miss credits only its shooter through rebounds, corrections and restore',()=>{
 const g=game();
 g.draft.jersey='5';
 M.recordMiss(g,3,wing,true,'00');
 assert.equal(g.draft.jersey,'5');
 M.recordMiss(g,2,undefined,true,'');
 M.finishPossession(g,2);
 M.recordMiss(g,2,rim,false,'00');
 const restored=M.validateImportedGame(JSON.parse(JSON.stringify(g)));
 const totals=()=>M.gameReport(restored).analytics.playerTotals;
 assert.equal(totals().filter(p=>p.jersey==='00'&&p.fieldGoalMisses===1).length,2);
 assert.equal(totals().find(p=>p.jersey==='5').fieldGoalMisses,0);
 const p=restored.possessions[0];
 M.correctPossession(restored,p.possessionId,{...p,playEvents:p.playEvents.map((e,i)=>i?e:{...e,jersey:'7'})},'Correct shooter');
 assert.equal(totals().find(p=>p.jersey==='7').fieldGoalMisses,1);
 assert.deepEqual(restored.possessions[0].playEvents[0].spot,wing);
});

test('quick charts isolate shooters by team, include draft shots and separate unassigned attempts',()=>{
 const g=game();
 M.recordMiss(g,2,rim,false,'12');
 M.recordMiss(g,3,wing,true,'12');
 M.recordMiss(g,2,rim,true,'');
 M.recordMiss(g,2,undefined,true,'12');
 const log=[...M.activeLog(g),g.draft];
 assert.equal(locatedShots(log,'offense','12')[0].type,'miss2');
 assert.deepEqual(locatedShots(log,'defense','12').map(e=>e.type),['miss3']);
 assert.equal(locatedShots(log,'defense','').length,1);
 assert.equal(locatedShots(log,'defense').length,2);
 assert.equal(locatedShots(log,'defense','7').length,0);
});

test('fouls follow the committing team even for identical jerseys, skipped players and voids',()=>{
 const g=game();
 M.recordFoul(g,'retained','00');
 M.recordFoul(g,'retained');
 M.finishPossession(g,0);
 M.recordFoul(g,'freeThrows','00');
 const log=[...g.possessions,g.draft,{...g.draft,voided:true}];
 assert.deepEqual(courtFouls(log,'offense'),{total:1,rows:[['00',1]]});
 assert.deepEqual(courtFouls(log,'defense'),{total:2,rows:[['00',1],['',1]]});
});

test('shooting splits count skipped locations and technical FTs, isolating side and jersey',()=>{
 const playEvents=['made2','miss2','made3','ftMiss','made1'].map(type=>({type,jersey:'00'}));
 playEvents.push({type:'miss3',jersey:'9'});
 const log=[{teamSide:'offense',playEvents},{teamSide:'defense',playEvents},{teamSide:'offense',playEvents,voided:true}];
 const technical=[{side:'our',made:true,jersey:'00'},{side:'our',made:true,jersey:'00',voided:true}];
 const percentages=(side,j)=>shootingSplits(shootingAttempts(log,side,technical,j)).map(r=>r.pct);
 assert.deepEqual(percentages('offense','00'),['67%','50%','100%','50%']);
 assert.deepEqual(percentages('offense','all'),['50%','50%','50%','50%']);
 assert.deepEqual(percentages('defense','9'),['0%','—','0%','—']);
 assert.equal(percentages('defense','00')[3],'0%');
});

test('all player rows reconcile with team totals including unassigned and free throw only players',()=>{
 const log=[{teamSide:'offense',playEvents:[{type:'made2',jersey:0},{type:'miss3'},{type:'ftMiss',jersey:'00'},{type:'foulRetained',jersey:'7'}]},
 {teamSide:'defense',playEvents:[{type:'foulFreeThrows',jersey:'23'}]}];
 const technical=[{side:'our',made:true,jersey:'13'},{side:'our',made:false,jersey:'99',voided:true}];
 const numbers=teamJerseys([{jersey:'8'}],log,'offense',technical);
 assert.deepEqual(numbers,['8','0','00','23','13']);
 const attempts=shootingAttempts(log,'offense',technical);
 const rows=shootingRows(numbers,attempts);
 assert.deepEqual(rows.map(r=>r.jersey),[...numbers,'']);
 assert.equal(shootingAttempts(log,'offense',technical,'0').length,1);
 for(const [i,split] of shootingSplits(attempts).entries()){
  for(const key of ['made','total'])assert.equal(rows.reduce((n,r)=>n+r.splits[i][key],0),split[key]);
 }
});

test('unassigned misses can be credited individually without changing All players',()=>{
 const g=game();
 M.recordMiss(g,3,wing,true,'');
 M.recordMiss(g,2,rim,false,'');
 const missing=M.missingScorers(g);
 assert.equal(missing.length,2);
 const before=shootingSplits(shootingAttempts(g.possessions,'offense'));
 M.assignMissingScorer(g,missing[1],'00');
 assert.equal(M.missingScorers(g).length,1);
 assert.deepEqual(shootingSplits(shootingAttempts(g.possessions,'offense')),before);
 assert.deepEqual(locatedShots(g.possessions,'offense','00')[0].spot,rim);
});

test('court review flags conflicting saved values without reclassifying the score',()=>{
 const g=game();
 M.finishPossession(g,2,false,g.draft.id,wing);
 M.finishPossession(g,3,false,g.draft.id,rim);
 M.finishPossession(g,2);
 const log=[...g.possessions,{...g.possessions[0],voided:true}];
 const before=structuredClone(log);
 assert.deepEqual(shotConflicts(log).map(c=>[c.recorded,c.location]),[[2,3],[3,2]]);
 assert.deepEqual(log,before);
});
