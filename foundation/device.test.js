import {test} from 'node:test';
import assert from 'node:assert/strict';
import {preset,presets,issue,available,decode,limit} from './device-data.js';

const p={owner:'head',members:['head','stat','viewer'],staff:{
 stat:{role:'Statistician',results:true},viewer:{role:'Read only',results:true}
}};
test('solo and staff presets require exactly one eligible scorer',()=>{
 for(const count of Object.values(presets)){
  const rows=preset(count,p,'head');
  assert.equal(rows.length,count);
  if(count>1){
   assert.match(issue(rows,p),/results/);
   rows[0].user='stat';
   assert.equal(available(rows[1],p,'head'),true);
   assert.equal(available(rows[1],p,'viewer'),false);
  }
  assert.equal(issue(rows,p),'');
  assert.deepEqual(decode(JSON.stringify(rows)),rows);
  assert.match(issue([...rows,...rows],p),/scorer|valid/);
  rows[0].role='coach';
  assert.match(issue(rows,p),/scorer/);
 }
});
test('roles never grant account access and revocation takes effect',()=>{
 const rows=preset(4,p,'head');
 rows[0].user='stat';
 assert.ok(available(rows[0],p,'stat'));
 assert.ok(!available(rows[0],p,'head'));
 assert.ok(available(rows[2],p,'viewer'));
 assert.ok(!available(rows[2],p,'stranger'));
 const revoked={...p,members:['head','viewer']};
 assert.ok(!available(rows[0],revoked,'stat'));
 assert.match(issue(rows,revoked),/former/);
 rows[0].user='viewer';
 assert.ok(!available(rows[0],p,'viewer'));
 assert.match(issue(rows,p),/results/);
});
test('malformed plans and ambiguous labels cannot be published',()=>{
 for(const raw of ['{','[]','{}','[null]',JSON.stringify(preset(limit+1,p,'head')),JSON.stringify([{role:'constructor',name:'x',user:''}])])
  assert.equal(decode(raw),null);
 const rows=preset(2,p,'head');
 rows[0].user='head';rows[1].name=' IPAD 1 ';
 assert.match(issue(rows,p),/different/);
});

import {grantMap,split,summarize,categories} from './shared-data.js';
test('split entry is exclusive, requires an eligible operator and covers scoring',()=>{
 const rows=split(preset(2,p,'head'));
 rows[0].user='stat';
 assert.equal(issue(rows,p),'');
 assert.deepEqual(decode(JSON.stringify(rows)),rows);
 const map=grantMap(rows,8);
 assert.equal(map.fg,'stat');assert.equal(map.sub,'stat');
 assert.equal(map.foul,'head');assert.equal(map.oreb,'head');
 assert.ok(Object.keys(categories).every(k=>k==='playClock'||map[k]));
 rows[1].stats.push('fg');
 assert.match(issue(rows,p),/only one/);
 rows[1].stats.pop();rows[1].user='viewer';
 assert.match(issue(rows,p),/active role/);
 rows[1].user='stat';
 assert.match(issue(rows,p),/separate/);
 rows[1].user='head';rows[0].stats=['sub'];
 assert.match(issue(rows,p),/free throws/);
});
test('combined entries, corrections, jerseys, lineups and shot attribution',()=>{
 let i=0;
 const events={};
 function record(kind,extra={}){
  const id=String(++i);
  return events[id]={id,kind,time:i,side:0,period:1,player:'00',...extra};
 }
 record('sub',{out:''});
 record('sub',{out:'00',player:'4'});
 record('fg',{made:true,value:3});
 record('spot',{shot:'3',x:25,y:46});
 record('ft',{value:1,made:false});
 record('ast',{player:'4'});record('oreb');
 record('foul');record('teamFoul',{player:''});
 record('period',{period:2});
 record('fg',{side:1,made:true,value:2,period:2});
 const state=summarize(events);
 assert.equal(state.period,2);assert.equal(state.spots.get('3').x,25);
 assert.deepEqual(state.teams.map(t=>t.total.pts),[3,2]);
 assert.equal(state.teams[0].fouls[1],2);
 assert.equal(state.teams[0].players.get('00').foul,1);
 assert.equal(state.teams[0].players.get('00').fta,1);
 assert.deepEqual([...state.teams[0].five],['4']);
 events['3'].void=true;
 assert.equal(summarize(events).teams[0].total.pts,0);
});

import {managerContacts,managerRoute} from './manager-data.js';
test('game manager names are assignable without putting private emails in the shared plan',()=>{
 const rows=split(preset(2,p,'head'));
 const id='manager-'+crypto.randomUUID();
 rows[0].user='head';rows[1].user=id;rows[1].manager='Riley';
 assert.equal(issue(rows,p),'');
 assert.deepEqual(decode(JSON.stringify(rows)),rows);
 const contacts=managerContacts(rows,{[id]:' Riley@School.org '});
 assert.equal(contacts['riley@school.org'],id);
 assert.equal(grantMap(rows,1).foul,id);
 assert.equal(grantMap(rows,1).managers[id],'Riley');
 assert.throws(()=>managerContacts(rows,{}));
 assert.throws(()=>managerContacts([...rows,rows[1]],{[id]:'riley@school.org'}));
 rows[0].user=id;
 assert.ok(issue(rows,p));
 assert.equal(managerRoute('#manager=short/id/'+id),undefined);
 assert.equal(managerRoute('#manager='+'a'.repeat(20)+'/'+'b'.repeat(20)+'/'+id)[2],id);
});

import {evaluate,publicGoals,seasonRows} from './objectives.js';
test('execution skips N/A and voids, automatic measures use the same score and rebounds',()=>{
 const goal=(metric,target)=>({metric,label:metric,direction:'At least',target,actual:9,notes:'staff only'});
 const crew={fg:'a',ft:'a',oreb:'b',dreb:'b',goals:publicGoals([
  goal('Execution %',80),goal('Points scored',3),goal('Offensive rebound %',50),
  goal('Coach tracked',1),goal('Steals',1)
 ])};
 assert.ok(crew.goals.every(g=>!('notes' in g)&&!('actual' in g)));
 const events=[
  {kind:'goal0',answer:'Yes'},{kind:'goal0',answer:'No',void:true},{kind:'goal0',answer:'N/A'},
  {kind:'fg',value:3,made:true},{kind:'oreb'},{kind:'dreb',side:1},{kind:'goal3',answer:'N/A'}
 ].map((e,i)=>({time:i,id:String(i),period:1,side:0,...e}));
 const grades=evaluate(crew,summarize(events));
 assert.deepEqual(grades.map(g=>g.value),[100,3,50,null,null]);
 assert.deepEqual(grades.map(g=>g.met),[true,true,true,null,null]);
 events[1].void=false;
 assert.equal(evaluate(crew,summarize(events))[0].met,false);
 const game={us:3,them:0,crew:{...crew,season:'26'},grades,team:'A',day:'2026-11-04'};
 const rows=seasonRows([game,{...game,team:'B'},{...game,day:'2026-10-27'}],'A','26');
 assert.equal(rows.length,3);assert.equal(rows[0].results.length,2);
 assert.equal(rows[0].results[0].day,game.day);
});

import {rotation,gameRoster} from './rotation.js';
test('game sheet only exports display names and jerseys',()=>{
 assert.deepEqual(gameRoster([{jersey:'00',name:'Alex Smith',playerId:'private',year:'2028'}]),[{jersey:'00',name:'A. Smith'}]);
});
test('atomic changes, elapsed court time, rest, complete units and reversals',()=>{
 const five=['00','0','3','4','5'];
 const log=[
  {kind:'sub',time:1,five},{kind:'clock',action:'start',time:1000},
  {kind:'fg',time:3000,made:true,value:3},
  {kind:'sub',time:61000,five:['6','7','8','9','10']},
  {kind:'clock',action:'pause',time:91000},
  {kind:'clock',action:'set',seconds:10,time:95000},
  {kind:'clock',action:'start',time:100000},
  {kind:'fg',time:102000,side:1,made:true,value:2}
 ].map((e,i)=>({id:String(i),side:0,period:1,...e}));
 const r=rotation(summarize(log).log,150000);
 assert.equal(r.left,0);assert.equal(r.running,false);
 assert.deepEqual(r.teams[0].players.get('00'),{ms:60000,net:3,since:60000});
 assert.equal(r.elapsed,100000);
 assert.deepEqual(r.teams[0].players.get('6'),{ms:40000,net:-2,since:null});
 assert.equal(r.teams[0].units.size,2);
 log[3].void=true;
 const replay=rotation(summarize(log).log,150000);
 assert.equal(replay.teams[0].players.get('00').net,1);
 assert.equal(replay.teams[0].units.size,1);
});
test('period resets and tactical outcomes stay separate from scoring',()=>{
 const state=summarize([
  {kind:'clock',action:'length',seconds:600,time:1},{kind:'clock',action:'start',time:2},
  {kind:'period',period:2,time:5002},{kind:'call',points:3,label:'Horns',time:6000},
  {kind:'coverage',points:0,label:'Drop',time:7000},{kind:'matchup',player:'0',rival:'00',points:2,time:8000}
 ]);
 const r=rotation(state.log,10000);
 assert.equal(r.left,600000);assert.equal(r.elapsed,5000);assert.equal(r.running,false);
 assert.equal(r.scouting.matchup.get('#0 vs #00').points,2);
 assert.deepEqual(r.scouting.coverage.get('Drop'),{points:0,count:1,scores:0});
 assert.equal(state.teams[0].total.pts,0);assert.equal(state.teams[0].players.size,0);
});

test('optional shot clock follows game time, handles holds, resets, undo and expiry independently',()=>{
 const rows=split(preset(1,p,'head'));
 assert.equal(grantMap(rows,1).playClock,undefined);
 rows[0].stats.push('playClock');
 assert.equal(grantMap(rows,1).playClock,'head');
 const log=[
  {kind:'playClock',action:'length',seconds:24,time:1},
  {kind:'clock',action:'start',time:1000},
  {kind:'playClock',action:'hold',time:5000},
  {kind:'playClock',action:'resume',time:7000},
  {kind:'clock',action:'pause',time:8000}
 ];
 const replay=now=>rotation(summarize(log).log,now);
 assert.equal(replay(15000).shotLeft,19000);
 log.push({kind:'playClock',action:'reset',seconds:14,time:16000},{kind:'clock',action:'start',time:17000});
 assert.equal(replay(18000).shotLeft,13000);
 assert.equal(replay(34000).shotLeft,0);
 assert.equal(replay(34000).running,true);
 log[5].void=true;
 assert.equal(replay(18000).shotLeft,18000);
 log.push({kind:'period',period:2,time:19000});
 assert.equal(replay(20000).shotLeft,24000);
 assert.equal(replay(20000).running,false);
 assert.equal(summarize(log).teams[0].total.pts,0);
});

import {liveRead} from './live-read.js';
function readGame(entries,scope='game',crew={to:true,oreb:true,dreb:true}){
 const events=entries.map((e,i)=>({time:i+1,side:0,id:String(i),period:1,...e}));
 const state=summarize(events);
 return liveRead(state,crew,rotation(state.log,events.at(-1)?.time||0),scope);
}
test('timeout split replays corrections, avoids counting tags, and preserves leading zero scorers',()=>{
 const shot={kind:'fg',side:1,player:'00',value:3,made:true};
 const marker={kind:'timeout',label:'Deny the three'};
 const log=[...Array(5).fill(shot),marker,{kind:'call',label:'Horns',points:3},...Array(5).fill({...shot,side:0,value:2})];
 const read=readGame(log);
 assert.equal(read.fixes[0].title,'Deny the catch for #00');
 assert.deepEqual(read.timeout.previous,[0,15]);assert.deepEqual(read.timeout.next,[10,0]);
 assert.equal(read.timeout.ready,true);
 assert.equal(read.score.run,10);
 assert.deepEqual(readGame(log,'timeout').score.points,[10,0]);
 log[8]={...shot,void:true};
 assert.equal(readGame(log).timeout.ready,false);
 assert.deepEqual(readGame(log,'timeout').score.points,[8,0]);
 marker.void=true;
 assert.equal(readGame(log).timeout,null);
});
test('location is attached to the shot window, not the timestamp of the marker',()=>{
 const log=[...Array(4).fill({kind:'fg',value:2,made:true,side:1}),{kind:'period',period:2},
 ...Array.from({length:4},(_,i)=>({kind:'spot',shot:String(i),period:2,x:50,y:20}))];
 assert.equal(readGame(log).theirs.mapped,4);
 assert.match(readGame(log).fixes[0].title,/help earlier/);
 assert.equal(readGame(log,'period').theirs.mapped,0);
 log[1]={...log[1],void:true};
 assert.equal(readGame(log).theirs.mapped,3);
 assert.equal(readGame(log).fixes.some(v=>v.title.includes("help earlier")),false);
});
test('tactical rates need samples, undo removes cue and unassigned stats cannot create rebound advice',()=>{
 const call={kind:'call',points:2,label:'Horns'};
 assert.equal(readGame([call,call,call]).keeps.length,0);
 const log=[call,call,call,call,...Array(5).fill({kind:'oreb',side:1})];
 const read=readGame(log);
 assert.match(read.keeps[0].title,/Horns/);
 assert.equal(read.score.points[0],0);
 assert.match(read.fixes[0].title,/Hit first/);
 assert.equal(readGame(log,'game',{}).fixes.length,0);
 log[0]={...call,void:true};
 assert.equal(readGame(log).keeps.length,0);
});
test('rotation suggestion needs a complete current five and a proven one-player alternative',()=>{
 const five=['00','1','2','3','4'];
 const log=[{kind:'sub',five,time:1},{kind:'clock',action:'start',time:2},
 {kind:'fg',value:2,made:true,time:1000},{kind:'fg',value:2,made:true,time:2000},
 {kind:'sub',five:['5',...five.slice(1)],time:125000},
 ...[1,2,3].map(i=>({kind:'foul',player:'5',time:125000+i}))];
 assert.match(readGame(log).bench.detail,/#00 for #5/);
 log[4].time=90000;
 assert.doesNotMatch(readGame(log).bench.detail,/Consider/);
 log[4].void=true;
 assert.equal(readGame(log).bench,null);
});

test('timeout focus respects missing rebound assignments and unlocated shots',()=>{
 const marker={kind:'timeout',label:'Finish the stop'};
 const log=[marker,{kind:'dreb'},{kind:'oreb',side:1}];
 assert.match(readGame(log).timeout.result,/1 of 2/);
 assert.match(readGame(log,'game',{}).timeout.result,/Need both/);
 marker.label='Protect the paint';
 log.push({kind:'fg',side:1,value:2,made:true});
 assert.match(readGame(log).timeout.result,/1 unlocated/);
 log.push({kind:'spot',shot:'3',x:50,y:15});
 assert.match(readGame(log).timeout.result,/1\/1 opponent paint/);
});

import {sharedData} from './shared-recap.js';
import {recap} from '../offline-app/dist/recap.js';
test('postgame uses active shots only and isolates each timeout, audience and jersey',()=>{
 const game={team:'Blue',opponent:'Red',us:5,them:2,day:'2027-01-01',crew:{to:'staff',roster:[{jersey:'00',name:'A. Green'},{jersey:'0',name:'B. Hill'}]}};
 const events=[
  {kind:'fg',value:3,made:true,player:'00'},
  {kind:'timeout',label:'Protect the ball'},
  {kind:'to',player:'00'},{kind:'fg',value:2,made:true,side:1},
  {kind:'timeout',label:'Deny the three'},
  {kind:'fg',value:3,made:true,side:1,void:true},
  {kind:'fg',value:2,made:true,player:'0'},{kind:'ast',player:'00'},
  ...Array(4).fill({kind:'call',label:'Private call',points:2})
 ].map((e,i)=>({id:String(i),time:i+1,period:1,side:0,...e}));
 const state=summarize(events),original=structuredClone(events);
 const data=sharedData(game,state);
 assert.deepEqual(data.timeouts.map(row=>row[1].split(' ')[0]),['0–2','2–0']);
 assert.match(data.timeouts[0][1],/1 turnover/);
 assert.match(data.timeouts[1][1],/No opponent threes/);
 assert.match(JSON.stringify(recap(data)),/Private call/);
 const player=JSON.stringify(recap(data,'00'));
 assert.doesNotMatch(player,/Private call|B. Hill|Protect the ball/);
 assert.match(player,/A. Green/);
 assert.match(player,/1 AST/);
 assert.match(player,/Three-pointers","1 of 1/);
 assert.doesNotMatch(JSON.stringify(recap(data,'team')),/Private call/);
 assert.deepEqual(events,original);
});

import {rotationClock} from './rotation.js';
import {undoTarget,logSlice,swapAllowed,needsLocation,lineupKey} from './bench.js';
test('incremental game and play clocks match full replay through a hold, resume and expiry',()=>{
 const events=[
  {time:10,kind:'sub',side:0,five:['00','0','1','2','3']},
  {time:20,kind:'clock',action:'start'},
  {time:2500,kind:'playClock',action:'hold'},
  {time:6200,kind:'playClock',action:'resume'},
  {time:7020,kind:'sub',side:0,out:'00',player:'12'},
  {time:8540,kind:'fg',side:1,value:3,made:true}
 ];
 for(let n=2;n<=events.length;n++){
  const log=events.slice(0,n).reverse();
  const read=rotationClock(log);
  for(const now of [9000,9500,30000,39000,490000,510000])assert.deepEqual(read(now),rotation(log,now));
 }
});
test('quick swap keeps #0 and #00 distinct and requires an active five and a replacement',()=>{
 const five=new Set(['00','1','2','3','4']);
 assert.equal(swapAllowed(five,'00','0'),true);
 for(const [off,on] of [['0','5'],['00',''],['1','4'],['2','x'],['00','1234']])assert.equal(swapAllowed(five,off,on),false);
 assert.notEqual(lineupKey(0,five,five,[]),lineupKey(1,five,five,[]));
 five.delete('1');
 assert.equal(swapAllowed(five,'00','0'),false);
});
test('quick undo stays tied to the local action through sync, reassignment and other writers',()=>{
 const play={id:'a',by:'stat',kind:'fg'};
 const state={log:[{...play,id:'new',by:'manager'},play]};
 const get=(pending=[],can=()=>true)=>undoTarget(state,'a',pending,'stat',can);
 assert.equal(get(),play);
 assert.equal(get([{entry:play}]),undefined);
 assert.equal(get([],()=>false),undefined);
 play.void=true;
 assert.equal(get(),undefined);
});
test('log shortcuts and deferred locations retain side and period and exclude voided shots',()=>{
 const log=[
  {kind:'fg',side:1,period:2,id:'3',by:'b'},
  {kind:'fg',side:0,period:2,id:'2',by:'a',void:true},
  {kind:'foul',side:1,period:1,id:'1',by:'a'},
  {kind:'fg',side:0,period:1,id:'0',by:'a'}
 ];
 const state={log,period:2,spots:new Map([['0',{}]])};
 assert.deepEqual(needsLocation(state),[log[0]]);
 assert.deepEqual(logSlice(state,'Mine','a',true),[log[1]]);
 assert.deepEqual(logSlice(state,'Shots','a',false),[log[0],log[1],log[3]]);
 assert.deepEqual(logSlice(state,'Voided','a',false),[log[1]]);
 assert.deepEqual(logSlice(state,'Fouls','a',true),[]);
});

import {bookRows,compareBook,bookStatus} from './book.js';
test('four-period scrimmage agrees with the independent book after delayed replay and undo',()=>{
 const events={};
 let n=0;
 for(const [i,pair] of [[[2,3],[2,1]],[[1,2],[3]],[[3,1],[2,2]],[[2,2],[3,1]]].entries()){
  function play(kind,side,extra={}){
   const id=String(++n);
   events[id]={id,kind,side,period:i+1,time:n,...extra};
   return events[id];
  }
  if(i)play('period',0);
  pair.forEach((shots,side)=>shots.forEach(value=>play(value===1?'ft':'fg',side,{value,made:true})));
  play('dreb',0);
  play('foul',1);
  if(i===2)play('dreb',0,{void:true});
 }
 const late=Object.values(events).find(e=>e.period===2&&e.kind==='dreb');
 delete events[late.id];
 const expected=[[5,3],[3,3],[4,4],[4,4],[16,14],[0,4],[4,0],[0,0],[2,2]];
 const rows=bookRows(summarize(events));
 const inputs=new Map(rows.map((r,i)=>[r.label,expected[i].map(String)]));
 assert.deepEqual(compareBook(rows,inputs).differences,['Rebounds · Us · Book 4 / App 3']);
 const state=summarize({...events,[late.id]:late});
 assert.equal(compareBook(bookRows(state),inputs).checked.length,18);
 const game={crew:{},us:16,them:14,revision:20},source={pending:[],data:{revision:20}};
 assert.equal(bookStatus(state,game,source,true),'');
 for(const change of [{cached:true},{pending:[late]},{data:{revision:21}},{failed:true},{busy:1}])
  assert.ok(bookStatus(state,game,{...source,...change},true));
 assert.ok(bookStatus(state,{...game,us:15},source,true));
 assert.ok(bookStatus(state,game,source,false));
});
test('book comparison requires explicit zeros and both values of optional rows',()=>{
 const rows=bookRows(summarize([]));
 const inputs=new Map([['Fouls',['0','']],['Score',['','0']]]);
 assert.equal(compareBook(rows,inputs).missing.length,4);
 inputs.set('Fouls',['','']);
 assert.equal(compareBook(rows,inputs).missing.length,3);
});

import {rapidRepeat,canUndoPeriod} from './bench.js';
import {bookReminder} from './book.js';
test('rapid taps distinguish a deliberate jersey selection from a cleared selection',()=>{
 const last={signature:'home rebound',time:500};
 assert.ok(rapidRepeat(last,last.signature,'',899));
 for(const n of ['00','0','1','11'])assert.equal(rapidRepeat(last,last.signature,n,501),false);
 assert.equal(rapidRepeat(last,'away rebound','',501),false);
 assert.equal(rapidRepeat(last,last.signature,'',900),false);
 assert.equal(rapidRepeat(last,last.signature,'',100),false);
 assert.equal(rapidRepeat(null,last.signature,'00',501),false);
});
test('undo only an empty period, never roll back across live stats or clocks',()=>{
 const marker={kind:'period',id:'p2'},play={kind:'fg',id:'basket'};
 const state={log:[play,marker]};
 assert.ok(canUndoPeriod(state,play));
 assert.equal(canUndoPeriod(state,marker),false);
 play.void=true;
 assert.ok(canUndoPeriod(state,marker));
 state.log.unshift({kind:'clock',id:'resume'});
 assert.equal(canUndoPeriod(state,marker),false);
});
test('optional paper book warns before final when corrected plays change totals',()=>{
 const state=summarize([]),draft=new Map();
 assert.equal(bookReminder(state,draft),'');
 draft.set('Score',['0','0']);
 assert.match(bookReminder(state,draft),/incomplete/);
 draft.set('Period 1',['0','0']);
 assert.equal(bookReminder(state,draft),'');
 state.teams[1].total.pts=2;
 assert.match(bookReminder(state,draft),/Opponent · Book 0 \/ App 2/);
});

import {periodAllowed,creditLine,checkVersion} from './court-status.js';
test('period transitions reject stale revisions, republished assignments and changed games',()=>{
 const game={crew:{version:1}},next={id:'new',period:2,kind:'period'};
 const allowed=(state=summarize([]),undo=false,rev=9,match=game)=>periodAllowed(state,next,undo,9,rev,1,match);
 assert.ok(allowed());
 assert.equal(allowed(undefined,false,10),false);
 assert.equal(allowed(undefined,false,9,{crew:{version:2}}),false);
 assert.equal(allowed(undefined,false,9,{...game,us:0}),false);
 assert.equal(allowed(summarize([next])),false);
 assert.ok(allowed(summarize([next]),true));
 assert.equal(allowed(summarize([{...next,void:true}]),true),false);
 assert.equal(allowed(summarize([{kind:'clock',action:'start',time:Date.now()}])),false);
});
test('live credit line keeps double zero, team-only fouls and voids distinct',()=>{
 const play=(kind,player,extra={})=>({id:kind,time:1,kind,player,side:0,period:1,...extra});
 const team=summarize([play('fg','00',{made:true,value:3}),play('oreb','0'),play('dreb','00'),
  play('teamFoul',''),play('foul','00'),play('to','00',{void:true})]).teams[0];
 assert.deepEqual(creditLine(team,'00'),[['PTS',3],['REB',1],['AST',0],['PF',1],['TO',0]]);
 assert.equal(creditLine(team,'0')[0][1],0);
 assert.deepEqual(creditLine(team,'')[3],['FLS',2]);
 assert.equal(creditLine(team,'')[1][1],2);
});
test('device checks distinguish waiting workers, stale releases and unknown responses',()=>{
 assert.ok(checkVersion('CoachIQ / LIVE 15C','<small>LIVE 15C</small>').current);
 assert.equal(checkVersion('LIVE 15B','LIVE 15C').current,false);
 assert.equal(checkVersion('LIVE 15C','PILOT 15C').current,false);
 assert.equal(checkVersion('LIVE 15C','LIVE 15C',true).current,false);
 assert.equal(checkVersion('LIVE 15C','Sign in to Wi-Fi'),null);
});
import {probeQueue,stationReport} from './court-status.js';
test('station probe cleans up on read failures and report omits private game data',()=>{
 const map=new Map([['game','keep']]);
 const test={getItem:key=>map.get(key),setItem:(k,v)=>map.set(k,v),removeItem:key=>map.delete(key)};
 assert.ok(probeQueue(test,'tmp'));
 assert.equal(probeQueue({...test,getItem(){throw Error();}},'tmp'),false);
 assert.equal(probeQueue({...test,setItem(){throw Error();}},'tmp'),false);
 assert.deepEqual([...map],[['game','keep']]);
 const report=stationReport({release:'LIVE 15C',plan:2,revision:36,pending:5,status:'Waiting for uploads',
  local:true,online:true,game:'test-game',email:'test@example.org',player:'Casey'});
 assert.match(report,/Pending entries · 5/);
 assert.doesNotMatch(report,/Casey|@|test-game/);
});

import {boardReader} from './outbox.js';
import {orderGames,stations,readiness,handout} from './competition-data.js';
test('per-board replay cache skips selection changes but never misses revisions, rejected plays or undo',()=>{
 const entry={id:'a',time:1,period:1,kind:'fg',side:0,value:2,made:true,player:'00'};
 const item={id:'a',version:1,entry};
 const game={crew:{version:1}};
 const source={data:{events:{}},pending:[item],rejected:new Set()};
 let calls=0;
 const read=boardReader(events=>{calls++;return summarize(events);});
 const points=(s,g=game)=>read(s,g).teams[0].total.pts;
 for(let i=0;i<100;i++)assert.equal(points({...source,pending:[item]}),2);
 assert.equal(calls,1);
 assert.equal(points({...source,rejected:new Set(['a'])}),0);
 assert.equal(points(source),2);
 assert.equal(points(source,{crew:{version:2}}),0);
 assert.equal(points(source,{...game,us:0}),0);
 const saved={...source,data:{events:{a:entry}},pending:[]};
 assert.equal(points(saved),2);
 assert.equal(points({...saved,pending:[{...item,undo:true}]}),0);
 assert.equal(points(saved),2);
 assert.equal(points({...saved,data:{events:{a:{...entry,void:true}}}}),0);
});
test('staff briefing groups station duties without exporting operator names or game IDs',()=>{
 const manager='manager-'+'a'.repeat(36);
 const crew={period:'head',fg:'head',ft:'head',oreb:manager,managers:{[manager]:'Avery'},goal0:manager,goals:[{label:'Private plan'}]};
 const rows=stations(p,crew);
 assert.equal(rows.length,2);
 assert.ok(rows.every(r=>r.valid));
 assert.equal(rows[1].name,'Avery');
 assert.deepEqual(rows[1].duties,['Offensive rebounds','Objective 1']);
 const report=handout(rows,crew);
 assert.match(report,/Offensive rebounds/);
 assert.doesNotMatch(report,/Avery|manager-aaa|Private plan/);
});
test('checklist distinguishes solo tracking, stale grants, offline and local work',()=>{
 const team={...p,teams:['JV']};
 assert.deepEqual(readiness(team,{},true,new Map()),[]);
 assert.equal(readiness(team,{},false,null).length,2);
 const crew={period:'viewer',fg:'head',ft:'head',sub:'removed'};
 assert.equal(readiness(team,{crew},true,new Map([['match',2]])).length,2);
 assert.equal(readiness(team,{crew,us:0},true,new Map()).length,0);
 assert.equal(readiness(team,{crew:{}},true,new Map()).length,1);
});
test('walkthrough prioritizes upcoming games then latest missing results and finals',()=>{
 const games=[{day:'2026-12-01',us:0},{day:'2026-12-04'},{day:'2026-12-01'},{day:'2026-12-02'}];
 assert.deepEqual(orderGames(games,'2026-12-02'),[games[3],games[1],games[2],games[0]]);
});

import {corrected,scoreAfter,overtime,periodName} from './correction.js';
import {disposition} from './outbox.js';
test('a stale undo cannot erase a corrected basket, even across reload',()=>{
 const e={id:'x',by:'manager',time:12,period:2,kind:'fg',player:'00',made:true,side:0,value:2};
 const patch={...e,id:'fake',period:4,time:300,by:'fake',player:'7',side:1,value:3};
 const next=corrected(e,patch,'lead');
 const spot={kind:'spot',shot:'x',time:13,id:'mark',side:0};
 const state=summarize([e,spot]);
 assert.deepEqual(scoreAfter(state,e,next),[0,3]);
 assert.deepEqual([next.id,next.time,next.period,next.by],['x',12,2,'manager']);
 assert.equal(summarize([next,spot]).spots.get('x'),spot);
 assert.equal(e.edits,undefined);
 for(const invalid of [{player:'-1'},{player:'1234'},{side:2},{made:1},{value:4}])
  assert.equal(corrected(e,{...patch,...invalid},'lead'),null);
 const game={crew:{version:1}};
 const undo=entry=>disposition({entry,undo:true,version:1},{x:next},game);
 assert.equal(undo(e),'review');
 assert.equal(undo({...next,edits:[Object.fromEntries(Object.entries(next.edits[0]).reverse())]}),'send');
 assert.equal(undo({...next,edits:[]}),'review');
});

test('100 seeded scorebooks reconcile shuffled deliveries, corrections and voids',()=>{
 let seed=1616;
 const rand=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)%n;
 for(let game=0;game<100;game++){
  const events=[],book=[0,1].map(()=>({score:0,periods:{},players:{},fouls:{},attempts:0}));
  for(let i=0;i<320;i++){
   const period=1+Math.floor(i/80),kind=['fg','fg','fg','ft','foul','dreb','to','ast'][rand(8)];
   let e={id:'p'+i,kind,time:i,period,side:rand(2),player:String(rand(12)),void:rand(23)===0};
   if(kind==='fg'||kind==='ft')Object.assign(e,{made:rand(100)<(kind==='ft'?72:44),value:kind==='ft'?1:rand(3)?2:3});
   const jersey=rand(9)?e.player:'00';
   if(jersey!==e.player&&!e.void)e=corrected(e,{...e,player:jersey},'head');
   events.push(e);
   if(e.void)continue;
   const b=book[e.side];
   if(kind==='foul')b.fouls[period]=(b.fouls[period]||0)+1;
   if(kind==='fg')b.attempts++;
   if(e.made){
    b.score+=e.value;
    b.periods[period]=(b.periods[period]||0)+e.value;
    b.players[jersey]=(b.players[jersey]||0)+e.value;
   }
  }
  const a=summarize(events);
  for(let i=events.length-1;i>0;i--){const j=rand(i+1);[events[j],events[i]]=[events[i],events[j]];}
  assert.deepEqual(summarize(events),a);
  for(const [side,b] of book.entries()){
   const t=a.teams[side];
   assert.deepEqual([t.total.pts,t.total.fga,t.periods,t.fouls],[b.score,b.attempts,b.periods,b.fouls]);
   for(const [jersey,c] of t.players)assert.equal(c.pts,b.players[jersey]||0);
  }
 }
});
test('overtime requires a tie and excludes undone periods',()=>{
 const ot=period=>({id:String(period),period,time:period,kind:'period',action:'overtime',seconds:240});
 const s=summarize([ot(5),{...ot(6),void:true}]);
 assert.equal(periodName(s),'OT 1');
 assert.ok(overtime(s,240)&&overtime(s,300)&&!overtime(s,60));
 s.teams[1].total.pts++;
 assert.equal(overtime(s,240),false);
});

import {asset,mediaId,mediaUrl} from './team-media.js';
test('team page scopes marks by opponent and level and rejects remote assets',()=>{
 const media=new Map();
 const src='data:image/png;base64,AAAA';
 media.set(mediaId('opponent','','Lake Ridge'),{kind:'opponent',src});
 media.set(mediaId('opponent','JV','Lake Ridge'),{kind:'opponent',src:src+'AAAA'});
 assert.equal(asset(media,'opponent','Varsity','  lake   RIDGE '),src);
 assert.equal(asset(media,'opponent','JV','Lake Ridge'),src+'AAAA');
 assert.equal(asset(media,'opponent','JV','Lake Ridge Prep'),'');
 assert.equal(asset(media,'logo','JV'),'');
 assert.ok(!mediaId('opponent','A/B','C:D').includes('/'));
 assert.notEqual(mediaId('opponent','A:B','C'),mediaId('opponent','A','B:C'));
 for(const url of ['https://example.com','data:image/svg+xml;base64,AAAA',src+'" onerror="x',src+'A'.repeat(90000)])
  assert.equal(mediaUrl({kind:'logo',src:url}),'');
});

import {candidate,findLogos,relevantFile,readLogo} from './logo-search.js';
test('school logo search filters non-marks, rejects third-party files and deduplicates wiki results',async t=>{
 const title='File:Lake Ridge High School Logo.svg';
 const src='https://upload.wikimedia.org/wikipedia/commons/thumb/0/00/example.svg/330px-example.svg.png';
 const page={title,imageinfo:[{thumburl:src}]};
 assert.ok(relevantFile(title,'Lake Ridge'));
 assert.ok(!relevantFile('File:Lake Ridge campus.jpg','Lake Ridge'));
 assert.ok(!relevantFile('File:West High School logo.png','Lake Ridge High School'));
 assert.equal(candidate({title,imageinfo:[{url:'https://other.example/logo.png'}]},'https://en.wikipedia.org','Lake Ridge'),null);
 const calls=[];
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  calls.push(url);
  assert.equal(options.credentials,'omit');
  assert.equal(options.referrerPolicy,'no-referrer');
  const params=new URL(url).searchParams;
  if(params.get('prop')==='images')return Response.json({query:{pages:[{images:[{title}]}]}});
  return Response.json({query:{pages:[page]}});
 });
 const logos=await findLogos(' Lake Ridge ');
 assert.equal(logos.length,1);
 assert.equal(logos[0].src,src);
 assert.equal(calls.length,4);
 assert.ok(calls.some(url=>new URL(url).searchParams.get('titles')===title));
 await assert.rejects(readLogo(logos[0]),/Invalid logo/);
});
test('lookup failures allow a second source, with an explicit error when both are unavailable',async t=>{
 const mock=t.mock.method(globalThis,'fetch',async url=>{
  if(url.startsWith('https://commons.wikimedia.org/'))return Response.json({query:{pages:[]}});
  throw Error('Offline');
 });
 assert.deepEqual(await findLogos('East'),[]);
 mock.mock.mockImplementation(async()=>{throw Error('Offline');});
 await assert.rejects(findLogos('East'),/Search unavailable/);
});

import {choices,daysOut,headquarters,seasonRecords} from './identity.js';
import {navigation} from './workspace.js';
import {scoreLine} from './final-art.js';

test('HQ counts only posted scores for the selected level and inclusive local dates',()=>{
 const finals=['2025-10-31','2025-11-01','2026-03-01','2026-03-02'].map(day=>({day,team:'JV',us:52,them:44}));
 finals.push({...finals[2],us:null},{...finals[2],team:'Varsity',us:32});
 const records=seasonRecords(['JV','Varsity','Freshman'],finals,{start:'2025-11-01',end:'2026-03-01'});
 assert.deepEqual(records.map(r=>[r.count,r.record]),[[2,'2–0'],[1,'0–1'],[0,'0–0']]);
 assert.equal(daysOut('2026-03-07','2026-03-09'),2);
 const html=headquarters({info:{message:'<test>',goal1:'District',goal1Done:true},teams:['JV','Varsity'],filter:'JV',finals,
  plans:['JV','Varsity'].map(team=>({team,state:'Scheduled',day:'2026-02-03'})),today:'2026-02-03',
  prefs:{hidden:['records']},safe:s=>s.replaceAll('<','&lt;')});
 assert.doesNotMatch(html,/test>|Coach’s message/);assert.match(html,/1 of 1 met/);assert.match(html,/Practice today/);
 assert.doesNotMatch(html,/Varsity|hq-records/);
});

test('personal layout preserves settings and pending requests and respects permissions',()=>{
 const links=choices(()=>false,false);
 for(const key of ['Players','Practice','Scouting','upload','season'])assert.ok(!links.includes(key));
 const draw=requests=>navigation('Home',()=>true,requests,t=>t,['nav:Staff','nav:Teams','nav:Settings']);
 assert.doesNotMatch(draw([]),/Staff|Teams/);assert.match(draw([]),/Settings/);assert.match(draw([{}]),/Staff \(1\)/);
});

test('score graphic accepts only posted public scoreboard fields',()=>{
 const game={us:0,them:15,day:'2026-02-03',team:'JV',opponent:'West'};
 assert.deepEqual(scoreLine({...game,crew:{},notes:'private',players:['student']},'East'),{...game,name:'East'});
 assert.throws(()=>scoreLine({...game,us:null},'East'));
});

import {athleteCard,athleteRoute} from './athletes.js';
test('athlete links contain no message or account details and previews omit staff fields',()=>{
 const route=['a'.repeat(20),'b'.repeat(36)];
 assert.deepEqual(athleteRoute('#athletes='+route.join('.')),route);
 assert.equal(athleteRoute('#athletes='+route.join('.')+'/staff'),undefined);
 const card=athleteCard({name:'School',staff:['secret'],logo:'private'},'JV','Together','Bring jerseys','', {opponent:'East',crew:{},plan:'private',site:'Home',day:'2027-01-08'});
 assert.deepEqual(Object.keys(card).sort(),'name monogram color team motto message reminder opponent day site'.split(' ').sort());
});

import {freshReply,replyAfter,credit,calendar,safeFilm} from './iq-data.js';
test('PlayerIQ responses remain scoped to unchanged assignments and attendance dates',()=>{
 const sheet={notice:'News',goal:'Aim',workout:'Run',prep:'East',film:'',events:[{id:'a',day:'2027-01-01'}]};
 const old={sheet,reply:{...freshReply(),read:true,progress:45,film:true,workout:true,attendance:{a:'Going'}}};
 assert.deepEqual(replyAfter(old,sheet),old.reply);
 const changed=replyAfter(old,{...sheet,notice:'New',workout:'Shoot',film:'https://example.com/',goal:'New goal',events:[{id:'a',day:'2027-01-02'}]});
 assert.deepEqual(changed,freshReply());
 assert.equal(old.reply.attendance.a,'Going');
});
test('PlayerIQ chart strips identities, other jerseys, opponents and unlocated shots',()=>{
 const shot={side:0,jersey:'01',type:'made2',spot:{x:150,y:20},zone:'Paint',note:'private'};
 const row={day:'2027-01-01',opponent:'East',shots:[shot,{...shot,side:1},{...shot,jersey:'1'},{...shot,spot:null}]};
 const result=credit(row,{jersey:'01',oreb:2,dreb:3,name:'Private'});
 assert.deepEqual(result.shots,[{type:'made2',spot:shot.spot,zone:'Paint'}]);
 assert.equal(result.reb,5);assert.ok(!('name' in result));
});
test('PlayerIQ validates film links and escapes calendar entries',()=>{
 assert.equal(safeFilm('javascript:alert(1)'),'');
 assert.equal(safeFilm('https://name:pw@example.org'),'');
 assert.equal(safeFilm('https://example.org/film'),'https://example.org/film');
 const entry=calendar({day:'2027-03-01',time:'18:00',id:'abc',location:'Gym, West',title:'East',instructions:'White\nATTENDEE:extra'});
 assert.match(entry,/DTSTART:20270301T180000/);
 assert.ok(!entry.includes('\nATTENDEE:'));
});

import {scheduleBatch,destinations,assignmentSummary,accessLine,staffGuide} from './competition-start.js';
import {missingDuties} from './competition-data.js';
test('long schedules retain an exact deep link once and count only hidden games',()=>{
 const games=Array.from({length:305},(_,i)=>({id:String(i)}));
 for(const n of [16,32,304,320]){
  const {visible,left}=scheduleBatch(games,n,'304');
  assert.equal(visible.filter(g=>g.id==='304').length,1);
  assert.equal(visible.length+left,305);
  assert.equal(new Set(visible).size,visible.length);
 }
 assert.equal(scheduleBatch(games,16,'deleted').left,289);
 assert.equal(games.length,305);
});
test('tool shortcuts and staff access summary respect identity and effective grants',()=>{
 const labels=u=>destinations(p,u,true).map(x=>x[0]);
 assert.ok(labels('head').includes('Scouting'));
 assert.ok(labels('stat').includes('Season analytics'));
 assert.ok(!labels('stat').includes('Practice'));
 assert.ok(!labels('viewer').includes('Players'));
 assert.deepEqual(labels('former'),[]);
 assert.equal(accessLine(p,'viewer'),'View only');
});
test('pregame flags stale operators and missing objective dependencies, never optional stats',()=>{
 const crew={period:'head',fg:'stat',ft:'stat'};
 assert.deepEqual(missingDuties(crew),[]);
 const goals=[{metric:'Execution %'},{metric:'Rebound margin'},{metric:'Offensive rebounds'}];
 assert.deepEqual(missingDuties({...crew,goals}),['Objective 1 operator','Offensive rebounds','Defensive rebounds']);
 assert.deepEqual(missingDuties({...crew,goals,goal0:'head',oreb:'stat',dreb:'stat'}),[]);
 assert.equal(assignmentSummary(p,{crew},'stat').title,'Your station · 2 duties');
 assert.equal(assignmentSummary(p,{crew:{...crew,sub:'viewer'}},'stat').review,true);
 assert.equal(assignmentSummary(p,{crew},'viewer').title,'No entry duties');
});
test('staff guide prioritizes the next assigned game and avoids exposing other station details',()=>{
 const games=[{id:'1',team:'JV',opponent:'East'},{id:'2',team:'Varsity',opponent:'West',crew:{period:'head',fg:'stat',ft:'stat'}}];
 const text=staffGuide(p,'stat',games,(name,act,id)=>act+id,String);
 assert.match(text,/Varsity vs West/);assert.match(text,/pregame2/);assert.doesNotMatch(text,/Assign stats|East/);
});

test('pregame shows the earlier local tip first in a doubleheader',()=>{
 const day='2027-01-01';
 const rows=[{day},{day,time:'20:00'},{day,time:'10:00'}];
 assert.deepEqual(orderGames(rows,day),rows.reverse());
});

import {stint,windowRead} from './bench-brief.js';
test('Huddle counts only live attempts in the selected stretch',()=>{
 const three={kind:'fg',made:true,value:3,side:1,period:2};
 const state={period:2,log:[three,{...three,void:true},{kind:'timeout',period:2},three,{...three,period:1}]};
 assert.equal(windowRead(state,{},'timeout').unanswered,3);
 assert.equal(windowRead(state,{},'period').unanswered,6);
 assert.match(windowRead(state,{},'game').fixes[0].title,/shooters/);
 state.log[2].void=true;
 assert.equal(windowRead(state,{},'timeout').attempts[1].length,3);
});
test('Huddle needs both rebounding assignments and caps the shot strip at six',()=>{
 const state={log:[...Array(3).fill({side:1,kind:'oreb'}),...Array(7).fill({side:0,kind:'fg',made:false})]};
 const read=windowRead(state,{oreb:true},'game');
 assert.equal(read.attempts[0].length,6);
 assert.equal(read.fixes.length,1);
 assert.match(read.fixes[0].detail,/six/);
 assert.match(windowRead(state,{oreb:true,dreb:true},'game').fixes[0].detail,/3 of the last 3/);
});
test('Current five starts at our last valid substitution and requires five jerseys',()=>{
 const ft={side:0,kind:'ft',made:true,value:1};
 const state={teams:[{five:['00','0','1','2','3']}],log:[ft,{side:1,kind:'sub'},{side:0,kind:'sub',void:true},{side:1,kind:'fg',made:true,value:3}]};
 assert.equal(stint(state),null);
 state.log.push({side:0,kind:'sub'},ft);
 assert.deepEqual(stint(state).points,[1,3]);
 assert.equal(stint(state).margin,-2);
 state.teams[0].five.pop();
 assert.equal(stint(state),null);
});

import {timeline,stamp,sharedPlays,soloPlays,clipRange,selectPlays} from './film-data.js';
const log19=[1,1,2,3,3].map((period,i)=>({period,id:'p'+i,time:[1000,5000,9000,609000,614000][i]}));
test('Film uses elapsed stat times with no clock events and resyncs after the break',()=>{
 const anchors={1:{id:'p1',at:12}};
 assert.deepEqual(timeline(log19,40,{anchors}).map(p=>p.at),[8,12,16,null,null]);
 anchors[3]={id:'p3',at:24};
 assert.deepEqual(timeline(log19,40,{anchors}).map(p=>p.at),[8,12,16,24,29]);
 assert.deepEqual(timeline(log19,40,{anchors,separate:true,pins:{p4:26}}).map(p=>p.at),[8,12,null,24,26]);
 assert.equal(timeline(log19,40,{anchors:{...anchors,3:{id:'p3',at:13}}})[2].status,'Check cut');
 assert.deepEqual(clipRange(3,12,8,4),[0,7]);
 assert.deepEqual(clipRange(11,12,8,4),[3,12]);
 assert.equal(stamp(3672),'61:12');
 assert.equal(stamp(null),'—');
});
test('Film isolates team and jersey credits, ignores voids, links shot location without duplicating plays',()=>{
 const match={us:3,them:0,revision:8},fg={side:0,period:1,kind:'fg',time:2300,player:'00',value:3,made:true};
 const board={revision:8,events:[{...fg,id:'a'},{...fg,id:'b',void:true},{...fg,id:'c',player:'0',made:false},
  {...fg,id:'d',side:1,made:false},{id:'e',kind:'spot',time:2600,shot:'a',x:20,y:50},
  {id:'f',kind:'clock',time:2700},{id:'g',kind:'playClock',time:2800}]};
 const rows=sharedPlays(match,board);
 assert.equal(rows.length,3);
 assert.deepEqual(rows[0].dots,[{x:100,y:210,made:true}]);
 assert.deepEqual(selectPlays(rows,{player:'0/00',group:'Threes'}).map(p=>p.id),['a']);
 assert.deepEqual(selectPlays(rows,{side:'1',group:'Teaching tape'},['a','d']).map(p=>p.id),['d']);
 assert.throws(()=>sharedPlays({...match,us:4},board));
 assert.throws(()=>sharedPlays({...match,revision:7},board));
});
test('Solo plays use possession timestamps and never infer time for recovered trips',()=>{
 const trip={timestamp:'2026-01-01T00:00:00Z',period:1,teamSide:'offense',playEvents:[{jersey:'00',type:'made3'}]};
 const plays=soloPlays({possessions:[{...trip,possessionId:'one'},{...trip,possessionId:'two',recovered:true},{...trip,voided:true}]});
 const anchors={1:{id:'one',at:0}};
 assert.deepEqual(timeline(plays,100,{anchors}).map(p=>p.at),[0,null]);
 assert.deepEqual(timeline(plays,100,{anchors,pins:{two:20}}).map(p=>p.at),[0,20]);
 assert.equal(selectPlays(plays,{player:'0/00',group:'Makes'}).length,2);
});

import {reelFor} from './film-data.js';
test('Film list groups nearby actions only within one period, orders pins and skips missing footage',()=>{
 const rows=[{period:1,at:12},{period:1,at:10},{period:1,at:null},{period:2,at:13},{period:2,at:20}];
 assert.deepEqual(reelFor(rows).map(({first,last})=>[first.at,last.at]),[[10,12],[13,13],[20,20]]);
});

test('coach searches lead to permitted film, setup and training tools',()=>{
 const school={...p,teams:['Varsity']};
 const find=(uid,query)=>destinations(school,uid,true).filter(([label,,,hints])=>
  query.split(' ').every(word=>(label+' '+hints).toLowerCase().includes(word))).map(d=>d[1]);
 assert.ok(find('head','import schedule').includes('onboard'));
 assert.ok(find('head','pair ipad').includes('nav'));
 assert.deepEqual(find('stat','video'),['all-finals','lessons']);
 assert.deepEqual(find('viewer','film'),[]);
 assert.deepEqual(find('stat','season setup'),[]);
 assert.ok(find('viewer','help').includes('walkthrough'));
 assert.deepEqual(find('former','settings'),[]);
});

import {drillState,searchLessons,setupSteps} from './coach-help.js';
import {clips,lessons} from './coach-lessons.js';

test('practice game teaches undo, substitution, sync and finish without touching a real board',()=>{
 const expected=[['#4 Reed','Make 2 PT'],['Undo last'],['#4 Reed','Make 3 PT'],['#12 Lee','Defensive rebounds'],['#23 Ellis','Personal fouls'],['Quick sub','Out #23 Ellis','In #15 Park'],['Reconnect'],['Box score'],['Game settings','Post final']];
 expected.forEach((actions,step)=>actions.forEach((act,part)=>{
  const state=drillState(step,part);
  assert.equal(state.target,act);
  assert.ok(state.choices.includes(act));
  assert.equal(state.score,[0,2,0,3,3,3,3,3,3][step]);
 }));
 assert.equal(drillState(9,0).done,true);
 assert.equal(drillState(0,0).score,0);
});
test('lesson chapters use unique local videos and searchable coach language',()=>{
 assert.equal(clips.length,9);
 assert.equal(new Set(clips.map(([file])=>file)).size,9);
 assert.equal(searchLessons('').length,54);
 for(const [i,[file]] of clips.entries()){
  assert.match(file,/^coach-[1-9]\.mp4$/);
  const rows=lessons.filter(([index])=>index===i);
  assert.equal(rows[0][1],0);
  assert.ok(rows.every(([,time],k)=>!k||time>rows[k-1][1]));
 }
 for(const [query,target] of [['How do I upload my roster?', 'Set up your season'],['connect my second iPad','Pair the manager iPad'],['fix the score','Correct a mistake'],['subs','Make a substitution'],['WiFi','Handle lost Wi-Fi'],['pairing','Pair the manager iPad'],['undo','Correct a mistake'],['Excel','Bring in your documents']])
  assert.ok(searchLessons(query).some(r=>r[2]===target),query);
 assert.deepEqual(searchLessons('nosuchlesson'),[]);
});
test('start steps never offer team creation or imports to assistants',()=>{
 const links=ctx=>setupSteps(ctx).map(step=>step[2]).filter(Boolean);
 assert.deepEqual(links({}),[]);
 assert.deepEqual(links({member:true,owner:true}),['team','pilot']);
 assert.deepEqual(links({member:true,teams:true,games:true}),['nav','walkthrough','pilot']);
 assert.deepEqual(links({member:true,owner:true,teams:true}),['onboard','nav','pilot']);
});

import {toolWords} from './launch.js';
import {questions} from './coach-help.js';
test('plain questions find permitted tools and never introduce extra staff actions',()=>{
 const p={owner:'head',members:['head','staff'],staff:{staff:{}} ,teams:['Varsity']};
 function find(query,uid='head'){
  const terms=toolWords(query);
  return destinations(p,uid,true).filter(([label,,,hints])=>terms.length&&terms.every(t=>(label+' '+hints).toLowerCase().includes(t))).map(([label])=>label);
 }
 for(const [q,title] of [['How do I upload my roster?', 'Season setup'],['Where is my Coach Board?', 'Settings'],['Can I connect a second iPad?', 'Settings'],['How do I check Wi-Fi?', 'Device checks'],['bigger buttons','Coach help'],['Where do I change my password?', 'Account & privacy'],['back up my data','Backup & recovery']]){
  assert.ok(find(q).includes(title),q);
 }
 assert.deepEqual(find('upload my roster','staff'),[]);
 assert.deepEqual(find('where is my'),[]);
 assert.ok(questions.some(([q,a])=>q.includes('Wi-Fi')&&a.includes('Synced')));
 assert.ok(searchLessons('what if my internet drops').some(r=>r[2]==='Handle lost Wi-Fi'));
});

import {gameAction} from './workspace.js';
import {gameFilter,searchGames,matchupTime} from './launch.js';
test('search and game cards agree about who can open each game',()=>{
 assert.deepEqual(gameAction({},true),['Start / resume','track']);
 assert.deepEqual(gameAction({},false),['Watch live','watch']);
 assert.equal(gameAction({us:0},false),null);
 assert.deepEqual(gameAction({us:0},true),['Game report','report']);
 for(const results of [true,false]){
  assert.deepEqual(gameAction({crew:{}},results),['Shared stats','shared']);
  assert.deepEqual(gameAction({crew:{},us:0},results),['Box score','shared']);
 }
 const program={...p,teams:['Varsity']};
 const actions=uid=>destinations(program,uid,true).map(row=>row[1]);
 for(const action of ['game','coach-board']){
  assert.ok(actions('head').includes(action));
  assert.ok(!actions('viewer').includes(action));
 }
});
test('date searches use the schedule day, including leap days and year boundaries',()=>{
 const matches=(q,day='2028-02-29')=>gameFilter(q,'2028-03-01')({day,team:'JV',opponent:'Comets'});
 for(const q of ['Yesterday JV','Feb 29, 2028','February 29','2/29','02/29/28 Comets','2/29/2028'])assert.ok(matches(q),q);
 for(const q of ['2/2','Feb 2','2/29/27','tomorrow'])assert.ok(!matches(q),q);
 assert.ok(gameFilter('tomorrow','2026-12-31')({day:'2027-01-01'}));
});

test('games on one date show tip time and keep untimed games after scheduled tips',()=>{
 const day='2027-01-03';
 const rows=['','19:30','16:00'].map((time,i)=>({day,time,id:String(i)}));
 assert.deepEqual(searchGames(rows,'1/3',day).map(matchupTime),['Jan 3, 2027 · 4:00 PM','Jan 3, 2027 · 7:30 PM','Jan 3, 2027']);
});

import {creditSummary,floorAt} from './correction.js';
import {breakRows,foulWatch,paperCheck} from './game-break.js';
test('earlier credit review uses the original five and ignores removed plays and non-player events',()=>{
 const plays=[
  {kind:'sub',five:['00','0','2','3','4']},
  {kind:'fg',made:true,value:3},
  {kind:'sub',out:'00',player:'5'},
  {kind:'sub',out:'2',player:'6',void:true},
  {kind:'teamFoul'},{kind:'timeout'},{kind:'dreb'},
  {kind:'ft',made:true,value:1,void:true},
  {kind:'fg',side:1,made:false,value:2}
 ].map((e,i)=>({id:String(i),time:i,period:1,player:'',side:0,...e}));
 const state=summarize(plays);
 assert.deepEqual(floorAt(state.log,'1',0),['00','0','2','3','4']);
 assert.deepEqual(floorAt(state.log,'6',0),['0','2','3','4','5']);
 assert.deepEqual(floorAt(state.log,'6',1),[]);
 assert.deepEqual(creditSummary(state.log),[{count:2,points:3},{count:1,points:0}]);
 assert.deepEqual(logSlice(state,'No jersey','lead',false).map(e=>e.id),['8','6','1']);
 plays[1]=corrected(plays[1],{player:'00',side:0,made:true,value:3},'lead');
 const fixed=summarize(plays);
 assert.equal(fixed.teams[0].total.pts,3);
 assert.equal(fixed.teams[0].players.get('00').pts,3);
 assert.deepEqual(creditSummary(fixed.log)[0],{count:1,points:0});
});
test('period and whole-game comparisons keep foul watch cumulative through overtime',()=>{
 const state=summarize([
  {kind:'sub',five:['00','0','2','3','4']},
  ...Array.from({length:4},()=>({kind:'foul',player:'00'})),
  {kind:'foul',player:'0',void:true},
  {kind:'fg',made:true,value:3},
  {kind:'period',period:5},{kind:'teamFoul',period:5},
  {kind:'ft',made:true,value:1,side:1,period:5},
  {kind:'oreb',period:5},{kind:'dreb',period:5}
 ].map((e,time)=>({time,side:0,period:1,...e})));
 const read=(period,key)=>breakRows(state,period).find(r=>r[0]===key).slice(1);
 assert.deepEqual(read(true,'Points'),[0,1]);
 assert.deepEqual(read(false,'Points'),[3,1]);
 assert.deepEqual(read(true,'Team fouls'),[1,0]);
 assert.deepEqual(read(false,'Team fouls'),[5,0]);
 assert.deepEqual(read(true,'Rebounds'),[2,0]);
 assert.deepEqual(read(true,'Field goals'),['0 / 0','0 / 0']);
 assert.deepEqual(foulWatch(state.teams[0]),['#00 · 4 fouls (on court)']);
});
test('optional paper checks never accept one missing score or a reversed result',()=>{
 const compare=pair=>paperCheck(pair,[0,101],['Comets','Owls']);
 assert.ok(compare(['','']).ok);
 assert.ok(compare(['0','101']).ok);
 for(const pair of [['','101'],['0',''],['101','0'],['0','100'],['0','1e2'],['0','-1']])assert.equal(compare(pair).ok,false);
 assert.match(compare(['0','100']).text,/Owls · Book 100 \/ CoachSense 101/);
});
