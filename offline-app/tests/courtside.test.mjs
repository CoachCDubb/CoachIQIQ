import test from 'node:test';
import assert from 'node:assert/strict';
import {pulseWindow,quickKey} from '../dist/basketball.js';

const possessions=Array.from({length:14},(_,i)=>({
 sequence:i+1,period:i<10?1:2,teamSide:i%2?'defense':'offense',points:i%2?2:3
}));
const game={possessions,period:2};

test('last ten is a combined rolling window with its own zero baseline',()=>{
 const {teams,margins,trips}=pulseWindow(game,'recent');
 assert.equal(trips[0].sequence,5);
 assert.deepEqual(teams.map(t=>[t.n,t.points]),[[5,15],[5,10]]);
 assert.deepEqual(margins,[0,3,1,4,2,5,3,6,4,7,5]);
 assert.equal(pulseWindow(game,'period').trips.length,4);
 assert.equal(pulseWindow(game,'all').trips.length,14);
});
test('exclude pending rebounds, voided plays and everything before the latest open gap',()=>{
 const g=structuredClone(game);
 g.trackingGaps=[{boundarySequence:2},{boundarySequence:9},{boundarySequence:13,resolved:true}];
 g.possessions[10].voided=true;
 Object.assign(g.possessions[11],{points:0,forcedTurnover:true});
 Object.assign(g.possessions[12],{points:0,turnover:true});
 const {teams,trips,afterGap}=pulseWindow(g,'all',true);
 assert.equal(afterGap,true);
 assert.deepEqual(trips.map(t=>t.sequence),[10,12,13]);
 assert.deepEqual(teams.map(t=>[t.empty,t.turnovers]),[[1,1],[1,1]]);
 assert.equal(g.possessions.length,14);
 assert.deepEqual(pulseWindow({...game,period:3},'period').margins,[0]);
});
test('quick scoring accepts only single unmodified shortcuts',()=>{
 assert.deepEqual(['2','3','j','k','t'].map(key=>quickKey({key})),['made2','made3','miss2','miss3','turnover']);
 for(const guard of ['repeat','ctrlKey','metaKey','altKey','shiftKey','isComposing','defaultPrevented'])
  assert.equal(quickKey({key:'2',[guard]:true}),undefined);
 assert.equal(quickKey({key:'Enter'}),undefined);
});
