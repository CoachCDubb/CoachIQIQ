import test from 'node:test';
import assert from 'node:assert/strict';
import {validateFinal,resultChange} from './result.js';

const match={team:'Varsity',opponent:'East',day:'2026-11-14'};
const game={...match,gameDate:match.day,status:'completed',transferLocked:true,finalScore:{our:67,opponent:63}};
test('final stays tied to scheduled matchup and only sends score',()=>{
 const score=validateFinal({...game,players:['private']},match);
 assert.deepEqual(score,{us:67,them:63});
 for(const change of [{team:'JV'},{opponent:'West'},{gameDate:'2025-11-14'},{practice:true},{transferLocked:false},{status:'live'},{finalScore:{our:-2,opponent:0}}]){
  assert.throws(()=>validateFinal({...game,...change},match));
 }
});
test('retries are idempotent and different finals stay protected',()=>{
 const score={us:67,them:63};
 const row={...match,us:null,them:null};
 assert.deepEqual(resultChange(row,match,score),score);
 assert.equal(resultChange({...row,...score},match,score),null);
 assert.throws(()=>resultChange({...row,us:68,them:63},match,score));
 assert.throws(()=>resultChange({...row,team:'JV'},match,score));
 assert.throws(()=>resultChange(undefined,match,score));
});
