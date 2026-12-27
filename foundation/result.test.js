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

import {snapshot} from './live.js';
test('live view separates teams, preserves 0 and 00, and omits private records',()=>{
 const side={points:6,possessions:3,turnovers:0,offensiveRebounds:1,paintTouches:2};
 const log=['0','00','0'].map(jersey=>({teamSide:'offense',points:2,playEvents:[
  {type:'made2',jersey,spot:{x:100,y:220},label:'private'},
  {type:'foulRetained',jersey:'12',playerSide:'opponent'}
 ]}));
 const info=snapshot({ourRoster:[{jersey:'4',name:'private'}],technicalFreeThrows:[{side:'opponent',jersey:'12',made:true}]},
  'Quarter 1',{our:6,opponent:1},{offense:side,defense:side,intelligence:{kills:{currentStops:3,total:1}}},log);
 assert.equal(info.teams[0].shots.length,3);
 assert.deepEqual(info.teams[0].numbers,['4','0','00']);
 assert.deepEqual(info.teams[1].fouls,[['12',3]]);
 assert.equal(info.teams[1].shots[0].type,'ftMade');
 assert.equal(info.teams[0].shots[1].spot.x,100);
 assert.equal(info.run,6);
 assert.equal(info.stops,3);
 assert.ok(!JSON.stringify(info).includes('private'));
});
