import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../dist/model.js';

const game=()=>M.createGame({team:'Équipe',opponent:'Visitors',gameDate:'2026-10-26'});
test('portable game files respect UTF-8 byte and count limits and preserve unfinished trips',()=>{
 const g=game();
 M.recordMiss(g,2,{x:45,y:55},false,'2',{rebound:'offensive'});
 const bytes=x=>Buffer.byteLength(JSON.stringify(x));
 const limit=bytes(M.gameBackups([g])[0]);
 const parts=M.gameBackups([g,game()],limit);
 assert.equal(parts.length,2);
 assert.ok(parts.every(p=>bytes(p)<=limit));
 assert.throws(()=>M.gameBackups([g],limit-1));
 assert.deepEqual(M.gameBackups(Array.from({length:101},game)).map(p=>p.games.length),[100,1]);
 const restored=M.validateImportedGame(JSON.parse(JSON.stringify(parts[0].games[0])));
 assert.equal(restored.draft.offensiveRebounds,1);
 assert.deepEqual(restored.draft.playEvents[0].spot,{x:45,y:55});
 M.undoDraft(restored);
 assert.equal(restored.draft.playEvents.length,0);
});
test('reject damaged current or undo drafts before restore',()=>{
 const g=game();
 M.tapTag(g,g.focus[0]);
 for(const draft of [g.draft,g.draftHistory[0]]){
  draft.playEvents.push({type:'not-a-play'});
  assert.throws(()=>M.validateImportedGame(M.clone(g)));
  draft.playEvents.pop();
 }
 g.draft.offensiveRebounds=1;
 assert.throws(()=>M.validateImportedGame(g));
});
