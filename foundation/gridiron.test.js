import {test} from 'node:test';
import assert from 'node:assert/strict';
import {replay,series} from './gridiron.js';
const start={type:'Start',side:0,spot:25};
const run=yards=>({type:'Run',yards});
const inc={type:'Incomplete'};
const game=(...events)=>replay([start,...events]);
test('exact first down, loss, goal to go and failed fourth down',()=>{
 const s=game(run(10),run(-3));
 assert.equal(series(s),'2nd & 13');
 const goal=game(run(70),run(-6));
 assert.equal(series(goal),'2nd & goal');
 const change=game(run(5),inc,inc,run(4));
 assert.deepEqual([change.side,change.ball,change.down,change.drives[0].result],[1,66,1,'Downs']);
 assert.equal(game(inc,inc,inc,run(10)).side,0);
 assert.throws(()=>game(run(76)));
});
test('four quarters, both offenses, third down, punt, halftime, takeaway, overtime and undo',()=>{
 const log=[{...start,kick:true},{type:'Kickoff',spot:25},run(4),inc,{type:'Complete',yards:8},
 {type:'Period'},run(63),{type:'PAT good'},{type:'Kickoff',spot:20},{type:'Sack',yards:-6},
 {type:'Punt',spot:42},{type:'Interception',td:true},{type:'PAT missed'},
 {type:'Period',reset:true,side:1},{type:'Kickoff',spot:27},run(20),{type:'Field goal'},
 {type:'Kickoff',spot:40},{type:'Fumble lost',spot:61},{type:'Period'},run(-61),
 {type:'Kickoff',spot:31},{type:'Period',reset:true,side:0},{type:'OT possession',spot:75},
 run(25),{type:'Two good'}];
 const s=replay(log);
 assert.deepEqual(s.scores,[17,9]);
 assert.deepEqual(s.quarters,[[0,0],[7,6],[0,3],[2,0],[8,0]]);
 assert.equal(s.stats[0].converted,1);assert.equal(s.stats[0].lost,2);
 assert.equal(s.stats[1].sacks,1);assert.equal(s.phase,'OT possession');
 assert.equal(replay(log.slice(0,-1)).phase,'Try');
 assert.equal(replay(log.slice(0,-2)).ball,75);
});
test('official spots, replay down, safety, missed kick and correction',()=>{
 const penalty={type:'Penalty',spot:20,rule:'Replay down'};
 assert.equal(series(game(run(3),penalty)),'2nd & 15');
 assert.equal(game(inc,inc,inc,{...penalty,rule:'Loss of down'}).side,1);
 assert.equal(game({type:'Missed FG',spot:30}).ball,30);
 assert.deepEqual(game(run(-25)).scores,[0,2]);
 assert.deepEqual(game({type:'Correction',scores:[7,3],side:1,spot:85,down:2,distance:4}).scores,[7,3]);
 assert.throws(()=>game(run(75),inc));
 assert.throws(()=>game({...penalty,spot:100}));
});
test('large game with 200 scrimmage plays replays deterministically',()=>{
 const entries=Array(200).fill(inc);
 const s=game(...entries);
 assert.equal(s.drives.length,51);
 assert.equal(s.ball,25);
 assert.deepEqual(s.stats.map(a=>a.attempts),[100,100]);
 assert.deepEqual(game(...entries),s);
});
