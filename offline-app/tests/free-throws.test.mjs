import test from 'node:test';import assert from 'node:assert/strict';import * as M from '../dist/model.js';
import * as C from '../dist/credit.js';
const game=()=>M.createGame({team:'Varsity',opponent:'Visitors',gameDate:'2026-10-26'});
test('one made and one missed free throw stay in one possession with exactly one point',()=>{const g=game();g.draft.jersey='12';M.tapTag(g,g.focus[0]);M.startFreeThrows(g);M.recordFreeThrow(g,true);M.recordFreeThrow(g,false);assert.equal(g.possessions.length,0);assert.deepEqual(M.freeThrowSummary(g.draft),{made:1,attempted:2,points:1});const draftId=g.draft.id;M.finishFreeThrows(g,draftId);assert.equal(g.possessions.length,1);assert.equal(g.possessions[0].points,1);assert.equal(g.draft.teamSide,'defense');const a=M.totals(g).analytics;assert.equal(a.offense.possessions,1);assert.equal(a.offense.freeThrowsMade,1);assert.equal(a.offense.freeThrowsAttempted,2);assert.equal(a.offense.freeThrowPercentage,50);assert.equal(a.playerTotals[0].points,1);assert.equal(a.playerTotals[0].freeThrowsMade,1);assert.equal(M.finishFreeThrows(g,draftId),false);});
test('missed free throw plus offensive rebound and putback preserves both shooters in one possession',()=>{const g=game();g.draft.jersey='12';M.startFreeThrows(g);M.recordFreeThrow(g,true);M.recordFreeThrow(g,false);g.draft.jersey='23';M.tapTag(g,g.focus[1]);M.addFreeThrowBasket(g,2);M.finishFreeThrows(g,g.draft.id);const a=M.totals(g).analytics;assert.equal(a.offense.points,3);assert.equal(a.offense.possessions,1);assert.equal(a.offense.offensiveRebounds,1);assert.equal(a.playerTotals.find(p=>p.jersey==='12').points,1);assert.equal(a.playerTotals.find(p=>p.jersey==='23').points,2);});
test('two-point and three-point and-ones include the basket without double-counting the free throw',()=>{for(const points of [2,3]){const g=game();M.startFreeThrows(g);M.addFreeThrowBasket(g,points);M.recordFreeThrow(g,true);M.finishFreeThrows(g,g.draft.id);assert.equal(M.totals(g).analytics.offense.points,points+1);assert.equal(g.possessions.length,1);assert.equal(g.possessions[0].playEvents.filter(e=>e.type==='ftMade').length,1);assert.ok(g.possessions[0].playEvents.some(e=>e.type==='andOne'));}});
test('defensive free throws credit the opponent and reset a stop run only when the possession finishes with points',()=>{const g=game();g.autoSwitch=false;M.switchSide(g,'defense');M.finishPossession(g,0);M.finishPossession(g,0);g.draft.jersey='4';M.startFreeThrows(g);M.recordFreeThrow(g,false);M.recordFreeThrow(g,true);assert.equal(M.totals(g).analytics.intelligence.kills.currentStops,2);M.finishFreeThrows(g,g.draft.id);const a=M.totals(g).analytics;assert.equal(a.intelligence.kills.currentStops,0);assert.equal(a.defense.points,1);assert.equal(a.playerTotals[0].playerSide,'opponent');});
test('all missed free throws produce a single stop and undo restores the prior FT count',()=>{const g=game();M.switchSide(g,'defense');M.startFreeThrows(g);M.recordFreeThrow(g,false);M.recordFreeThrow(g,true);M.undoDraft(g);assert.deepEqual(M.freeThrowSummary(g.draft),{made:0,attempted:1,points:0});M.recordFreeThrow(g,false);M.finishFreeThrows(g,g.draft.id);assert.equal(M.totals(g).analytics.intelligence.kills.currentStops,1);assert.equal(M.totals(g).analytics.defense.freeThrowsAttempted,2);});
test('FT draft state and undo history survive backup restoration and reject premature finishing',()=>{const g=game();M.startFreeThrows(g);assert.throws(()=>M.finishFreeThrows(g,g.draft.id),/Record an FT/);M.recordFreeThrow(g,true);const restored=M.validateImportedGame(JSON.parse(JSON.stringify(g)));assert.equal(M.hasFreeThrows(restored.draft),true);assert.equal(M.freeThrowSummary(restored.draft).made,1);M.undoDraft(restored);assert.equal(M.freeThrowSummary(restored.draft).attempted,0);M.undoDraft(restored);assert.equal(M.hasFreeThrows(restored.draft),false);});
test('FT corrections keep the confirmed score and rebuild attempts and player points',()=>{const g=game();M.startFreeThrows(g);M.recordFreeThrow(g,true);M.recordFreeThrow(g,true);M.finishFreeThrows(g,g.draft.id);M.finishGame(g,2,0);const p=g.possessions[0];M.correctPossession(g,p.possessionId,{...p,points:1,playEvents:p.playEvents.map((e,i)=>i===2?{...e,type:'ftMiss'}:e)},'Second FT missed');assert.equal(M.totals(g).analytics.offense.points,1);assert.equal(M.totals(g).analytics.offense.freeThrowsMade,1);assert.equal(g.finalScore.our,2);});
test('counted FT points cannot be replaced by an inconsistent manual total or scoring turnover',()=>{const g=game();M.startFreeThrows(g);M.recordFreeThrow(g,true);assert.throws(()=>M.finishPossession(g,2),/counted/);assert.throws(()=>M.finishPossession(g,1,true),/turnover/);});
test('retained-ball fouls keep the same draft, side and possession until an actual outcome',()=>{const g=game(),draft=g.draft.id;M.tapTag(g,g.focus[0]);M.recordFoul(g,'retained');assert.equal(g.draft.id,draft);assert.equal(g.draft.teamSide,'offense');assert.equal(g.possessions.length,0);assert.equal(M.hasFreeThrows(g.draft),false);assert.equal(g.draft.playEvents.at(-1).type,'foulRetained');M.finishPossession(g,2);const a=M.totals(g).analytics;assert.equal(a.offense.possessions,1);assert.equal(a.offense.points,2);assert.equal(a.offense.foulsRetained,1);assert.equal(a.offense.foulsToFreeThrows,0);});
test('foul to free throws records the foul and attempts together and Undo reverses the foul choice atomically',()=>{const g=game();M.recordFoul(g,'freeThrows');assert.equal(g.draft.playEvents[0].type,'foulFreeThrows');assert.equal(M.hasFreeThrows(g.draft),true);M.undoDraft(g);assert.equal(g.draft.playEvents.length,0);assert.equal(M.hasFreeThrows(g.draft),false);M.recordFoul(g,'freeThrows');M.recordFreeThrow(g,true);M.recordFreeThrow(g,false);M.finishFreeThrows(g,g.draft.id);assert.equal(M.totals(g).analytics.offense.foulsToFreeThrows,1);assert.equal(M.totals(g).analytics.offense.possessions,1);assert.equal(M.totals(g).analytics.offense.points,1);});
test('multiple retained fouls in the same possession count fouls without inventing extra possessions',()=>{const g=game();M.switchSide(g,'defense');M.recordFoul(g,'retained');M.recordFoul(g,'retained');M.finishPossession(g,0);const a=M.totals(g).analytics;assert.equal(a.defense.foulsRetained,2);assert.equal(a.defense.possessions,1);assert.equal(a.intelligence.kills.totalStops,1);});
test('AND 1 counts one foul and basket, with one undo before the bonus shot',()=>{
 for(const points of [2,3])for(const made of [true,false]){
  const g=game();
  M.startAndOne(g,points);
  assert.throws(()=>M.startAndOne(g,points));
  M.undoDraft(g);
  assert.equal(g.draft.playEvents.length,0);
  M.startAndOne(g,points);
  assert.deepEqual(g.draft.playEvents.map(e=>e.type),['foulFreeThrows','freeThrows','andOne','made'+points]);
  M.recordFreeThrow(g,made);
  M.finishFreeThrows(g,g.draft.id);
  const a=M.totals(g).analytics.offense;
  assert.equal(a.possessions,1);
  assert.equal(a.points,points+Number(made));
  assert.equal(a.foulsToFreeThrows,1);
 }
});

test('personal fouls include draft events once and separate teams with matching numbers',()=>{
 const g=game();
 M.recordFoul(g,'retained','12');
 M.recordFoul(g,'retained','12');
 assert.equal(M.livePersonalFouls(g)[0].personalFouls,2);
 M.undoDraft(g);
 M.recordFoul(g,'retained');
 g.draft.jersey='12';
 M.recordFoul(g,'freeThrows','12');
 M.recordFreeThrow(g,true);
 M.finishFreeThrows(g,g.draft.id);
 assert.equal(M.livePersonalFouls(g)[0].personalFouls,2);
 M.recordFoul(g,'retained','12');
 M.finishPossession(g,0);
 const restored=M.validateImportedGame(JSON.parse(JSON.stringify(g)));
 const players=M.gameReport(restored).analytics.playerTotals;
 const us=players.find(p=>p.playerSide==='us');
 assert.equal(us.personalFouls,1);
 assert.equal(us.freeThrowsMade,1);
 assert.equal(players.find(p=>p.playerSide==='opponent').personalFouls,2);
});
test('and-one defender is independent of shooter and undone with basket',()=>{
 const g=game();
 g.draft.jersey='5';
 M.startAndOne(g,2,'7');
 assert.equal(M.livePersonalFouls(g)[0].jersey,'7');
 assert.equal(g.draft.jersey,'5');
 M.undoDraft(g);
 assert.deepEqual(M.livePersonalFouls(g),[]);
});

test('repeat FT buttons only reuse an explicitly credited previous attempt on the same trip',()=>{
 const g=game();
 g.creditSettings.offense=true;
 M.startFreeThrows(g);
 assert.equal(M.previousFTShooter(g),'');
 M.recordFreeThrow(g,true);
 C.assignShot(g,'00');
 assert.equal(M.previousFTShooter(g),'00');
 assert.throws(()=>M.recordFreeThrow(g,false,'3'));
 M.recordFreeThrow(g,false,'00');
 assert.equal(g.pendingShotCredit,null);
 assert.equal(g.draft.playEvents.at(-1).jersey,'00');
 M.recordFoul(g,'freeThrows');
 assert.equal(M.previousFTShooter(g),'');
 M.undoDraft(g);
 M.finishFreeThrows(g);
 assert.equal(M.previousFTShooter(g),'');
});
