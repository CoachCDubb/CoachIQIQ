import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../dist/model.js';
import * as A from '../dist/alerts.js';
const game=()=>M.createGame({team:'Home',opponent:'Away',gameDate:'2026-10-30'});
function trip(g,side,points=0,j='',tag){
 if(g.draft.teamSide!==side)M.switchSide(g,side);
 g.draft.jersey=j;
 if(tag)M.tapTag(g,{type:tag});
 M.finishPossession(g,points);
 A.sync(g);
}
const find=(g,key)=>A.snapshot(g).live.find(a=>a.key===key);
test('foul warnings use committing side, include unfinished play, undo, escalate and honor halves',()=>{
 const g=game();
 for(let i=0;i<2;i++)M.recordFoul(g,'retained','00');
 assert.match(find(g,'foul:defense:00:2').title,/Away #00/);
 M.undoDraft(g);
 assert.equal(find(g,'foul:defense:00:2'),undefined);
 M.recordFoul(g,'retained','00');
 g.gameFormat='Halves';
 assert.equal(find(g,'foul:defense:00:2'),undefined);
 M.recordFoul(g,'freeThrows','00');
 assert.ok(find(g,'foul:defense:00:3'));
 g.period=2;
 assert.equal(find(g,'foul:defense:00:3'),undefined);
 M.recordFoul(g,'retained','00');
 assert.ok(find(g,'foul:defense:00:4'));
});
test('kills span alternating possessions, do not repeat until the next milestone and reset on a score',()=>{
 const g=game();
 for(let i=0;i<3;i++){trip(g,'offense',2);trip(g,'defense');}
 assert.match(find(g,'kill:1').title,/3 straight stops/);
 A.respond(g,find(g,'kill:1').id,'dismiss');
 trip(g,'defense');
 assert.ok(!find(g,'kill:1'));
 trip(g,'defense');trip(g,'defense');
 assert.match(find(g,'kill:2').title,/Double kill/);
 trip(g,'defense',2);
 assert.ok(!find(g,'kill:2'));
 M.undoPossession(g);
 assert.ok(find(g,'kill:2'));
 M.markTrackingGap(g);
 assert.equal(A.evaluate(g).length,0);
});
test('distinguish a personal scoring streak from unanswered points, including technical shots once',()=>{
 const g=game();
 trip(g,'defense',3,'12');trip(g,'offense',2,'12');trip(g,'defense',3,'12');
 assert.ok(find(g,'solo:defense:12'));
 assert.ok(!find(g,'run:defense'));
 trip(g,'defense',2,'12');
 assert.ok(find(g,'shot:defense:12:true'));
 M.recordTechnicalFreeThrow(g,'opponent',true);
 assert.match(find(g,'run:defense').title,/6–0/);
 assert.ok(!find(g,'solo:defense:12'));
 M.undoTechnicalFreeThrow(g);
 assert.ok(!find(g,'run:defense'));
 trip(g,'defense',2);
 assert.ok(!find(g,'solo:defense:12'));
 assert.ok(!find(g,'shot:defense:12:true'));
});
test('alert state round trips through backup, resets when play changes and obeys settings',()=>{
 const g=game();
 g.alertSettings={dry:2,paint:0,efficiency:1.4};
 trip(g,'offense');trip(g,'offense');
 const a=find(g,'dry');
 A.respond(g,a.id,'dismiss');
 const copy=M.validateImportedGame(JSON.parse(JSON.stringify(g)));
 trip(copy,'offense');trip(copy,'offense');
 assert.ok(!find(copy,'dry')&&!find(copy,'paint'));
 trip(copy,'offense',2);trip(copy,'offense');trip(copy,'offense');
 assert.notEqual(find(copy,'dry').id,a.id);
 assert.equal(A.settings(copy).efficiency,1.4);
});
test('adjustment check uses five relevant trips and revises comparisons after corrections',()=>{
 const g=game();
 for(let i=0;i<5;i++)trip(g,'defense',0,'',i<4?'offensiveRebound':null);
 A.respond(g,find(g,'boards').id,'address');
 const h=g.alertHistory.find(h=>h.addressed);
 for(let i=0;i<4;i++){trip(g,'offense');trip(g,'defense');}
 assert.ok(!find(g,'check:'+h.id));
 trip(g,'defense');
 assert.match(find(g,'check:'+h.id).title,/4 → 0/);
 const p=g.possessions.at(-1);
 M.correctPossession(g,p.possessionId,{...p,offensiveRebounds:1,playEvents:[{type:'offensiveRebound'}]},'Missed rebound');
 assert.match(find(g,'check:'+h.id).title,/4 → 1/);
 M.undoPossession(g);
 assert.ok(!find(g,'check:'+h.id));
});
test('no negative paint or follow-up inference across untracked possessions',()=>{
 const g=game();
 for(let i=0;i<5;i++)trip(g,'offense');
 assert.ok(find(g,'paint'));
 g.possessions.at(-2).trackedTags=[];
 assert.ok(!find(g,'paint'));
 A.respond(g,find(g,'dry').id,'address');
 M.markTrackingGap(g);
 for(let i=0;i<5;i++)trip(g,'offense',2);
 assert.equal(A.comparison(g,g.alertHistory.find(h=>h.addressed)),null);
});
test('use recent tracked tags and avoid counting voided or short windows',()=>{
 const g=game();
 for(let i=0;i<4;i++)trip(g,'offense',2,'','paintTouch');
 for(let i=0;i<4;i++)trip(g,'offense');
 assert.match(find(g,'lift').title,/2.00 PPP/);
 for(let i=0;i<9;i++)trip(g,'defense',2,'','transition');
 assert.ok(find(g,'transition:1'));
 assert.ok(!find(g,'efficiency'));
 trip(g,'defense',2);
 assert.ok(find(g,'efficiency'));
 assert.equal(A.snapshot(g).live[0].key,'run:defense');
});
test('timeout priorities combine hot and solo scoring cues for the same player',()=>{
 const g=game();
 for(let i=0;i<4;i++)trip(g,'defense',3,'4');
 const list=A.priorities(A.snapshot(g).live);
 assert.equal(list.length,3);
 assert.deepEqual(list.map(h=>h.key),['run:defense','solo:defense:4','leak']);
 assert.equal(A.snapshot(g).live.filter(a=>a.key==='run:defense').length,1);
});
test('disable every rule or restore defaults without altering possessions',()=>{
 const g=game();
 for(let i=0;i<6;i++)trip(g,'defense',2,'9');
 const saved=structuredClone(g.possessions);
 g.alertSettings=Object.fromEntries(Object.keys(A.rules).map(k=>[k,0]));
 A.sync(g);
 assert.deepEqual(A.snapshot(g).live,[]);
 delete g.alertSettings;
 A.sync(g);
 assert.ok(find(g,'run:defense'));
 assert.deepEqual(saved,g.possessions);
});
test('player turnover and pressure windows require completed trips',()=>{
 const g=game();
 g.autoSwitch=false;
 for(let i=0;i<5;i++){
  M.finishPossession(g,0,i<3);
  if(i<3)g.possessions.at(-1).playEvents.push({type:'turnoverCommitted',jersey:'11',playerSide:'us'});
 }
 assert.match(find(g,'losses').title,/#11/);
 M.switchSide(g,'defense');
 for(let i=0;i<7;i++)M.finishPossession(g,0,i<4);
 assert.ok(find(g,'pressure'));
});
test('seven straight points show actual scoring evidence without a play recommendation by default',()=>{
 const g=game();
 for(let i=0;i<3;i++){
  g.draft.jersey='24';
  M.finishPossession(g,2,false,g.draft.id,i<2?{x:250,y:80}:undefined);
  trip(g,'defense',2,'24');
 }
 M.recordTechnicalFreeThrow(g,'our',true);
 g.technicalFreeThrows[0].jersey='24';
 A.sync(g);
 const h=find(g,'solo:offense:24');
 assert.match(h.title,/Our #24 scored our last 7 points/);
 assert.deepEqual(A.details(g,h),['3 two-pointers · 1 free throw · 2 in the paint']);
 assert.doesNotMatch(h.tip,/screen/i);
 g.alertSettings={mode:'facts'};
 assert.deepEqual(A.details(g,h),[]);
 g.alertSettings.mode='suggestions';
 assert.deepEqual(A.details(g,h),[h.evidence,h.tip]);
 const restored=M.validateImportedGame(JSON.parse(JSON.stringify(g)));
 assert.equal(A.mode(restored),'suggestions');
 assert.equal(find(restored,h.key).id,h.id);
});
test('old advice stays hidden in default mode and mode changes preserve adjustment monitoring',()=>{
 const g=game();
 for(let i=0;i<5;i++)trip(g,'offense');
 const h=find(g,'dry');
 assert.deepEqual(A.details(g,{tip:'Old suggestion'}),[]);
 A.respond(g,h.id,'address');
 g.alertSettings={mode:'facts'};
 for(let i=0;i<5;i++)trip(g,'offense',2);
 const update=find(g,'check:'+h.id);
 assert.match(update.title,/0 → 10/);
 assert.deepEqual(A.details(g,update),[]);
 g.alertSettings.mode='unknown';
 assert.equal(A.mode(g),'insights');
 assert.deepEqual(A.details(g,update),[update.evidence]);
});

test('turnover alerts use recorded causes and following trips in the same period',()=>{
 const g=game();
 for(let i=0;i<5;i++){
  M.finishPossession(g,0,true,g.draft.id,null,{ball:'Live',cause:'Bad pass'});
  if(i===2)M.advancePeriod(g);
  if(i<4)M.finishPossession(g,2);
 }
 const h=find(g,'losses');
 assert.match(h.evidence,/Bad pass ×5/);
 assert.match(h.evidence,/6 points allowed on 3 ensuing trips/);
 assert.match(h.tip,/passing window/);
 assert.deepEqual(A.details(g,h),[h.evidence]);
});
test('boards count scoring after the first offensive rebound only, including multiple putbacks',()=>{
 const g=game();
 for(let i=0;i<5;i++){
  M.switchSide(g,'defense');
  if(i===0){
   M.startFreeThrows(g);
   M.recordFreeThrow(g,true);
   M.recordFreeThrow(g,false);
   M.tapTag(g,{type:'offensiveRebound'});
   M.addFreeThrowBasket(g,2);
   M.finishFreeThrows(g);
  }else if(i===1){
   for(let k=0;k<2;k++)M.recordMiss(g,2,null,false,'12',{rebound:'offensive'});
   M.finishPossession(g,3);
  }else M.finishPossession(g,0);
 }
 const h=find(g,'boards');
 assert.match(h.evidence,/2 of 5 trips extended · 5 second-chance points/);
 assert.match(h.tip,/putback/);
});
test('a drought of good looks differs from difficult shots and respects alert modes',()=>{
 for(const quality of ['Great','Tough']){
  const g=game();
  for(let i=0;i<3;i++){
   M.switchSide(g,'offense');
   M.recordMiss(g,2,null,false,'12',{quality});
  }
  const h=find(g,'dry');
  assert.match(h.tip,quality==='Great'?/shot quality/:/extra pass/);
  assert.deepEqual(A.details({...g,alertSettings:{mode:'facts'}},h),[]);
 }
});
test('a live paint touch clears the dry stretch before the bonus FT, undo restores it',()=>{
 const g=game();
 for(let i=0;i<4;i++)trip(g,'offense');
 M.switchSide(g,'offense');
 assert.match(find(g,'paint').title,/4 completed possessions/);
 M.tapTag(g,{type:'paintTouch'});
 assert.ok(!find(g,'paint'));
 M.startAndOne(g,2);
 assert.ok(!find(g,'paint'));
 M.undoDraft(g);
 M.undoDraft(g);
 assert.ok(find(g,'paint'));
});

test('removing paint and switching off boards retires old tracking alerts',()=>{
 const g=game();
 for(let i=0;i<5;i++)trip(g,'offense');
 for(let i=0;i<5;i++)trip(g,'defense',0,'','offensiveRebound');
 assert.ok(find(g,'paint'));
 assert.ok(find(g,'boards'));
 M.setFocusBySide(g,{offense:[],defense:[]});
 g.tracking={reboundMode:'off',manualBoard:false};
 assert.ok(!find(g,'paint'));
 assert.ok(!find(g,'boards'));
 assert.ok(find(g,'dry'));
});

test('alert highlights leave room for a different issue without dropping history',()=>{
 const live=['run:defense','leak','efficiency','losses','dry'].map(key=>({key}));
 assert.deepEqual(A.alertHighlights(live),[live[0],live[3]]);
 assert.equal(live.length,5);
 assert.deepEqual(A.alertHighlights([]),[]);
 const player=['solo:defense:3','shot:defense:3:true','foul:offense:3:4'].map(key=>({key}));
 assert.deepEqual(A.alertHighlights(player),[player[0],player[2]]);
});
