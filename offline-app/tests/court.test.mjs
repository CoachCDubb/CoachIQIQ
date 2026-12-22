import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../dist/model.js';
import {shotCharts,shotPoint,shotValue} from '../dist/court.js';

const game=()=>M.createGame({team:'Home',opponent:'Away',gameDate:'2026-10-30'});
const rim={x:250,y:52},wing={x:32,y:90};

test('court scales to the display and distinguishes corners, arc and lane',()=>{
 assert.deepEqual(shotPoint({left:10,top:30,width:250,height:210},135,56),rim);
 assert.deepEqual([rim,wing,{x:55,y:2},{x:250,y:260}].map(shotValue),[2,3,2,3]);
});

test('multiple shots survive backup, undo and reporting without duplicating possessions',()=>{
 const g=game();
 M.recordMiss(g,3,wing,true);
 M.recordMiss(g,2,rim,true);
 M.undoDraft(g);
 M.tapTag(g,{type:'offensiveRebound'});
 M.finishPossession(g,2,false,g.draft.id,rim);
 M.recordMiss(g,3,wing,false);
 const restored=M.validateImportedGame(JSON.parse(JSON.stringify(g)));
 const report=M.gameReport(restored);
 assert.equal(report.analytics.offense.possessions,1);
 assert.equal(report.analytics.offense.points,2);
 const log=report.objectiveGame.possessions;
 const html=shotCharts(log);
 assert.match(html,/Us · 1\/2/);
 assert.match(html,/Opponent · 0\/1/);
 assert.equal(shotCharts(log.map(p=>({...p,voided:true}))), '');
});

test('skips, free throws and invalid coordinates never create phantom locations',()=>{
 const g=game();
 M.finishPossession(g,2);
 M.finishPossession(g,3,false,g.draft.id,{x:-1,y:24});
 M.startFreeThrows(g);
 M.recordFreeThrow(g,true);
 M.finishFreeThrows(g,g.draft.id);
 assert.equal(shotCharts(g.possessions),'');
});
