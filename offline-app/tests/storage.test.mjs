import 'fake-indexeddb/auto';import test,{after} from 'node:test';import assert from 'node:assert/strict';import * as initial from '../dist/db.js';import {createGame,tapTag,startFreeThrows,recordFreeThrow,freeThrowSummary} from '../dist/model.js';
let db=initial;const game=()=>createGame({team:'Varsity',opponent:'Visitors',gameDate:'2026-10-26'});
test('database commits the unfinished draft and reloads the identical saved revision',async()=>{const g=game();tapTag(g,g.focus[0]);const saved=await db.putGame(g,0),read=await db.getGame(g.id);assert.equal(saved.revision,1);assert.equal(read.draft.playEvents.length,1);assert.equal(read.updatedAt,saved.updatedAt);});
test('two simultaneous tab writes with the same revision cannot silently overwrite one another',async()=>{const first=await db.putGame(game(),0),a=structuredClone(first),b=structuredClone(first);a.opponent='A';b.opponent='B';const results=await Promise.allSettled([db.putGame(a,1),db.putGame(b,1)]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(results.filter(r=>r.status==='rejected').length,1);assert.equal((await db.getGame(first.id)).revision,2);});
test('a failed structured clone aborts the transaction and preserves the previous saved game',async()=>{const first=await db.putGame(game(),0),bad={...first,unsafe:()=>{}};await assert.rejects(db.putGame(bad,1));const read=await db.getGame(first.id);assert.equal(read.revision,1);assert.equal(read.unsafe,undefined);});
test('linked team settings persist separately from the visible saved game list',async()=>{await db.putTeamLink({format:'coachiq-team-link',schema:1,teams:['Exact Varsity'],season:'2026'});assert.equal((await db.getTeamLink()).teams[0],'Exact Varsity');assert.ok((await db.listGames()).every(g=>g.format==='coachiq-offline-game'));await db.putTeamLink({format:'coachiq-team-link',schema:1,teams:['Updated Varsity'],season:'2027'});assert.equal((await db.getTeamLink()).teams[0],'Updated Varsity');});
test('unfinished free throws and their undo history commit and reload with the live game',async()=>{const g=game();startFreeThrows(g);recordFreeThrow(g,true);recordFreeThrow(g,false);const saved=await db.putGame(g,0),read=await db.getGame(saved.id);assert.deepEqual(freeThrowSummary(read.draft),{made:1,attempted:2,points:1});assert.equal(read.draftHistory.length,3);assert.equal(read.possessions.length,0);});
test('deleting one local game preserves other games and the linked team settings',async()=>{const first=await db.putGame(game(),0),other=await db.putGame(game(),0),linkBefore=await db.getTeamLink();assert.equal(await db.deleteGame(first.id,first.revision),true);assert.equal(await db.getGame(first.id),undefined);assert.equal((await db.getGame(other.id)).id,other.id);assert.deepEqual(await db.getTeamLink(),linkBefore);assert.ok(!(await db.listGames()).some(g=>g.id===first.id));});
test('a stale delete cannot remove a game updated in another tab',async()=>{const first=await db.putGame(game(),0),updated=await db.putGame({...first,opponent:'Updated opponent'},first.revision);await assert.rejects(db.deleteGame(first.id,first.revision),/changed in another tab/);assert.equal((await db.getGame(first.id)).revision,updated.revision);});
test('an open stale game cannot silently recreate its deleted record on the next save',async()=>{const first=await db.putGame(game(),0);await db.deleteGame(first.id,first.revision);await assert.rejects(db.putGame({...first,opponent:'Stale copy'},first.revision),/changed in another tab/);assert.equal(await db.getGame(first.id),undefined);});
test('repeated deletion is idempotent and settings cannot be deleted through the game API',async()=>{const first=await db.putGame(game(),0);await db.deleteGame(first.id,first.revision);assert.equal(await db.deleteGame(first.id,first.revision),false);await assert.rejects(db.deleteGame('TEAM-LINK',1),/saved GameDay game/);assert.ok(await db.getTeamLink());});
test('closing the database and reopening through a fresh module retains games and drafts',async()=>{const first=game();tapTag(first,first.focus[0]);const saved=await db.putGame(first,0);(await db.openDB()).close();db=await import('../dist/db.js?reopened='+Date.now());const read=await db.getGame(saved.id);assert.equal(read.draft.playEvents.length,1);assert.equal(read.team,'Varsity');assert.equal(read.revision,1);});
after(async()=>{(await db.openDB()).close();});

test('one recovery snapshot rotates with successful saves only and disappears on delete or lock',async()=>{
 const first=await db.putGame(game(),0);
 const edited=structuredClone(first);
 tapTag(edited,edited.focus[0]);
 const next=await db.putGame(edited,first.revision);
 assert.deepEqual(await db.previousGame(next),first);
 await assert.rejects(db.putGame(first,first.revision));
 await assert.rejects(db.putGame({...next,bad:()=>0},next.revision));
 assert.deepEqual(await db.previousGame(next),first);
 const restored=await db.putGame(first,next.revision);
 assert.deepEqual(await db.previousGame(restored),next);
 await db.deleteGame(first.id,restored.revision);
 assert.equal(await db.previousGame(restored),null);
 const live=await db.putGame(game(),0);
 const saved=await db.putGame(live,1);
 await db.putGame({...saved,transferLocked:true},2);
 assert.equal(await db.previousGame(saved),null);
});
test('library restore is atomic, rejects duplicate IDs and never overwrites another tab',async()=>{
 const [a,b,c]=[game(),game(),game()];
 await assert.rejects(db.restoreGames([a,a]));
 await assert.rejects(db.restoreGames([a,{...b,bad:()=>0},c]));
 assert.equal(await db.getGame(a.id),undefined);
 assert.equal(await db.getGame(c.id),undefined);
 const [first,second]=await Promise.all([db.restoreGames([a,b]),db.restoreGames([{...b,opponent:'Changed'},c])]);
 assert.equal(first.length+second.length,3);
 assert.equal((await db.getGame(b.id)).opponent,b.opponent);
 assert.deepEqual(await db.restoreGames([a,b,c]),[]);
});
test('write probe leaves no visible records',async()=>{
 const before=await db.listGames();
 assert.equal(await db.verifyStorage(),true);
 assert.deepEqual(await db.listGames(),before);
});

test('history keeps three revisions, ignores failed writes and clears every slot on lock or deletion',async()=>{
 for(const lock of [false,true]){
  let g=await db.putGame(game(),0);
  for(let n=0;n<5;n++)g=await db.putGame({...g,opponent:'Team '+n},g.revision);
  await assert.rejects(db.putGame({...g,invalid:()=>null},g.revision));
  const history=await db.recoveryHistory(g);
  assert.deepEqual(history.map(p=>p.revision),[5,4,3]);
  const restored=await db.putGame(history[2],g.revision);
  assert.equal(restored.opponent,'Team 1');
  assert.deepEqual(await db.previousGame(restored),g);
  if(lock)await db.putGame({...restored,transferLocked:true},restored.revision);
  else await db.deleteGame(restored.id,restored.revision);
  assert.deepEqual(await db.recoveryHistory(restored),[]);
 }
});
test('a pending rebound survives reopening and only applies to the matching saved miss',async()=>{
 const M=await import('../dist/model.js');
 const g=game();
 M.tapTag(g,g.focus[0]);
 const before=await db.putGame(structuredClone(g),0);
 M.quickOutcome(g,'miss2',g.draft.id);
 const miss=await db.putGame(g,before.revision,true);
 const prior=await db.pendingRebound(await db.getGame(g.id));
 assert.deepEqual(prior,before);
 const retained=structuredClone(miss);
 M.resolveBoard(retained,prior,'offensive');
 assert.equal(retained.possessions.length,0);
 assert.equal(retained.draft.offensiveRebounds,1);
 assert.equal(retained.draft.paintTouch,true);
 const skipped=await db.putGame(miss,miss.revision);
 assert.equal(await db.pendingRebound(skipped),null);
});
test('old recovery saves still open after a version update',async()=>{
 const prior=await db.putGame(game(),0);
 await db.putGame({id:'PREVIOUS-'+prior.id,previous:prior},0);
 assert.deepEqual(await db.previousGame({...prior,revision:2}),prior);
});
