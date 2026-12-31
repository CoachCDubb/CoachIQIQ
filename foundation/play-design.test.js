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
