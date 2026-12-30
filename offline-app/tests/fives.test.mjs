import test from 'node:test';
import assert from 'node:assert/strict';
import {trackerFives,sharedFives,rankFives} from '../dist/best-five.js';
const a=['00','0','2','3','4'],b=['1','2','3','4','5'];
test('on-court groups combine stints, count free throws for margin, ignore voids and preserve 0/00',()=>{
 const log=[{kind:'fg',made:true,side:0,value:2}];
 for(const [five,side] of [[a,0],[b,1],[a.toReversed(),0]]){
  log.push({kind:'sub',side:0,five});
  for(let i=0;i<5;i++){
   log.push({kind:'fg',side,made:true,value:2},{kind:'fg',side:1-side,made:false,value:2},{kind:'dreb',side});
  }
 }
 log.push({kind:'ft',side:0,made:true,value:1},{kind:'fg',side:1,made:true,value:3,void:true});
 const rows=sharedFives(log.reverse());
 assert.equal(rows.length,2);
 for(const key of ['offense','defense','margin','rebounds'])assert.equal(rankFives(rows,key)[0].r.id,rows[0].id);
 assert.deepEqual(rows[0].points,[21,0]);
 assert.equal(rankFives(rows,'offense')[0].score,2);
 assert.equal(rankFives(rows,'rebounds')[0].score,1);
});
test('short runs do not displace qualified groups and unknown rebounds are omitted',()=>{
 const trips=Array.from({length:5},()=>({teamSide:'offense',lineup:a,points:1,offensiveRebounds:1,playEvents:[{rebound:'defensive'}]}));
 trips.push({teamSide:'offense',lineup:b,points:3},{lineup:a,voided:true,points:10},{lineup:b.slice(1),points:3});
 const rows=trackerFives(trips);
 assert.equal(rankFives(rows,'offense')[0].score,1);
 assert.deepEqual(rankFives(rows,'defense'),[]);
 assert.equal(rankFives(rows,'rebounds')[0].score,.5);
});

test('a free throw alone is visible in the margin but not ranked as a full shift',()=>{
 const rows=sharedFives([{kind:'ft',side:0,made:true,value:1},{kind:'sub',side:0,five:['0','1','2','3','4']}]);
 const [entry]=rankFives(rows,'margin');
 assert.equal(entry.score,1);
 assert.equal(entry.n,0);
 assert.deepEqual(rankFives(rows,'offense'),[]);
});
