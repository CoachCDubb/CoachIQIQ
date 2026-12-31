import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh,decode,lineup,formations,fronts,concepts,schemes,offense,coverage,mirror,move,lineCalls,protection,tools,kinds,preset} from './play-design.js';
import {field} from './play-field.js';

const load=p=>decode(JSON.stringify(p));
test('every play starter has eleven players per side and bounded geometry',()=>{
 const p=fresh();p.name='Install';
 for(const formation of Object.keys(formations)){
  p.formation=formation;p.units[0]=lineup(0,formation);
  assert.equal(p.units[0].filter(player=>player.y===442).length,7);
  for(const call of lineCalls){
   protection(p,call);load(p);
   assert.ok(p.units[0].slice(0,5).every(v=>v.kind==='Block'));
  }
  for(const concept of concepts){offense(p,concept);load(p);}
 }
 for(const front of Object.keys(fronts)){
  p.front=front;p.units[1]=lineup(1,front);
  for(const scheme of schemes){
   coverage(p,scheme);load(p);
   assert.ok(p.units[1].every(v=>scheme==='Blank'?!v.path.length:v.path.length));
   if(scheme==='Cover 1'||scheme==='Cover 0')assert.equal(p.units[1].filter(v=>v.kind==='Man').length,5);
   if(scheme==='Cover 3')assert.equal(p.units[1].filter(v=>v.job==='Deep third').length,3);
  }
 }
});
test('every individual tool can be moved, saved and flipped twice',()=>{
 const p=fresh();p.name='Test';
 for(const side of [0,1])for(const tool of kinds(side))for(const name of tools[tool]){
  const unit=p.units[side];preset(unit[0],tool,name);
  const before=load(p);mirror(unit);mirror(unit);assert.deepEqual(before,p);
  move(unit[0],-100,900);load(p);move(unit[0],500,300);
 }
});
test('bad diagrams fail closed and position labels stay plain text',()=>{
 const p=fresh();p.name='Test';const x=p.units[0][0];x.label='<a>';
 assert.match(field(load(p),0,0,'Both',true),/&lt;a&gt;/);
 x.path=[[900,1]];assert.throws(()=>load(p));
 x.path=[['22" onload="bad',40]];assert.throws(()=>load(p));
 x.path=Array(33).fill([50,50]);assert.throws(()=>load(p));
 x.path=[[40,30]];x.kind='Zone';assert.throws(()=>load(p));
 p.units[0].pop();assert.throws(()=>load(p));
});

import {timeline,installs} from './play-timing.js';
import {paper,orderPlays} from './play-paper.js';
test('motion reaches snap exactly, pauses release and traces turns at constant speed',()=>{
 const p=fresh();p.name='Timing';
 const runner=p.units[0][5],{x,y}=runner;
 runner.motion=[[x+200,y],[x+100,y+50]];
 runner.delay='Wait 1 s';runner.path=[[x,y-152],[x+152,y-152]];
 const snapshot=JSON.stringify(p),clock=timeline(load(p));
 assert.deepEqual(clock.at(0)[5],runner.motion[0]);
 assert.deepEqual(clock.at(clock.snap)[5],[x,y]);
 assert.deepEqual(clock.at(clock.snap+.9)[5],[x,y]);
 assert.deepEqual(clock.at(clock.snap+2)[5],[x,y-152]);
 assert.deepEqual(clock.at(clock.end)[5],runner.path[1]);
 assert.equal(JSON.stringify(p),snapshot);
 mirror(p.units[0]);assert.deepEqual(timeline(p).at(0)[5],[800-x,y]);
 mirror(p.units[0]);assert.deepEqual(load(p),JSON.parse(snapshot));
});
test('27B plays run immediately, including empty jobs and repeated points',()=>{
 const p=fresh();p.name='Legacy';p.units[0][0].path=[[396,442]];
 const clock=timeline(load(p));assert.equal(clock.snap,0);
 for(const t of [0,1,clock.end])assert.ok(clock.at(t).flat().every(Number.isFinite));
 assert.deepEqual(clock.at(clock.end)[0],[396,442]);
});
test('new playback and library fields are bounded and print text is escaped',()=>{
 const p=fresh();p.name='<script>';p.install='Week one, Base, Base';
 assert.deepEqual(installs(p),['Week one','Base']);
 for(const invalid of [{cue:7},{install:'a'.repeat(91)},{unit:'Bad'}])assert.throws(()=>load({...p,...invalid}));
 for(const bad of [{delay:'-1'},{motion:[[20,54]]},{motion:[[41,'oops']]},{motion:Array(9).fill([300,320])}]){
  const copy=load(p);Object.assign(copy.units[0][0],bad);assert.throws(()=>load(copy));
 }
 p.units[0][0].note='<img>';p.cue='<b>';
 for(const format of ['Call sheet','Install diagrams','Position card']){
  const html=paper([load(p)],format,true,'0|LT');
  assert.doesNotMatch(html,/<script>|<img>/);assert.match(html,/&lt;script&gt;/);
 }
 const rows=[{name:'Run',code:'10'},{name:'Pass',code:'2'}];
 assert.equal(orderPlays(rows,'Call number')[0].code,'2');assert.equal(rows[0].code,'10');
});

test('assigned player cards include only linked jobs and position cards split corners',()=>{
 const p=fresh();p.name='Coverage';
 p.units[1][7].athlete='playerA';p.units[1][7].note='Force outside';
 p.units[1][10].athlete='playerB';p.units[1][10].note='Backside help';
 for(const html of [paper([load(p)],'Player card',false,'playerA'),paper([p],'Position card',false,'1|C L')]){
  assert.match(html,/Force outside/);assert.doesNotMatch(html,/Backside help/);
 }
 assert.doesNotMatch(paper([p],'Call sheet',true),/playerA|Force outside/);
 p.units[1][10].athlete={};assert.throws(()=>load(p));
});

import {formationTemplate,readBookItem,applyFormation} from './play-design.js';
import {snapshot} from './grid-analysis.js';
test('a formation holds all eleven spots without copying assignments, motion or roster identities',()=>{
 const p=fresh();p.name='Test play';
 Object.assign(p.units[0][7],{label:'Wing',x:650,y:490,athlete:'a1',note:'Private',motion:[[200,550]]});
 const t=readBookItem(JSON.stringify(formationTemplate('  Split   Wing  ',p.units[0])));
 assert.equal(t.name,'Split Wing');
 assert.deepEqual(t.positions[7],{label:'Wing',x:650,y:490});
 assert.throws(()=>load(t));
 const defense=structuredClone(p.units[1]);
 applyFormation(p,t);
 assert.deepEqual(p.units[1],defense);
 assert.equal(p.concept,'Blank');
 assert.ok(p.units[0].every(v=>!v.job&&!v.path.length&&!v.motion&&!v.athlete&&!v.note));
 t.positions[7].x=120;
 assert.equal(load(p).units[0][7].x,650);
 assert.equal(snapshot('play',1,load(p)).set,'Split Wing');
 offense(p,'Smash');assert.equal(load(p).formation,'Split Wing');
});
test('formations require a distinct name, valid coordinates and all eleven labels',()=>{
 const unit=fresh().units[0];
 for(const n of [' ','TRIPS RIGHT','x'.repeat(41)])assert.throws(()=>formationTemplate(n,unit));
 assert.throws(()=>formationTemplate('Wing',unit.slice(1)));
 for(const bad of [{label:'    '},{x:980},{y:'100'},{label:'WRONG'}])
  assert.throws(()=>formationTemplate('Wing',[{...unit[0],...bad},...unit.slice(1)]));
});
