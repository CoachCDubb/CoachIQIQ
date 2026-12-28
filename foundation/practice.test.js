import {test} from 'node:test';
import assert from 'node:assert/strict';
import {week,timeline,blankPlan,templateOf,captureRoll,attendanceSummary,progress,validate,library,suggestedBlocks} from './practice-data.js';

const plan=()=>({...blankPlan('Varsity','2027','2027-01-01'),title:'Friday'});
test('gym calendar handles year, leap day and clock boundaries',()=>{
 assert.deepEqual(week('2027-01-01'),['2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01','2027-01-02','2027-01-03']);
 assert.equal(week('2028-03-01')[1],'2028-02-29');
 const rows=timeline('23:50',[{minutes:10},{minutes:5}]);
 assert.equal(rows[0].to,rows[1].from);
 assert.equal(rows[1].to,'00:05 +1');
});
test('templates and duplicates reset work without losing assignments',()=>{
 const d=plan();
 Object.assign(d,{state:'Completed',roll:[{name:'private'}],recap:'recap'});
 Object.assign(d.blocks[0],{lead:'coach',done:true});
 const t=templateOf(d);
 validate('template',t);
 assert.ok(!('roll' in t||'day' in t||'recap' in t));
 for(const source of [d,t]){
  const copy=blankPlan('JV','2028','2028-02-29',source);
  validate('plan',copy);
  assert.deepEqual([copy.team,copy.state,copy.roll,copy.recap,copy.blocks[0].done,copy.blocks[0].lead],['JV','Scheduled',[],'',false,'coach']);
  copy.blocks[0].title='Edit';
  assert.notEqual(d.blocks[0].title,'Edit');
 }
});
test('attendance preserves identity and jersey, excludes inactive and non-counting days',()=>{
 const player={name:'Alex',id:'a',team:'JV',jersey:'3',extra:[{team:'Varsity',jersey:'9'}],status:'Active'};
 const roll=captureRoll([player,{...player,id:'b',status:'Graduated'}],'Varsity');
 assert.equal(roll.length,1);
 assert.equal(roll[0].jersey,'9');
 const next=captureRoll([{...player,name:'New name'},{...player,id:'c'}],'Varsity',roll);
 assert.deepEqual(next.map(x=>x.playerId),['a','c']);
 assert.equal(next[0].name,'Alex');
 const sessions=['Present','Late','Limited','Absent','Excused','Unmarked'].map(mark=>({state:'Completed',roll:[{...roll[0],mark}]}));
 assert.equal(attendanceSummary([...sessions,{state:'Cancelled',roll},{state:'Scheduled',roll}])[0].rate,'75%');
 assert.equal(attendanceSummary(sessions.slice(4))[0].rate,'—');
});
test('progress handles increasing and decreasing goals, including zero',()=>{
 const g={baseline:10,target:0,log:[{value:5}]};
 assert.equal(progress(g).percent,50);
 assert.equal(progress({...g,log:[...g.log,{value:0}]}).achieved,true);
 assert.equal(progress({...g,target:12,log:[{value:13}]}).percent,150);
});
test('invalid dates, agendas, attendance and goals cannot be saved',()=>{
 const row={playerId:'a',name:'Alex',jersey:'3',mark:'Late'};
 const d=plan();
 for(const change of [{day:'2027-02-29'},{start:'24:00'},{roll:[row,row]},{blocks:[]},{blocks:d.blocks.map(b=>({...b,minutes:180}))},{state:'Unknown'}])
  assert.throws(()=>validate('plan',{...d,...change}));
 const g={...d,playerId:'a',skill:'Shooting',target:10,baseline:1,action:'Shoot',unit:'makes',log:[]};
 validate('goal',g);
 assert.throws(()=>validate('goal',{...g,target:1}));
 assert.throws(()=>validate('evaluation',{...g,rating:6,strength:'Form',priority:'Feet'}));
});
test('recommendations preserve the game cue without mutating the library',()=>{
 for(const drill of library)validate('drill',drill);
 const [b]=suggestedBlocks([{label:'Second chance',action:'Rebound.'}]);
 assert.equal(b.title,'Box out and outlet');
 assert.ok(b.cue.startsWith('Rebound.'));
 assert.ok(!library[4].cue.startsWith('Rebound.'));
});

import {buildSession,fitMinutes,followUps,focuses,repSummary} from './training.js';
test('every theme fits gym time and produces a valid independent plan',()=>{
 for(const skill of focuses)for(const minutes of [30,45,60,75,90,105,120,150,180]){
  const source=buildSession(skill,minutes);
  const draft=blankPlan('Blue','2027','2027-01-04',source);
  validate('plan',draft);
  assert.equal(draft.blocks.reduce((n,b)=>n+b.minutes,0),minutes);
  assert.equal(draft.blocks[0].title,'Dynamic warm-up');
  assert.equal(draft.blocks.at(-1).title,'Pressure free throws');
  assert.ok(draft.blocks.every(b=>b.cue));
 }
 assert.throws(()=>buildSession('unknown',60));
 assert.throws(()=>buildSession('Defense',0));
});
test('time fitting handles extreme ratios and capacity without losing a minute',()=>{
 for(const n of [3,60,181,465,480]){
  const sizes=fitMinutes([{minutes:180},{minutes:1},{minutes:0}],n);
  assert.equal(sizes.reduce((a,b)=>a+b,0),n);
  assert.ok(sizes.every(v=>Number.isInteger(v)&&v>=1&&v<=180));
 }
 assert.throws(()=>fitMinutes([],60));
 assert.throws(()=>fitMinutes([{minutes:1}],181));
});
test('team rep totals exclude unfinished sessions and reset on copy',()=>{
 const p=plan();p.state='Completed';
 p.blocks[0].reps={makes:1,attempts:3};
 validate('plan',p);
 assert.equal(templateOf(p).blocks[0].reps,undefined);
 const other=structuredClone(p);other.blocks[0].reps={makes:3,attempts:3};
 assert.deepEqual(repSummary([p,other,{...p,state:'Scheduled'}]),[{title:p.blocks[0].title,makes:4,attempts:6,rate:'67%'}]);
 p.blocks[0].reps.makes=4;
 assert.throws(()=>validate('plan',p));
});
test('follow-ups scope private readings by season and team and credit declining targets',()=>{
 const base={team:'Blue',season:'2027',playerId:'p',skill:'Passing',day:'2027-01-11',baseline:5,target:2,log:[]};
 const goal=values=>({kind:'goal',data:{...base,...values}});
 const review=day=>({kind:'evaluation',data:{...base,day}});
 const rows=followUps([goal({}),goal({team:'Red'}),goal({season:'2026'}),goal({log:[{value:1}]}),
  review('2027-01-02'),review('2027-01-03')],'Blue','2027','2027-01-04');
 assert.equal(rows.get('p').due,1);
 assert.equal(rows.get('p').met,1);
 assert.equal(rows.get('p').ratings.get('Passing')[0].day,'2027-01-03');
});

import {shooting,line,gameNumbers,weekRows,makeWeek,tracks} from './practice-intel.js';
test('spot summaries pool attempts, distinguish shot ranges and require five samples for a priority',()=>{
 const rows=[{range:'Three-point',shots:'550001'},{range:'Three-point',shots:'5'},{range:'Free throws',shots:'05'}];
 const s=shooting(rows,'Three-point');
 assert.equal(s.total,7);assert.equal(s.made,3);
 assert.equal(s.priority.label,'Left corner');
 assert.equal(line(s.zones[0]),'3/6 · 50%');
 assert.equal(line(shooting(rows,'Free throws')),'1/2 · 50%');
 assert.equal(line(shooting(rows,'Midrange')),'—');
 assert.deepEqual(gameNumbers([{fg:5,fga:11,three:2,threes:4,ft:1,fta:2}]),[{made:2,total:4},{made:3,total:7},{made:1,total:2}]);
});
test('workout validation blocks invalid spots, long or empty workouts',()=>{
 const base={team:'Blue',season:'2027',playerId:'p',skill:'Shooting',day:'2027-01-02',range:'Free throws'};
 for(const shots of ['','1','50x','5'.repeat(301)])assert.throws(()=>validate('workout',{...base,shots}));
 validate('workout',{...base,shots:'05'});
 validate('workout',{...base,range:'Midrange',shots:'0123456789'});
});
test('weekly planning handles opponents across a week boundary and preserves booked days',()=>{
 const rows=weekRows('2027-01-01',[{team:'Blue',day:'2027-01-04'},{team:'Blue',day:'2026-12-28'}],
  [{team:'Blue',day:'2026-12-30',state:'Scheduled'}],'Blue');
 assert.equal(rows[6].minutes,45);assert.equal(rows[1].minutes,45);
 assert.throws(()=>makeWeek([rows[0]],'16:00','Gym'));
 assert.throws(()=>makeWeek([rows[2]],'16:00','Gym'));
 const [draft]=makeWeek([{...rows[6],team:'Blue',season:'2027'}],'16:00','Gym');
 validate('plan',draft);
 assert.equal(draft.day,'2027-01-03');
 assert.equal(draft.blocks.reduce((s,b)=>s+b.minutes,0),45);
 for(const track of Object.values(tracks))for(const skill of track)assert.equal(buildSession(skill,45).blocks.length,4);
});

import {recentDrop} from './practice-intel.js';
test('weekly focus pools like drills and ignores low volume, stale dates and other teams',()=>{
 const day=(d,makes,attempts=10,team='Blue')=>({team,state:'Completed',day:d,blocks:[{title:'Box out and outlet',reps:{makes,attempts}}]});
 const rows=[day('2027-01-01',9),day('2027-01-02',2,4),day('2027-01-02',4,6),
  day('2027-01-03',0,2),day('2027-01-03',10,10,'Red')];
 const drop=recentDrop(rows,'Blue','2027-01-04');
 assert.equal(drop.last.made,6);
 assert.equal(weekRows('2027-01-04',[],rows,'Blue')[0].focus,'Rebounding');
 assert.equal(recentDrop(rows,'Blue','2027-02-01'),null);
 assert.equal(recentDrop(rows.slice(1),'Blue','2027-01-04'),null);
});

import {shootingTrend} from './practice-intel.js';
test('workout changes use two comparable dates and pool same-day attempts',()=>{
 const series=['5555500000','55555','55500','0'].map((shots,i)=>({range:'Free throws',shots,day:['2027-01-01','2027-01-02','2027-01-02','2027-01-03'][i]}));
 const trend=shootingTrend(series.reverse(),'Free throws');
 assert.equal(trend.change,30);
 assert.equal(trend.last.total,10);
 assert.equal(shootingTrend(series,'Midrange').change,null);
});
