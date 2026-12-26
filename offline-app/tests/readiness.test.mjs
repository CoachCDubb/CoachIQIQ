import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../dist/model.js';
import * as B from '../dist/basketball.js';
import * as A from '../dist/alerts.js';
import {aggregate} from '../dist/season.js';

test('sample season restores with accurate finals, shot charts and a live lineup',()=>{
 const games=M.trainingGames().map(g=>M.validateImportedGame(M.clone(g)));
 assert.equal(games.filter(g=>g.practice).length,6);
 assert.equal(games.at(-1).status,'live');
 assert.equal(games.at(-1).lineup.length,5);
 for(const g of games.slice(0,5)){
  assert.deepEqual(g.finalScore,M.totals(g).score);
  assert.ok(g.possessions.some(p=>p.playEvents.some(e=>e.spot)));
 }
});
test('300 trips through double OT retain the score, identities and stats through backup and stale taps',()=>{
 const g=M.createGame({team:'Blue',opponent:'West',gameDate:'2026-01-01'});
 B.saveUnit(g,['00','1','2','3','4']);
 for(let i=0;i<300;i++){
  if(i&&i%50===0)M.advancePeriod(g);
  const id=g.draft.id;
  const result=['made3','made2','turnover','miss2'][i%4];
  assert.ok(M.quickOutcome(g,result,id));
  assert.equal(M.quickOutcome(g,result,id),false);
  A.sync(g);
 }
 assert.equal(g.period,6);
 const copy=M.validateImportedGame(JSON.parse(JSON.stringify(g)));
 assert.deepEqual(M.totals(copy).score,{our:225,opponent:150});
 assert.equal(copy.possessions.length,300);
 assert.equal(new Set(copy.possessions.map(p=>p.possessionId)).size,300);
 assert.equal(B.rotation(copy.possessions).units[0].margin,75);
 M.finishGame(copy,225,150);
 const stats=aggregate(Array(30).fill(copy));
 assert.equal(stats.off,4500);
 assert.equal(stats.attack,'1.50');
 assert.equal(stats.defense,'1.00');
 assert.equal(stats.lossRate,'50%');
});
