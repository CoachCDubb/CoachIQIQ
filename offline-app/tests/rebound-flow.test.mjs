import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../dist/model.js';
import * as B from '../dist/basketball.js';
import {reboundRequest} from '../../foundation/rebound-prompt.js';
function game(){
 const g=M.createGame({team:'North',opponent:'South',gameDate:'2026-12-30'});
 B.apply(g,B.preset('Standard'));
 B.saveUnit(g,['0','00','3','8','10']);
 return g;
}
function miss(g){
 const before=M.clone(g);
 M.quickOutcome(g,'miss2',g.draft.id);g.revision++;
 return before;
}
test('all four rebound outcomes respect the shooter, even with auto-switch off',()=>{
 for(const auto of [false,true])for(const side of ['offense','defense'])for(const winner of ['us','them']){
  const g=game();g.autoSwitch=auto;g.draft.teamSide=side;
  const old=miss(g),kind=B.boardChoices(side)[winner];
  M.resolveBoard(g,old,kind,winner==='us'?'00':'');
  assert.equal(g.draft.teamSide,winner==='us'?'offense':'defense');
  assert.equal(g.possessions.length,Number(kind==='defensive'));
  M.quickOutcome(g,'made2',g.draft.id);
  const log=M.activeLog(M.validateImportedGame(M.clone(g)));
  assert.equal(B.study(log,side).second,kind==='offensive'?2:0);
  assert.equal(B.reboundRows(log)[0]?.jersey,winner==='us'?'00':undefined);
  assert.equal(M.boardQueue(g).length,0);
 }
});
test('late rebound links to the continuation and keeps the original assist and score',()=>{
 const g=game();miss(g);
 const pid=M.boardQueue(g)[0].possessionId;
 M.switchSide(g,'offense');
 M.quickOutcome(g,'made3',g.draft.id);
 B.setExtra(g,g.possessions.at(-1).possessionId,'assist-0','0',g.revision);
 const current=M.clone(g.draft);
 M.reviewBoard(g,pid,'offensive',g.revision);
 const log=M.activeLog(M.validateImportedGame(M.clone(g)));
 assert.equal(log.length,1);assert.equal(B.study(log,'offense').second,3);
 assert.equal(B.creditPlays(log[0]).find(x=>x.kind==='assist').value,'0');
 assert.deepEqual(g.draft,current);
 assert.throws(()=>M.reviewBoard(g,pid,'offensive',g.revision));
});
test('reopen skipped miss and credit a block before the putback, even after backup',()=>{
 const g=game();miss(g);
 const p=M.boardQueue(g)[0];
 assert.throws(()=>M.reviewBoard(g,p.possessionId,'offensive',g.revision+1));
 M.reviewBoard(g,p.possessionId,'offensive',g.revision);
 assert.equal(g.draft.teamSide,'offense');
 B.setExtra(g,g.draft.id,'block-0','10',g.revision);
 const restored=M.validateImportedGame(M.clone(g));
 M.quickOutcome(restored,'made2',restored.draft.id);
 const log=M.activeLog(restored);
 assert.equal(log.length,1);
 assert.equal(B.playerImpact(log,'defense')[0].block,1);
 assert.equal(B.study(log,'offense').second,2);
});
test('a historical rebound never switches a later possession or crosses a quarter',()=>{
 const g=game();miss(g);M.advancePeriod(g);
 const [p]=M.boardQueue(g);
 const d=M.clone(g.draft);
 M.reviewBoard(g,p.possessionId,'offensive',g.revision);
 assert.deepEqual(g.draft,d);assert.equal(g.possessions[0].offensiveRebounds,1);
 miss(g);M.quickOutcome(g,'made2',g.draft.id);
 const first=M.boardQueue(g)[0],later=M.clone(g.draft);
 M.reviewBoard(g,first.possessionId,'defensive',g.revision);
 assert.deepEqual(g.draft,later);
 assert.equal(M.boardQueue(g).length,0);
});
test('only terminal missed free throws need review, dead balls never add rebounds',()=>{
 const g=game();M.startFreeThrows(g);M.recordFreeThrow(g,false);g.pendingShotCredit=null;
 M.recordFreeThrow(g,false);g.pendingShotCredit=null;
 M.finishFreeThrows(g,g.draft.id);g.pendingCredit=null;
 assert.equal(M.boardQueue(g).length,1);
 M.reviewBoard(g,g.possessions[0].possessionId,'change',g.revision);
 assert.equal(g.possessions[0].playEvents.at(-1).rebound,'dead');
 assert.equal(g.possessions[0].playEvents.at(-2).rebound,undefined);
 assert.equal(M.boardQueue(g).length,0);
});
test('assignment-specific prompts ignore locations and disappear after another result',()=>{
 const shot={id:'m',kind:'fg',made:false,side:1,period:1};
 const state={period:1,log:[{kind:'spot'},shot]};
 assert.deepEqual(reboundRequest(state,k=>k==='dreb').choices,[{side:0,kind:'dreb'}]);
 assert.equal(reboundRequest(state,()=>false),null);
 assert.equal(reboundRequest(state,()=>true,'m'),null);
 for(const kind of ['oreb','dreb','to','stl','period','ft','fg']){
  state.log=[{kind,made:true,period:1},shot];
  assert.equal(reboundRequest(state,()=>true),null);
 }
});

test('Steal records one live turnover, returns possession and rejects repeat taps',()=>{
 const g=game();
 M.finishPossession(g,2);
 g.pendingCredit=null;
 g.autoSwitch=false;
 assert.throws(()=>M.recordSteal(g,'',g.revision));
 M.recordSteal(g,'00',g.revision);
 const p=g.possessions.at(-1);
 assert.equal(p.forcedTurnover,true);
 assert.equal(B.creditPlays(p).find(x=>x.kind==='steal').value,'00');
 assert.equal(g.draft.teamSide,'offense');
 assert.throws(()=>M.recordSteal(g,'00',g.revision));
 assert.equal(g.possessions.length,2);
});

test('review preserves the floor after a substitution or a gap in tracking',()=>{
 for(const gap of [true,false]){
  const g=game();miss(g);
  const p=M.boardQueue(g)[0];
  if(gap)g.trackingGaps=[{boundarySequence:p.sequence}];
  else B.saveUnit(g,['0','00','3','8','9']);
  const d=M.clone(g.draft);
  M.reviewBoard(g,p.possessionId,'offensive',g.revision);
  assert.deepEqual(g.draft,d);
  assert.equal(M.activeLog(g)[0].offensiveRebounds,1);
 }
});

test('quick credits keep the shooter, rebounder and putback scorer separate',()=>{
 const g=game();
 const before=miss(g);
 M.resolveBoard(g,before,'offensive','00');
 const {id}=M.quickPlayerSlot(g);
 M.creditQuickPlayer(g,id,g.revision,'0');
 assert.equal(M.quickPlayerSlot(g),undefined);
 M.quickOutcome(g,'made2',g.draft.id);
 const shot=M.quickPlayerSlot(g);
 B.setExtra(g,shot.id,'assist-2','3',g.revision);
 assert.throws(()=>M.creditQuickPlayer(g,id,g.revision,'8'));
 assert.throws(()=>M.creditQuickPlayer(g,shot.id,g.revision,'3'));
 assert.throws(()=>M.creditQuickPlayer(g,shot.id,g.revision+1,'8'));
 M.creditQuickPlayer(g,shot.id,g.revision,'8');
 assert.throws(()=>M.creditQuickPlayer(g,shot.id,g.revision,'10'));
 const log=M.activeLog(M.validateImportedGame(M.clone(g)));
 assert.deepEqual(log[0].playEvents.map(e=>e.jersey),['0','00','8']);
 assert.equal(log[0].extraCredits['assist-2'],'3');
 assert.equal(B.study(log,'offense').second,2);
 assert.equal(M.missingScorers(g).length,0);
});
test('quick turnover credit uses the original five and leaves the ball on defense',()=>{
 const g=game();
 M.quickOutcome(g,'turnover',g.draft.id);
 B.saveUnit(g,['0','00','3','8','9']);
 const slot=M.quickPlayerSlot(g);
 assert.throws(()=>M.creditQuickPlayer(g,slot.id,g.revision,'9'));
 M.creditQuickPlayer(g,slot.id,g.revision,'10');
 assert.equal(M.quickPlayerSlot(g),undefined);
 assert.equal(g.draft.teamSide,'defense');
 assert.equal(g.possessions.length,1);
 assert.equal(g.possessions[0].playEvents.at(-1).jersey,'10');
 M.quickOutcome(g,'made3',g.draft.id);
 assert.equal(M.quickPlayerSlot(g),undefined);
});
