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

import {signals,measures} from './signals.js';
const five=['0','00','2','3','4'];
function possession(sequence,teamSide,points){
 return {sequence,teamSide,points,lineup:five,trackedTags:['paintTouch'],turnover:points===0,
  offensiveRebounds:1,playEvents:points?[{type:'made2',jersey:'00',label:'private'}]:[]};
}
const feed=game=>({metrics:measures({period:1,focus:[{type:'paintTouch'}],lineup:five,...game}),
 teams:[{fouls:[['5',2]]},{fouls:[]}]});
test('early foul, opposing scorer, run, rebounding, paint, turnover and lineup signals',()=>{
 const possessions=Array.from({length:12},(_,i)=>possession(i+1,i%2?'defense':'offense',i%2?2:0));
 const data=feed({possessions});
 const keys=signals(data).map(a=>a.key);
 for(const key of ['foul05-2','solo100','hot100','run1','dry','leak','losses','boards','paint','lineup-1'])assert.ok(keys.includes(key),key);
 assert.ok(!JSON.stringify(data).includes('private'));
 assert.ok(!signals(data,{hot:0,early:3,run:14}).some(a=>/^(run|hot|foul)/.test(a.key)));
 const gap=feed({possessions,trackingGaps:[{boundarySequence:10}]});
 assert.equal(signals(gap).length,1);
 const off=feed({possessions,tracking:{reboundMode:'off'},focus:[],lineup:[]});
 assert.ok(!signals(off).some(a=>/^(boards|paint|lineup)/.test(a.key)));
});
test('a scoring change breaks a run and a new five starts a new stretch',()=>{
 const possessions=Array.from({length:10},(_,i)=>possession(i+1,i%2?'defense':'offense',i%2?0:2));
 possessions[9]=possession(10,'defense',2);
 const data=feed({possessions,lineup:['1','2','3','4','5']});
 assert.equal(data.metrics.lineup,0);
 assert.equal(data.metrics.run,2);
 assert.ok(signals(data).some(a=>a.key==='swing1'));
});

import {postgame,isTurnover} from './report.js';
import {createGame,finishPossession,advancePeriod,recordTechnicalFreeThrow,finishGame} from '../offline-app/dist/model.js';

function finalCopy(){
 const g=createGame({...match,gameDate:match.day,gameFormat:'Halves'});
 finishPossession(g,2);
 advancePeriod(g);
 recordTechnicalFreeThrow(g,'our',true);
 finishGame(g,3,0);
 return {...g,transferLocked:true,revision:7};
}
const backup=g=>({source:g.id,sport:'basketball',revision:g.revision,payload:JSON.stringify(g)});
test('postgame counts a technical once and preserves the original after a score edit',()=>{
 const saved=backup(finalCopy()),original=structuredClone(saved);
 const data=postgame(saved,{...match,us:4,them:0});
 assert.equal(data.changed,true);
 assert.equal(data.reconciled,true);
 assert.deepEqual(data.periods.map(p=>[p.label,p.our]),[['H1',2],['H2',1]]);
 assert.equal(data.stats.teams[0].score,3);
 assert.equal(data.log.length,1);
 assert.deepEqual(saved,original);
});
test('postgame rejects unlocked, live, foreign, unsupported or damaged copies',()=>{
 const g=finalCopy();
 for(const change of [{transferLocked:false},{status:'live'},{team:'JV'},{practice:true},{revision:0}]){
  assert.throws(()=>postgame(backup({...g,...change}),match));
 }
 for(const change of [{revision:8},{source:'another'},{sport:'soccer'},{payload:'broken'}]){
  assert.throws(()=>postgame({...backup(g),...change},match));
 }
});

test('both committed and forced turnovers appear on the correct side',()=>{
 const g=createGame({...match,gameDate:match.day});
 finishPossession(g,0,true);
 finishPossession(g,0,true);
 finishPossession(g,2);
 finishGame(g,2,0);
 const data=postgame(backup({...g,transferLocked:true,revision:5}),{...match,us:2,them:0});
 assert.equal(data.changed,false);
 assert.deepEqual(data.stats.teams.map(t=>t.to),[1,1]);
 assert.deepEqual(data.log.filter(isTurnover).map(p=>p.teamSide),['offense','defense']);
});

import {checkFile} from './recovery.js';
test('download review compares the posted score and rejects unrelated or damaged files',()=>{
 const text=backup(finalCopy()).payload;
 assert.match(checkFile(text,{...match,us:3,them:0}),/Matches posted/);
 assert.match(checkFile(text,{...match,us:0,them:0}),/Different from posted/);
 assert.throws(()=>checkFile(text,{...match,day:'2026-11-15'}));
 assert.throws(()=>checkFile(text,{...match,team:'Other'}));
 assert.throws(()=>checkFile(text.slice(0,-2),match));
 assert.throws(()=>checkFile('{}',match));
});
