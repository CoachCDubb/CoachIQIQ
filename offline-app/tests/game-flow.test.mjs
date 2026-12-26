import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../dist/model.js';
import * as B from '../dist/basketball.js';

function game(){
 const g=M.createGame({team:'A',opponent:'B',gameDate:'2026-01-01'});
 B.apply(g,B.preset('Advanced'));
 return g;
}
test('quick outcomes keep tracking settings, avoid prompts and reject stale taps',()=>{
 const g=game(),settings=structuredClone(g.tracking),id=g.draft.id;
 assert.ok(M.quickOutcome(g,'made3',id));
 assert.equal(M.quickOutcome(g,'made3',id),false);
 assert.equal(g.pendingCredit,null);
 assert.equal(g.draft.teamSide,'defense');
 M.quickOutcome(g,'turnover',g.draft.id);
 assert.equal(g.possessions[1].forcedTurnover,true);
 assert.equal(g.possessions[0].playEvents[0].jersey,'');
 assert.equal(g.pendingCredit,null);
 assert.deepEqual(g.tracking,settings);
 assert.equal(M.validateImportedGame(structuredClone(g)).possessions.length,2);
});
test('miss and putback share one possession and one second-chance score',()=>{
 const g=game(),before=structuredClone(g);
 M.quickOutcome(g,'miss3',g.draft.id);
 g.revision++;
 M.resolveBoard(g,before,'offensive');
 M.quickOutcome(g,'made2',g.draft.id);
 assert.deepEqual(B.gameFlow(g)[0].recent,{n:1,points:2,losses:0,empty:0,second:2});
 assert.deepEqual(g.possessions[0].playEvents.map(x=>x.type),['miss3','offensiveRebound','made2']);
 M.undoPossession(g);
 assert.equal(B.gameFlow(g)[0].recent.n,0);
});
test('equal windows handle uneven sides, voids and missing stretches',()=>{
 const g=game();
 g.autoSwitch=false;
 for(let i=0;i<10;i++)M.quickOutcome(g,i<5?'made2':'turnover',g.draft.id);
 const [us,them]=B.gameFlow(g);
 assert.equal(B.flowChange(us),'10 fewer points · turnovers 0 → 5 · empty trips 0 → 5');
 assert.equal(them.recent.n,0);
 g.possessions[0].voided=true;
 assert.equal(B.gameFlow(g)[0].prior,null);
 g.trackingGaps=[{boundarySequence:8}];
 assert.equal(B.gameFlow(g)[0].recent.n,2);
 assert.deepEqual(B.gameFlow(g)[0].series,[0,0]);
 g.possessions[9].voided=true;
 assert.deepEqual(B.gameFlow(g)[0].series,[0]);
 assert.deepEqual(B.gameFlow(g)[1].series,[]);
});
