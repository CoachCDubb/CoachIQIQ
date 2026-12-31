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

import {fromField,destination,spotPreview} from './grid-spot.js';
import {boxScore} from './grid-players.js';
const totals=log=>boxScore(log,replay(log));
test('tap and typed spots agree in either direction including goal lines',()=>{
 for(let i=0;i<=100;i++){
  assert.equal(fromField(i/100,0),i);
  assert.equal(fromField(i/100,1),100-i);
  assert.equal(destination(i>50?'opp':'own',String(Math.min(i,100-i))),i);
 }
 assert.throws(()=>destination('own','51'));
 assert.throws(()=>destination('own',''));
 const s=game(run(20));
 assert.equal(spotPreview(s,destination('opp','43')),'+12 yd · 1st & 10');
 assert.match(spotPreview(game(inc,inc,inc),27),/Turnover on downs/);
 assert.match(spotPreview(s,95),/goal/);
 assert.match(spotPreview(s,0),/Safety/);
});
test('passing, targets, touchdowns, sacks and credit corrections leave team totals intact',()=>{
 const log=[start,{type:'Incomplete',credit:{qb:'12',target:'9',breakup:'2'}},
  {type:'Sack',yards:-5,credit:{qb:'12',sack:'2',split:'4'}},
  {type:'Complete',yards:80,credit:{qb:'12',target:'9'}}];
 const {teams:[us,them],missing}=totals(log);
 assert.equal(missing.length,0);
 const [qb,wr]=us;
 assert.deepEqual([qb.passing,qb.att,qb.cmp,qb.passTD,qb.taken],[80,2,1,1,1]);
 assert.deepEqual([wr.targets,wr.rec,wr.recTD,wr.perCatch],[2,1,1,'80.0']);
 assert.equal(them[0].breakups,1);
 assert.deepEqual(them.map(a=>a.sacks),[0.5,0.5]);
 const before=replay(log);log[3].credit.target='0';
 assert.deepEqual(replay(log),before);assert.equal(totals(log).teams[0][2].recTD,1);
 assert.equal(totals(log.slice(0,-1)).teams[0][0].passing,0);
});
test('shared jerseys stay distinct, unattributed plays stay visible and opponents are separated',()=>{
 const a='4@11111111-1111-1111-1111-111111111111',b='4@22222222-2222-2222-2222-222222222222';
 const log=[start,{...run(-2),credit:{runner:a,tackle:'4',assist:'8'}},{...run(15),credit:{runner:b}},inc,
  {type:'Interception',credit:{qb:a,pick:'4'},spot:45},{type:'Fumble lost',spot:60,credit:{lost:'4',recovery:a,forced:b}}];
 const {teams:[us,them],missing}=totals(log);
 assert.equal(us.length,2);assert.equal(us[0].rushLong,-2);assert.equal(us[1].rush,15);
 assert.equal(us[0].int,1);assert.equal(us[0].recovered,1);assert.equal(us[1].forced,1);
 assert.equal(them[0].tfl,0.5);assert.equal(them[0].lost,1);assert.equal(them[0].picks,1);
 assert.equal(missing.length,1);
 assert.throws(()=>game({...run(2),credit:{tackle:'9',assist:'9'}}));
 assert.throws(()=>game({...run(75),credit:{tackle:'9'}}));
 assert.throws(()=>game({...run(2),credit:{qb:'9'}}));
});

import {rowsFor,kicks,firstHalf,summarize,sample,redZone,matching} from './grid-intel.js';
test('tendencies use the pre-snap situation and separate known passes from unclassified fumbles',()=>{
 const log=[start,run(5),{type:'Penalty',spot:29,rule:'Replay down'},inc,{type:'Sack',yards:-5},{type:'Punt',spot:25},{type:'Fumble lost',spot:23}];
 const s=replay(log),rows=rowsFor(log,s),a=sample(rows,0,'Game');
 assert.equal(a.length,3);
 assert.equal(a[1].need,6);
 assert.equal(a[2].down,3);
 assert.equal(summarize(a).passes,2);
 assert.equal(summarize(a).wins,1);
 assert.equal(summarize(sample(rows,1,'Game')).known,0);
 assert.equal(matching(a,s).length,1);
 assert.equal(summarize(rows).yards,0);
});
test('halftime snapshot excludes later scores, kick outcomes and drive results even without a reset',()=>{
 const log=[start,run(60),{type:'Period'},run(4)];
 const later=[...log,{type:'Period'},run(11),{type:'PAT good'},{type:'Kickoff',spot:40}];
 const state=replay(later),half=firstHalf(later,state);
 assert.equal(half.complete,true);
 assert.deepEqual(half.score,[0,0]);
 assert.deepEqual(half.teams,firstHalf(log,replay(log)).teams);
 assert.deepEqual(half.teams[0].zone,{n:1,td:0,fg:0});
 assert.deepEqual(redZone(state,0,'Game'),{n:1,td:1,fg:0});
 assert.equal(kicks(later,state,1,'Game').average,'Own 40');
 assert.equal(half.teams[1].special.starts.length,0);
 assert.equal(firstHalf(log,replay(log)).complete,false);
});
test('pressure is observed once, missing tags stay unknown and credit edits recompute it',()=>{
 const log=[start,{...inc,tags:{pocket:'Clean'}},inc,{...inc,credit:{hurry:'4'},tags:{pocket:'Pressure'}},{type:'Sack',yards:-4}];
 const rows=()=>rowsFor(log,replay(log));
 assert.equal(rows().filter(r=>r.pressure).length,2);
 assert.equal(rows().filter(r=>r.clean).length,1);
 log[2]={...inc,credit:{hurry:'5'}};
 assert.equal(rows().filter(r=>r.pressure).length,3);
 assert.equal(rows().filter(r=>r.clean).length,1);
});
test('pick six in the red zone is not an offensive touchdown, return touchdowns do not count as starts',()=>{
 const log=[{...start,spot:80},{type:'Interception',td:true},{type:'PAT missed'},{type:'Kickoff',td:true}];
 const s=replay(log);
 assert.deepEqual(redZone(s,0,'Game'),{n:1,td:0,fg:0});
 assert.equal(kicks(log,s,0,'Game').td,1);
 assert.equal(kicks(log,s,0,'Game').starts.length,0);
 assert.equal(kicks(log,s,1,'Game').patMiss,1);
});

import {repeatedPattern} from './grid-intel.js';
test('pattern requires at least four classified snaps, ignores lost fumbles and keeps the evidence',()=>{
 const log=[start,run(11),run(10),run(13),{type:'Fumble lost',spot:10}];
 const ours=log=>sample(rowsFor(log,replay(log)),0,'Game');
 assert.equal(repeatedPattern(ours(log)),undefined);
 const four=ours([...log.slice(0,-1),inc]);
 const trend=repeatedPattern(four);
 assert.deepEqual([trend.count,trend.total,trend.kind,trend.rows.length],[3,4,'runs',4]);
 assert.equal(repeatedPattern(ours([start,run(10),{type:'Complete',yards:10},run(12),inc])),undefined);
});

import {ledger,metrics,breakdown,subset,trackedFinal,snapshot,resolveCall} from './grid-analysis.js';
import {fresh as starter} from './play-design.js';
const matchup={id:'one',day:'2027-09-03',opponent:'Bay'};
test('efficiency reconciles to replay across offense, defense, halftime, returns and penalties',()=>{
 const log=[start,run(5),{type:'Timeout',side:0},{type:'Penalty',spot:25,rule:'Replay down'},
  {type:'Sack',yards:-4},inc,{type:'Punt',spot:20},{type:'Complete',yards:20},run(10),
  {type:'Interception',td:true},{type:'PAT good'},{type:'Kickoff',spot:25},{type:'Fumble lost',spot:87},run(13)];
 const rows=ledger(matchup,log);
 for(const s of [0,1]){
  const m=metrics(rows.filter(r=>r.side===s)),t=replay(log).stats[s];
  assert.deepEqual([m.n,m.yards,m.att,m.turnovers],[t.plays,t.yards,t.attempts,t.lost]);
 }
 const us=metrics(rows.filter(r=>!r.side)),them=metrics(rows.filter(r=>r.side));
 assert.deepEqual([us.won,us.sacks,us.td,us.yards,us.lateWon],[2,1,1,14,0]);
 assert.deepEqual([them.won,them.big,them.turnovers,them.td],[2,2,2,0]);
 assert.equal(rows.at(-1).red,true);
});
test('different call revisions group by ID, equal names remain distinct, private snapshots survive edits',()=>{
 const play={...starter(),name:'Drive',personnel:'11'};
 const a=snapshot('a',1,play);
 play.name='New name';play.personnel='11 personnel';
 const b=snapshot('a',2,play),c=snapshot('b',1,play);
 const log=[start,{...run(5),call:'a'},{...run(4),call:'b'},{...run(1),call:'c'},run(2)];
 const rows=ledger(matchup,log,{a,b,c});
 assert.equal(rows[0].call.name,'Drive');
 assert.equal(breakdown(rows,'call').items.length,2);
 assert.equal(breakdown(rows,'combo').items[0].m.n,3);
 assert.equal(breakdown(rows,'personnel').covered,3);
 assert.equal(metrics(subset(rows,[{key:'call',id:'a'},{key:'personnel',id:'11 personnel'}])).won,2);
 assert.equal(resolveCall(log[1],1,{a}),null);
 assert.equal(breakdown(ledger(matchup,log),'call').covered,0);
 assert.equal(metrics(ledger(matchup,log.slice(0,2),{a})).yards,5);
});
test('score-only games are skipped, mismatched finals rejected and player credits stay separate',()=>{
 const plays=[start,{type:'Complete',yards:10,credit:{qb:'3',target:'4'}},{type:'Sack',yards:-2,credit:{qb:'3'}}];
 const final={...matchup,us:0,them:0},board={us:0,them:0,plays,final:true};
 assert.equal(trackedFinal(final,null),null);
 assert.throws(()=>trackedFinal(final,{...board,final:false}));
 assert.throws(()=>trackedFinal({...final,us:7},board));
 const rows=trackedFinal(final,board);
 const qb=breakdown(rows,'qb').items[0].m;
 assert.deepEqual([qb.n,qb.att,qb.passYards,qb.yards],[2,1,10,8]);
 assert.equal(breakdown(rows,'target').covered,1);
});

import {comparison} from './grid-analysis.js';
test('matched comparisons exclude the selected call, absent tags and off-package snaps',()=>{
 const p={...starter(),name:'Screen',personnel:'11'};
 const a=snapshot('a',1,p),b={...a,id:'b',name:'Mesh'},c={...b,personnel:'12'};
 const rows=ledger(matchup,[start,{...run(3),call:'a'},{...run(6),call:'b'},{...run(2),call:'c'},run(4)],{a,b,c});
 const other=comparison(rows,[{key:'call',id:'a'},{key:'personnel',id:'11 personnel'}],new Map());
 assert.equal(other.m.n,1);assert.equal(other.m.yards,6);
 assert.equal(comparison(rows,[{key:'defender',id:'55'}],new Map()),null);
});

import {callForm} from './grid-call.js';
test('call picker shows recent calls on the active side, hides restricted content and leaves kicks alone',()=>{
 const book=Array.from({length:10},(_,i)=>snapshot('p'+i,1,{...starter(),name:'Call '+i}));
 const defense=snapshot('d',1,{...starter(),unit:'Defense',name:'Private pressure'});
 book.push(defense);
 const html=callForm('Run',0,book,{a:book[7],d:defense},{},[{call:'a'},{call:'d'}]);
 assert.match(html,/Recent calls/);assert.ok(html.indexOf('Call 7')<html.indexOf('Call 0'));
 assert.doesNotMatch(html,/Private pressure/);
 assert.equal(callForm('Punt',0,book,{}),'');
 assert.equal(callForm('Run',0,null,{}),'');
});

import {weekly,summary,display,changeText,scoutSignals,opponentSignals,liveSample} from './grid-scout.js';
import {reportView} from './grid-reports.js';
const fixtures=(id,d,...plays)=>ledger({...matchup,id,day:'2027-09-0'+d},[start,...plays]);
test('staff report uses up to three prior dates without future or same-day leakage',()=>{
 const rows=[...fixtures('later',6,inc),...fixtures('old',1,inc),...fixtures('current',5,run(10)),...fixtures('other',5,inc),
  ...fixtures('b',3,inc),...fixtures('c',4,run(10),run(10)),...fixtures('a',2,inc)];
 const {selected,previous,earlier}=weekly(rows,'current');
 assert.deepEqual(earlier.map(v=>v.game.id),['a','b','c']);
 assert.equal(changeText('efficiency',summary(selected.rows),summary(previous)),'+50 percentage points');
 assert.equal(weekly(rows).selected.game.id,'later');
 assert.equal(weekly(rows,'old').previous.length,0);
 assert.equal(weekly([]),null);
});
test('pressure excludes unknown protection and only rates confirmed dropbacks',()=>{
 const rows=ledger(matchup,[start,inc,{...inc,tags:{pocket:'Clean'}},{type:'Sack',yards:-3}]);
 assert.equal(display('pressure',summary(rows)),'50%');
 assert.equal(display('pressure',summary(rows.slice(0,1))),'—');
 assert.equal(display('third',summary(rows)),'0%');
 assert.equal(display('yards',summary(rows)),'-1.0 yd');
});
test('self-scout requires classified snaps, de-duplicates identical samples and includes the 75% boundary',()=>{
 const rows=Array.from({length:9},(_,i)=>fixtures(String(i),1,i<6?run(4):i===8?{type:'Fumble lost',spot:50}:inc)[0]);
 assert.equal(scoutSignals(rows.slice(0,4),0,false).length,0);
 const patterns=scoutSignals(rows,0,false);
 assert.equal(patterns.length,1);
 assert.equal(patterns[0].count,6);
 assert.equal(patterns[0].n,8);
 assert.equal(patterns[0].total,9);
 assert.equal(scoutSignals(rows,0,false,12).length,0);
 assert.equal(scoutSignals([...rows,...fixtures('extra',1,inc)],0,false).length,0);
});
test('our defensive stops, opponent run tendencies and blitz tags stay separate',()=>{
 const rows=Array.from({length:6},(_,i)=>ledger({...matchup,id:String(i)},[{...start,side:1},run(i?2:9)])[0]);
 assert.equal(display('efficiency',summary(rows)),'83%');
 assert.equal(opponentSignals(rows)[0].m.runs,6);
 assert.equal(scoutSignals(rows,1,false).length,0);
 for(const r of rows.slice(1))r.tags.rush='Blitz';
 const p=scoutSignals(rows,1,false)[0];
 assert.equal(p.n,5);assert.equal(p.choice,'Blitz');assert.equal(p.m.won,5);
});
test('next snap evidence only during live scrimmage in the selected unit and full game',()=>{
 const log=[start,run(10),run(4),run(6)],state=replay(log),rows=ledger(matchup,log);
 assert.equal(liveSample(rows,state,0,'Game',false).similar.length,2);
 for(const args of [[state,1,'Game',false],[state,0,'Game',true],[state,0,'Q1',false],[{...state,phase:'Try'},0,'Game',false]])
  assert.equal(liveSample(rows,...args).current,false);
});
test('weekly notes and opponent text are escaped and invalid date ranges explain how to recover',()=>{
 const all=ledger({...matchup,opponent:'<img>'},[start,run(5)]);
 const opts={all,ui:{page:'week',from:'',until:''},notes:new Map([['one-off','</textarea><img>']]),choice:()=>'',btn:()=>''};
 const html=reportView(opts);
 assert.ok(!html.includes('<img>')&&html.includes('&lt;img&gt;'));
 opts.ui.from='2027-12-01';opts.ui.until='2027-09-01';
 assert.match(reportView(opts),/Choose an end date/);
});

import {halfFocus} from './grid-sideline.js';
test('a clean pocket differs from missing protection data at halftime',()=>{
 const report=plays=>halfFocus(ledger(matchup,[start,...plays]),['pressure','pressure']);
 assert.match(report([inc]),/No pressure data · 1 unknown/);
 assert.match(report([{...inc,tags:{pocket:'Clean'}},inc]),/0 of 1 pressured · 0 sacks · 1 unknown/);
 assert.match(report([{type:'Sack',yards:-5},inc]),/1 of 1 pressured · 1 sack · 1 unknown/);
});
test('self-scout game count includes games in which the less common choice was used',()=>{
 const rows=[...fixtures('first',1,run(10),run(10),run(10),run(10)),...fixtures('second',2,inc)];
 assert.equal(scoutSignals(rows,0,false)[0].games,2);
});

import {timeoutsUsed} from './gridiron.js';
test('both directions agree on fourth down, sacks and takeaways',()=>{
 for(const side of [0,1]){
  const log=[{...start,side},inc,inc,inc,run(10),{type:'Sack',yards:-7},inc,inc,{type:'Interception',spot:40},inc,inc,inc,run(8)];
  const s=replay(log),a=s.stats[side],b=s.stats[1-side];
  assert.deepEqual([a.fourthMade,a.fourth,a.lost,a.sackYards],[1,2,1,-7]);
  assert.equal(a.yards,a.rush+a.pass+a.sackYards);
  assert.deepEqual([b.fourthMade,b.fourth,s.side,s.ball],[0,1,side,52]);
  assert.equal(s.history.every((h,i)=>h.index===i),true);
 }
});
test('charge timeouts to the requested team, reset at halftime and each overtime',()=>{
 const a={type:'Timeout',side:0},b={...a,side:1},period={type:'Period'};
 const first=[a,period,a,b],second=[...first,period,b,period,b];
 assert.deepEqual(timeoutsUsed(game(...first)),[2,1]);
 assert.deepEqual(timeoutsUsed(game(...second)),[0,2]);
 assert.deepEqual(timeoutsUsed(game(...second,period,a)),[1,0]);
 assert.deepEqual(timeoutsUsed(game(...second,period,a,period)),[0,0]);
});
test('overtime snaps and special teams stay out of second half filters',()=>{
 const period={type:'Period'};
 const log=[start,period,period,run(2),period,run(4),{...period,reset:true,side:0},{type:'OT possession',spot:75},run(25),{type:'PAT missed'}];
 const s=replay(log),rows=rowsFor(log,s);
 assert.deepEqual(sample(rows,0,'Second half').map(r=>r.gain),[2,4]);
 assert.deepEqual(sample(rows,0,'Overtime').map(r=>r.gain),[25]);
 assert.equal(kicks(log,s,0,'Second half').patMiss,0);
 assert.equal(kicks(log,s,0,'Overtime').patMiss,1);
});
test('a recovered onside kick changes the drive owner without a return',()=>{
 const log=[{...start,kick:true},{type:'Kickoff',onside:true,spot:46,credit:{kicker:'7'}}];
 const s=replay(log);
 assert.deepEqual([s.history[1].team,s.side,s.ball],[1,1,46]);
 assert.equal(boxScore(log,s).teams[0].length,0);
 assert.equal(kicks(log,s,0,'Game').starts.length,0);
});
test('a penalty without a snap does not manufacture a red zone opportunity',()=>{
 const s=game(run(55),{type:'Penalty',rule:'Replay down',spot:70},inc);
 assert.equal(redZone(s,0,'Game').n,0);
});
