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
