import {test} from 'node:test';
import assert from 'node:assert/strict';
import {rehearsal,blank,previous,series,validate,outcome,rematch} from './scout-data.js';

const game={id:'x',team:'JV',day:'2027-01-03',opponent:'East High',us:0,them:2};
test('prior meetings isolate team and opponent and exclude ambiguous same-day results',()=>{
 const row={...game,id:'a',day:'2027-01-01',opponent:' EAST  High '};
 const win={...row,id:'b',day:'2027-01-02',us:6};
 const rows=previous([game,row,{...row,id:'x'},{...row,us:null},{...row,team:'V'},win,
  {...row,opponent:'East'},{...row,day:game.day},{...row,day:'2028-01-01'}],game);
 assert.deepEqual(rows,[win,row]);
 assert.deepEqual(series(rows),{record:'1–1–0',us:'3.0',them:'2.0'});
 assert.equal(series([]).them,'—');
 assert.equal(series([{us:1,them:1}]).record,'0–0–1');
});
const goal={metric:'Coach tracked',label:'Stops',direction:'At least',target:4,actual:0};
test('score corrections update objective grades and zero is a real value',()=>{
 assert.equal(outcome({...game,us:null},goal),'Pending');
 assert.equal(outcome(game,goal),'0 · Missed');
 assert.equal(outcome(game,{...goal,actual:null}),'Needs review');
 assert.equal(outcome(game,{...goal,metric:'Margin',target:-2}),'-2 · Met');
 assert.equal(outcome(game,{...goal,metric:'Points allowed',direction:'At most'}),'2 · Met');
 assert.equal(outcome({...game,us:5},{...goal,metric:'Points scored'}),'5 · Met');
});
test('rematch resets roster, owners, readings and private notes',()=>{
 const source=validate({...blank(),focus:'Box out',review:'Film',notes:'Staff',goals:[goal],
  matchups:[{player:'2',defender:'1',coverage:'Switch'}],tasks:[{task:'Film',lead:'a',done:true}]});
 const copy=validate(rematch(source));
 assert.deepEqual(copy.tasks,[{task:'Film',lead:'',done:false}]);
 assert.equal(copy.goals[0].actual,null);
 assert.equal(source.goals[0].actual,0);
 assert.deepEqual([copy.matchups,copy.review,copy.notes],[[],'','']);
});
test('reject malformed rows and excessive inputs',()=>{
 for(const patch of [{focus:' '},{tasks:Array(13).fill({})},{goals:[{...goal,target:1.5}]},
  {matchups:[{player:'',defender:'a',coverage:'b'}]},{notes:'x'.repeat(801)}])
  assert.throws(()=>validate({...blank(),focus:'Press',...patch}));
});

test('practice draft includes on-court strategy only',()=>{
 const draft=rehearsal(game,{...blank(),focus:'Press',defense:'Switch',
  tasks:[{task:'private'}],matchups:[{player:'private'}],notes:'private',review:'private'});
 assert.deepEqual(draft.blocks.map(b=>b.cue).slice(1),['Switch','Press']);
 assert.ok(!JSON.stringify(draft).includes('private'));
});

import {meeting,intelligence,draftPlan,starter,readiness} from './scout-intel.js';

function board(j='00'){
 const events=[];
 function add(kind,fields){
  events.push({time:events.length,id:String(events.length),period:1,player:j,side:1,kind,...fields});
 }
 for(let i=0;i<8;i++){
  add('fg',{value:3,made:i<4});
  add('spot',{shot:String(events.length-1),x:20,y:40});
 }
 add('fg',{value:2,made:true,player:'0'});
 add('fg',{value:2,made:true,player:''});
 add('fg',{value:2,made:true,void:true});
 add('matchup',{player:'4',rival:j,points:2});
 return {revision:20,events};
}
const sharedMatch={...game,us:0,them:16,revision:20,crew:{}};
test('scouting keeps shots and jersey identities per meeting and excludes voided plays and stale boards',()=>{
 const row=meeting(sharedMatch,null,board());
 assert.equal(row.them.pts,16);
 assert.equal(row.them.mapped.length,8);
 assert.deepEqual(row.players.map(p=>p.player),['#00','#0']);
 assert.equal(row.players[0].role,'Perimeter volume');
 assert.equal(row.missing,2);
 assert.equal(row.actions[0][0],'Matchup · #4 vs #00');
 const report=intelligence([row,meeting(sharedMatch,null,board('12')),meeting({...sharedMatch,revision:21},null,board())]);
 assert.equal(report.rows.length,3);
 assert.equal(report.usable.length,2);
 assert.equal(report.them.three.total,16);
 assert.equal(report.signals[0].title,'Find shooters early');
 assert.equal(report.usable[1].players[0].pts,12);
 assert.equal(report.signals.at(-1).goal.target,15);
});
test('single tracker handles unassigned technical, roster lookup, gaps, and corrections',()=>{
 const solo={possessions:[{teamSide:'defense',points:2,playEvents:[{type:'made2',jersey:'00'}]}],
  technicalFreeThrows:[{side:'opponent',made:true}],opponentRoster:[{jersey:'00',name:'Taylor'}]};
 const m={...game,them:3};
 const row=meeting(m,solo);
 assert.equal(row.missing,1);
 assert.equal(row.players[0].player,'#00 Taylor');
 assert.equal(meeting(game,solo).reason,'Recorded shots differ from final');
 assert.equal(meeting(m,{...solo,trackingGaps:[{resolved:false}]}).reason,'Tracking gap');
 assert.equal(intelligence([meeting(game,null)]).them.fg.total,0);
});
test('selected cues draft without saving or carrying private historical details',()=>{
 const base={...blank(),focus:'Existing',notes:'Keep private',tasks:[{task:'Watch film',lead:'a',done:false}]};
 const row=meeting(sharedMatch,null,board());
 const cues=intelligence([row]).signals;
 const plan=validate(draftPlan(base,cues,row.players));
 assert.match(plan.focus,/Existing/);
 assert.equal(plan.matchups[0].defender,'');
 assert.equal(plan.goals[0].metric,'Execution %');
 assert.equal(base.goals.length,0);
 assert.deepEqual(draftPlan(plan,cues,row.players),plan);
 assert.equal(plan.notes,base.notes);
 assert.throws(()=>draftPlan({...base,focus:'a'.repeat(800)},starter()));
 assert.equal(validate(draftPlan(undefined,starter())).goals.length,8);
});
test('pregame status distinguishes published measures, missing assignments and changed thresholds',()=>{
 const goals=[starter()[0].goal,{...goal,metric:'Points allowed'}];
 const crew={goals,fg:'a'};
 assert.equal(readiness(crew,goals[0]),'Choose an operator');
 assert.equal(readiness({...crew,goal0:'b'},goals[0]),'Operator assigned');
 assert.equal(readiness(crew,goals[1]),'Missing stats');
 assert.equal(readiness({...crew,ft:'a'},goals[1]),'Automatic');
 assert.equal(readiness(crew,{...goals[1],target:10}),'Not published');
});
test('tactical comparisons require multiple meetings and keep opponent matchups separate',()=>{
 const b=board();
 for(let i=0;i<4;i++)b.events.push({kind:'call',side:0,label:'Horns',points:2,id:'call'+i,time:100+i});
 const row=meeting(sharedMatch,null,b);
 assert.equal(intelligence([row]).tactics[0].cue,'Small sample');
 const report=intelligence([row,meeting({...sharedMatch,id:'next'},null,b)]);
 assert.equal(report.tactics.length,1);
 assert.equal(report.tactics[0].cue,'Consider running again');
 assert.equal(report.tactics[0].rate,2);
 assert.equal(report.usable[0].pairs[0].rival,'00');
});
test('operator status uses the published index even when scouting reorders goals',()=>{
 const goals=starter().slice(0,2).map(s=>s.goal);
 const crew={goals,goal0:'coach',goal1:'m',managers:{m:'Avery'}};
 assert.equal(readiness(crew,goals[1],()=> 'Owner'),'Operator assigned · Avery');
 assert.equal(readiness(crew,goals[0],()=> 'Owner'),'Operator assigned · Owner');
});

import {patterns,gamePlans,completeStrategy} from './scout-patterns.js';
import {trackerShots} from './shot-data.js';
function sample(n,three,period=1){
 const playEvents=Array.from({length:n},(_,i)=>({type:i<three?'made3':'miss2',spot:{x:10,y:20}}));
 return {attempts:trackerShots([{teamSide:'defense',period,playEvents}])};
}
test('the actual latest game drives change detection, including a missing latest log',()=>{
 const prior=[sample(20,4),sample(20,6)];
 const report=patterns([sample(20,7),...prior]);
 assert.equal(report.prior.share,.25);
 assert.equal(report.shifts[0].delta,10);
 assert.equal(report.shifts[1].delta,15);
 assert.deepEqual(patterns([{reason:'Score only'},...prior]).shifts,[]);
 assert.deepEqual(patterns([sample(14,13),...prior]).shifts,[]);
 assert.deepEqual(patterns([sample(30,30),sample(12,0)]).shifts,[]);
});
test('shot tendencies pool attempts and keep period coverage, team and mapping separate',()=>{
 const first=sample(10,5,2),second=sample(20,5,3);
 first.attempts.push({...first.attempts[0],side:0});
 const result=patterns([first,second,{reason:'Tracking gap'}]);
 assert.equal(result.all.tries,30);
 assert.equal(result.all.efg,.5);
 assert.deepEqual(result.periods.map(p=>[p.period,p.games,p.tries]),[[2,1,10],[3,1,20]]);
 assert.equal(result.recurring.find(a=>a.label==='Left corner 3').games,2);
 assert.equal(patterns([first]).recurring.length,0);
 assert.equal(patterns([]).all.efg,null);
});
test('shared period stats exclude voids, free throws and unverified scores',()=>{
 const before=meeting(sharedMatch,null,board());
 const stale=meeting({...sharedMatch,them:20},null,board());
 const report=intelligence([before,stale]);
 assert.equal(report.patterns.all.tries,10);
 assert.equal(report.patterns.all.mapped.length,8);
 assert.equal(report.patterns.periods[0].games,1);
 assert.equal(report.patterns.all.points,16);
});
test('strategy templates fill only blanks without changing matchups, objectives or private fields',()=>{
 const base={...blank(),notes:'private',focus:'Call the switch',offense:'   ',goals:[starter()[0].goal]};
 for(const plan of gamePlans){
  const copy=validate(completeStrategy(base,plan));
  assert.equal(copy.offense,plan.offense);
  assert.equal(copy.focus,base.focus);
  assert.equal(copy.notes,base.notes);
  assert.deepEqual(copy.goals,base.goals);
  assert.deepEqual(completeStrategy(copy,gamePlans[0]),copy);
 }
 assert.equal(base.offense,'   ');
});

import {prepOptions,timedPrep,matchupRead} from './matchup-prep.js';
test('all 20 matchups can be drafted without raising objective and staff limits',()=>{
 const players=Array.from({length:20},(_,i)=>({player:'#'+i,coverage:'Switch'}));
 const plan=draftPlan({...blank(),focus:'Sprint back'},[],players);
 assert.equal(validate(plan).matchups.length,20);
 assert.throws(()=>draftPlan(plan,[],[{player:'#20',coverage:'Switch'}]),/20 matchups/);
 assert.throws(()=>validate({...plan,matchups:players.concat(players)}));
 assert.throws(()=>validate({...plan,goals:Array(13).fill(goal)}));
});
test('timed rehearsal uses only approved strategy and selected drills at every duration',()=>{
 const data={...blank(),focus:'Talk early',defense:'Switch',goals:['Find shooters early','Cover the corners','Finish the stop','private'].map(label=>({label})),
  notes:'private',tasks:[{task:'private'}],matchups:[{defender:'private'}],review:'private'};
 const options=prepOptions(data);
 assert.equal(options.length,2);
 for(const n of [30,45,60,75,90,120]){
  const draft=timedPrep(game,data,n,[options[1].title,'private']);
  assert.equal(draft.blocks.reduce((s,b)=>s+b.minutes,0),n);
  assert.equal(draft.blocks[1].title,'Box out and outlet');
  assert.equal(draft.blocks.at(-1).cue,'Talk early');
  assert.ok(!JSON.stringify(draft).includes('private'));
 }
 assert.equal(data.goals.length,4);
});
test('scoring matchup excludes stale boards and requires consistent evidence for a film cue',()=>{
 const rows=['00','5','11'].map(j=>meeting(sharedMatch,null,board(j)));
 rows.push(meeting({...sharedMatch,revision:9},null,board()));
 const read=matchupRead(intelligence(rows));
 assert.equal(read.risk.key,'three');assert.equal(read.perimeter,3);
 assert.equal(read.lanes.reduce((s,l)=>s+l.gap,0),-16);
 assert.equal(matchupRead(intelligence(rows.slice(1))).risk,undefined);
 assert.equal(matchupRead(intelligence(rows.slice(3))).lanes[0].gap,null);
});
