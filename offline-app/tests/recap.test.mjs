import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../dist/model.js';
import {gameStory,recap,singleData} from '../dist/recap.js';

test('runs split at periods, void gaps and scoring changes, capped at three',()=>{
 const story=gameStory([3,3,2,2,2,3,3,3,3,2].map((points,i)=>({
  side:i<4||i>7?0:1,points,period:i<2?1:2,gap:i===6
 })));
 assert.deepEqual(story.swings.map(x=>x.points),[6,6,5]);
 assert.deepEqual(story.total,[15,11]);
 assert.equal(story.ties,0);
});
test('a tie is not itself a lead change',()=>{
 const s=gameStory([0,1,1,0,0].map(side=>({side,period:1,points:2})));
 assert.equal(s.changes,2);assert.equal(s.ties,2);
 assert.deepEqual(s.peak,[2,2]);
});
test('tracked final includes technical once and warns on manual adjustments',()=>{
 const g=M.createGame({team:'Blue',opponent:'Red',gameDate:'2026-10-12'});
 M.quickOutcome(g,'made3',g.draft.id);
 M.recordTechnicalFreeThrow(g,'our',true);
 M.finishGame(g,6,0);
 const copy=structuredClone(g);
 const data=singleData(g,M.activeLog(g));
 assert.deepEqual(gameStory(data.events).total,[4,0]);
 assert.deepEqual(data.edges.map(x=>x.us),[0,3,1]);
 assert.match(JSON.stringify(recap(data)),/Recorded scoring totals 4–0/);
 assert.deepEqual(g,copy);
});
test('unqualified units never outrank supported results or appear in player brief',()=>{
 const g=M.createGame({team:'Blue',opponent:'Red',gameDate:'2026-10-12'});
 M.finishGame(g,1,0);
 const data=singleData(g,[]);
 data.units=[{qualified:false,scored:30,allowed:0,name:'Small'},{qualified:true,scored:10,allowed:3,name:'Strong'},{qualified:true,scored:3,allowed:5,name:'Weak'}];
 assert.match(JSON.stringify(recap(data)),/Top ± · Strong/);
 assert.doesNotMatch(JSON.stringify(recap(data)),/Small/);
 assert.doesNotMatch(JSON.stringify(recap(data,'team')),/Weak|Strong/);
});
test('scoring from behind does not make a lead for the trailing team',()=>{
 const story=gameStory([0,0,0,1].map(side=>({side,points:3,period:1})));
 assert.deepEqual(story.peak,[9,0]);
});

import {quickReport} from '../dist/recap.js';
test('quick staff report includes scoreless periods, correction warnings and no individual player lines',()=>{
 const data={day:'2027-03-01',names:['Comets','Falcons'],periodCount:4,final:[4,3],
  events:[{period:1,side:0,points:2},{period:1,side:0,points:2},{period:4,side:1,points:3}],
  edges:[{label:'Twos',us:4,them:0},{label:'Threes',us:0,them:3}],units:[],notes:[],grades:[],tactics:[],opponent:[],timeouts:[],players:[{name:'Private player',line:'Private details'}]};
 const report=quickReport(data);
 assert.equal(report.headline,'Win by 1 point');
 assert.deepEqual(report.sections.find(s=>s.title.includes('each period')).rows[1],['Period 2','Comets 0 · Falcons 0']);
 assert.doesNotMatch(JSON.stringify(report),/Private/);
 assert.match(JSON.stringify(report),/4 straight points/);
 const edited=quickReport({...data,final:[4,6]});
 assert.match(edited.summary,/do not add up/);
 assert.equal(edited.sections[0].title,'Check these details');
});
