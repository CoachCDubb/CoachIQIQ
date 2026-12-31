import test from 'node:test';
import assert from 'node:assert/strict';
import {summarize} from './shared-data.js';
import {gameCheck,pendingSummary} from './game-check.js';
import {rotation} from './rotation.js';
import {archiveDamaged,restoreWrites,projectedEvents,disposition} from './outbox.js';
import {sharedData} from './shared-recap.js';
import {sharedFinal,combine,profiles,snapshot} from './growth.js';
import {seasonShots} from './shot-data.js';
import {evaluate} from './objectives.js';

const id=n=>String(n).padStart(36,'0');
const game={id:'sim',team:'West',opponent:'East',day:'2027-02-04',crew:{version:1,fg:'lead',ft:'lead',spot:'map',
 goals:[{label:'Stops',metric:'Execution %',direction:'At least',target:70},{label:'Score',metric:'Points scored',direction:'At least',target:50}]}};
const shot={id:id(1),by:'lead',time:100,side:0,kind:'fg',value:2,made:true,period:1,player:'00',void:false};
const write=(entry,undo=false)=>({entry,undo,id:entry.id+(undo?'-undo':''),version:1});

// Scorekeeper's ledger built independently of the application's reducers.
function simulate(seed,periods,minutes,season){
 let serial=0,time=1000,period=1;
 function random(n){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return Math.floor(seed*n/4294967296);
 }
 const log=[];
 function play(by,kind,side,player,extra={}){
  const e={id:id(++serial),time:time++,by,kind,period,side,player,void:false,...extra};
  log.push(e);return e;
 }
 const book=[0,1].map(()=>({score:0,periods:{},players:{},fg:0,fga:0,ft:0,fta:0,reb:0,fouls:0}));
 let yes=0,answers=0,mapped=0,elapsed=0;
 const five=['00','0','2','3','4'];
 for(;period<=periods;period++){
  if(period>1)play('lead','period',0,'');
  const seconds=(period>4?5:minutes)*60;
  play('lead','clock',0,'',{action:'length',seconds});
  for(const side of [0,1])play('subs','sub',side,'',{five});
  const start=time;
  play('lead','clock',0,'',{action:'start'});
  // Paired scoring sequences guarantee a tie after regulation and again
  // before double overtime. The deciding period uses independent attempts.
  const tied=periods>4&&period<periods;
  const trips=period>4?20:40;
  let previousShot,previousFree;
  for(let k=0;k<trips;k++){
   time=start+(k+1)*Math.floor(seconds*1000/(trips+2));
   const side=k%2,t=book[side];
   if(k===20)for(const s of [0,1])play('subs','sub',s,'5',{out:'4'});
   const jersey=random(10)?(k<20?five:['00','0','2','3','5'])[random(5)]:'';
   if(!tied||!side)previousShot={made:random(100)<47,value:random(3)?2:3};
   const {made,value}=previousShot;
   if(k%11===0)play('lead','fg',side,jersey,{made:true,value:3,void:true});
   const attempt=play('lead','fg',side,jersey,{value,made});
   t.fga++;if(made)t.fg++;
   if(k%7){
    play('map','spot',side,'',{shot:attempt.id,x:random(101),y:random(101)});mapped++;
   }
   if(!made){
    const rebound=random(4)?1-side:side;
    play('glass',rebound===side?'oreb':'dreb',rebound,'2');book[rebound].reb++;
   }else if(k%3)play('stats','ast',side,'3');
   let pts=made?value:0;
   if(tied?k%10<2:k%5===0){
    play('glass','foul',1-side,'0');book[1-side].fouls++;
    if(!tied||!side)previousFree=[random(100)<73,random(100)<73];
    for(const good of previousFree){
     play('lead','ft',side,jersey,{made:good,value:1});
     t.fta++;if(good){t.ft++;pts++;}
    }
   }
   if(pts){
    t.score+=pts;t.periods[period]=(t.periods[period]||0)+pts;
    if(jersey)t.players[jersey]=(t.players[jersey]||0)+pts;
   }
   if(side===1){
    const answer=['Yes','No','N/A'][random(3)];
    play('coach','goal0',0,'',{answer});
    if(answer!=='N/A'){answers++;if(answer==='Yes')yes++;}
   }
  }
  if(tied)assert.equal(book[0].score,book[1].score);
  if(period===periods&&book[0].score===book[1].score){
   play('lead','ft',0,'00',{made:true,value:1});
   const t=book[0];t.fta++;t.ft++;t.score++;t.periods[period]=(t.periods[period]||0)+1;
   t.players['00']=(t.players['00']||0)+1;
  }
  time=start+seconds*1000;elapsed+=seconds*1000;
  play('lead','clock',0,'',{action:'pause'});
 }
 // Replay station bursts in different orders with repeated delivery of the same IDs.
 const events={};
 for(const e of [...log].reverse().concat(log.slice(0,50)))events[e.id]=e;
 const state=summarize(events),audit=gameCheck(state,game.crew);
 assert.deepEqual(audit.issues,[]);
 assert.equal(state.log.length,serial);
 assert.equal(state.period,periods);
 assert.equal(audit.running,false);
 const timing=rotation(state.log,time);
 assert.equal(timing.elapsed,elapsed);
 for(const [side,expected] of book.entries()){
  const {total,players,periods:actual}=state.teams[side];
  assert.equal(total.pts,expected.score);
  assert.deepEqual(actual,expected.periods);
  for(const key of ['fg','ft','fga','fta'])assert.equal(total[key],expected[key]);
  assert.equal(total.oreb+total.dreb,expected.reb);
  assert.equal(total.foul,expected.fouls);
  assert.deepEqual(Object.fromEntries([...players].filter(([,p])=>p.pts).map(([j,p])=>[j,p.pts])),expected.players);
  const floor=[...timing.teams[side].players.values()];
  assert.equal(floor.reduce((n,p)=>n+p.ms,0),elapsed*5);
  assert.equal(floor.reduce((n,p)=>n+p.net,0),5*(expected.score-book[1-side].score));
 }
 const grades=evaluate(game.crew,state);
 assert.equal(grades[0].value,Math.round(10000*yes/answers)/100);
 assert.equal(grades[1].value,book[0].score);
 const final={...game,us:book[0].score,them:book[1].score,revision:serial};
 const recap=sharedData(final,state);
 assert.equal(recap.events.reduce((n,e)=>n+e.points,0),final.us+final.them);
 const board=sharedFinal(final,{revision:serial,events});
 const rows=combine([final],[],new Map([[game.id,board]]));
 season.push({line:rows[0],book});
 const shots=seasonShots(rows);
 assert.equal(shots.filter(s=>s.spot).length,mapped);
 assert.equal(shots.length,Math.min(4,periods)*40+Math.max(0,periods-4)*20);
 return serial;
}
for(const [periods,minutes] of [[2,20],[4,8],[4,10],[4,12],[5,8],[6,10]]){
 test('six-station full game · '+periods+' periods · '+minutes+' minute regulation periods',t=>{
  let count=0;
  const season=[];
  for(let seed=1;seed<=10;seed++)count+=simulate(seed,periods,minutes,season);
  const rows=season.map(g=>g.line),summary=snapshot(rows);
  const wins=season.filter(g=>g.book[0].score>g.book[1].score).length;
  assert.equal(summary.covered,10);
  assert.equal(summary.record,wins+'–'+(10-wins));
  for(const side of [0,1]){
   const expected=season.reduce((n,g)=>n+g.book[side].score,0);
   assert.equal((side?summary.their:summary.our).pts,expected);
   assert.equal(side?summary.allowed:summary.scored,expected/10);
  }
  const credits={};
  for(const {book} of season)for(const [jersey,pts] of Object.entries(book[0].players))
   credits[jersey]=(credits[jersey]||0)+pts;
  const actual={};
  for(const {rows:games} of profiles(rows)){
   const pts=games.reduce((n,g)=>n+g.pts,0);
   if(pts)actual[games[0].jersey]=pts;
  }
  assert.deepEqual(actual,credits);
  t.diagnostic('10 games · '+count+' unique events');
 });
}
test('reopening preserves a lead correction of another operator and isolates damaged storage',()=>{
 const prefix='scoped:',undo=write({...shot,by:'other'},true);
 const storage={unrelated:'x',[prefix+'bad']:'{',[prefix+undo.id]:JSON.stringify(undo),[prefix+shot.id]:JSON.stringify(write(shot))};
 Object.defineProperty(storage,'getItem',{value:k=>storage[k]});
 const {queue,unreadable}=restoreWrites(storage,prefix,'lead');
 assert.equal(unreadable,1);assert.equal(queue.size,2);
 assert.equal(disposition(undo,{[shot.id]:undo.entry},game),'send');
 assert.equal(disposition(undo,{[shot.id]:{...undo.entry,void:true}},game),'confirmed');
 assert.equal(disposition(undo,{},game),'review');
 assert.match(pendingSummary(game,[undo]),/Undo.*#00/);
});
test('rejected writes do not remove unrelated pending stats, and assignment changes quarantine old entries',()=>{
 const a=write(shot),b=write({...shot,id:id(2),value:3});
 const source={data:{events:{}},pending:[a,b],rejected:new Set([b.id])};
 const points=g=>summarize(projectedEvents(source,g)).teams[0].total.pts;
 assert.equal(points(game),2);
 assert.equal(points({...game,crew:{version:2}}),0);
 assert.equal(points({...game,us:0}),0);
 source.data.events[a.id]=shot;
 assert.equal(points(game),2);
 assert.equal(disposition(a,source.data.events,game),'confirmed');
});
test('reconciliation distinguishes missing credits from conflicting totals and orphan periods',()=>{
 const state=summarize([{...shot,player:''}]);
 const check=()=>gameCheck(state,game.crew);
 assert.equal(check().sides[0].teamOnly,2);assert.deepEqual(check().issues,[]);
 state.teams[0].total.pts++;
 assert.ok(check().issues.length);
 assert.ok(gameCheck(summarize([{...shot,period:2}]),game.crew).issues.length);
});
test('matching keys with different stats never acknowledge an entry or undo',()=>{
 const conflict={[shot.id]:{...shot,value:3,void:true}};
 for(const undo of [true,false])assert.equal(disposition(write(shot,undo),conflict,game),'review');
 const reordered=Object.fromEntries(Object.entries(shot).reverse());
 assert.equal(disposition(write(shot),{[shot.id]:{...reordered,void:true}},game),'confirmed');
});
test('damaged plays can only leave the queue after a verified copy',()=>{
 const data=new Map([['bad','{'],['changed','new']]);
 const damaged=new Map([['bad','{'],['changed','old']]);
 const storage={getItem:k=>data.get(k),removeItem:k=>data.delete(k),setItem(){throw Error('full');}};
 assert.throws(()=>archiveDamaged(storage,damaged),/full/);
 assert.equal(data.get('bad'),'{');
 storage.setItem=(k,v)=>data.set(k,v);
 archiveDamaged(storage,damaged);
 assert.equal(data.get('changed'),'new');
 assert.equal(damaged.size,1);
 assert.ok(!data.has('bad'));
 assert.ok([...data].some(([k,v])=>k.startsWith('review:bad:')&&v==='{'));
});

import {stationStatus} from './station-check.js';
test('station confirmation needs a matching server revision, plan and clean online queue',()=>{
 const source={data:{revision:10},pending:[]};
 const proof={plan:2,revision:10};
 const status=(change={},online=true,stamp=proof)=>stationStatus({...source,...change},online,2,stamp);
 assert.equal(status(),'Server confirmed');
 assert.equal(status({},true,null),'Run a server check');
 assert.equal(status({},false),'Offline');
 assert.equal(status({cached:true}),'Waiting for live board');
 assert.equal(status({pending:[shot]}),'Waiting for uploads');
 assert.equal(status({busy:1}),'Waiting for uploads');
 assert.equal(status({failed:true}),'Review sync warnings');
 assert.equal(status({data:{revision:11}}),'Board changed');
 assert.equal(status({},true,{...proof,plan:3}),'Assignments changed');
});
test('damaged offline values cannot inflate a score or break a lineup on reload',()=>{
 const storage={getItem(k){return this[k];}};
 const bad=[{kind:'bogus'},{value:4},{made:'false'},{period:0},{time:-1},{player:'A'},
  {kind:'sub',five:['1','1','2','3','4'],value:undefined,made:undefined}];
 bad.forEach((patch,i)=>{const item=write({...shot,id:id(i),...patch});storage['p:'+item.id]=JSON.stringify(item);});
 const result=restoreWrites(storage,'p:','lead');
 assert.equal(result.unreadable,bad.length);assert.equal(result.queue.size,0);
});
test('balanced scores cannot conceal incorrect non-scoring player credits',()=>{
 for(const kind of ['oreb','dreb','foul','ast','stl','blk','to','charge','loose','deflection','paint']){
  const state=summarize(['0','00'].map((player,i)=>({id:id(i),kind,player,side:0,period:1,time:i})));
  assert.deepEqual(gameCheck(state,{}).issues,[]);
  state.teams[0].players.get('0')[kind]--;
  state.teams[0].players.get('00')[kind]++;
  assert.equal(gameCheck(state,{}).issues.length,2);
 }
});

import {locationQueueKey} from './bench.js';
test('shot queue refreshes when a correction retains the original attempt ID',()=>{
 const key=s=>locationQueueKey(1,false,[s]);
 assert.equal(key(shot),key({...shot}));
 for(const patch of [{side:1},{player:'4'},{made:false},{value:3},{edits:[{}]}])
  assert.notEqual(key(shot),key({...shot,...patch}));
});

import {localClear} from './outbox.js';
import {grantMap,split} from './shared-data.js';
test('another tab can block a false clean check until its durable play is confirmed',()=>{
 const storage={getItem(k){return this[k];},['p:'+shot.id]:JSON.stringify(write(shot))};
 assert.equal(localClear(storage,'p:','lead',{},game),false);
 assert.equal(localClear(storage,'other:','lead',{},game),true);
 assert.equal(localClear(storage,'p:','lead',{[shot.id]:shot},game),true);
 assert.equal(localClear(storage,'p:','lead',{[shot.id]:{...shot,value:3}},game),false);
 storage['p:bad']='{';
 assert.equal(localClear(storage,'p:','lead',{[shot.id]:shot},game),false);
});
for(const count of [1,2,3,5]){
 test(count+' stations · cold reload with lost ACKs and repeated delivery across four periods',()=>{
  const crew=grantMap(split(Array.from({length:count},(_,i)=>({user:'staff'+i,role:i?'stats':'scorer'}))),1);
  const match={...game,crew},events={},stores=new Map();
  const keys=['fg','ft','oreb','dreb','ast','to','foul','teamFoul','stl','blk','deflection','charge','loose','paint'];
  let serial=0;
  for(let period=1;period<=4;period++){
   if(period>1)events[id(++serial)]={kind:'period',period,id:id(serial),time:serial,side:0};
   for(let trip=0;trip<12;trip++){
    let basket;
    for(const kind of [...keys,'spot']){
     const uid=crew[kind];
     assert.ok(uid);
     if(!stores.has(uid))stores.set(uid,{getItem(k){return this[k];}});
     const e={kind,id:id(++serial),time:serial,period,by:uid,player:String(trip),side:trip%2,void:false};
     if(kind==='fg'){basket=e;Object.assign(e,{value:trip%2?2:3,made:true});}
     if(kind==='ft')Object.assign(e,{value:1,made:trip<8});
     if(kind==='spot')Object.assign(e,{shot:basket.id,x:20,y:60,player:''});
     if(kind==='teamFoul')e.player='';
     stores.get(uid)['pending:'+e.id]=JSON.stringify(write(e));
     if(serial%3===0)events[e.id]=e;
    }
   }
   for(const [uid,store] of [...stores].reverse()){
    const {queue,unreadable}=restoreWrites(store,'pending:',uid);
    assert.equal(unreadable,0);
    for(const item of [...queue.values()].reverse()){
     if(disposition(item,events,match)==='send')events[item.id]=item.entry;
     assert.equal(disposition(item,events,match),'confirmed');
    }
    assert.ok(localClear(store,'pending:',uid,events,match));
   }
   const state=summarize(events);
   assert.equal(state.log.length,serial);assert.equal(state.spots.size,period*12);
   assert.deepEqual(gameCheck(state,crew).issues,[]);
   for(const [side,team] of state.teams.entries()){
    assert.equal(team.total.pts,period*(side?16:22));
    for(const k of keys.slice(2))assert.equal(team.total[k],6*period);
   }
  }
 });
}

test('a server match cannot turn failed local saving green',()=>{
 const source={pending:[],data:{revision:8}},proof={plan:1,revision:8};
 assert.equal(stationStatus(source,true,1,proof,false),'Check local saving');
 assert.equal(stationStatus(source,true,1,proof,true),'Server confirmed');
});

import {comparisonTags} from './court-status.js';
test('comparison markers distinguish programs, games, browser storage and observed totals',async()=>{
 const storage=()=>({getItem(k){return this[k]},setItem(k,v){this[k]=v}});
 const lead=storage(),other=storage();
 const tags=(s=lead,program='program',game='game',period=1,pts=0)=>
  comparisonTags(s,program,game,{period,teams:[{total:{pts}},{total:{pts:1}}]},'https://example.org');
 const a=await tags(),b=await tags(other);
 assert.deepEqual(a,await tags());
 assert.equal(a.board,b.board);
 assert.equal(a.display,b.display);
 assert.notEqual(a.browser,b.browser);
 assert.notEqual(a.browser,(await tags(lead,'other')).browser);
 assert.notEqual(a.board,(await tags(lead,'program','other')).board);
 assert.notEqual(a.display,(await tags(lead,'program','game',2)).display);
 assert.notEqual(a.display,(await tags(lead,'program','game',1,2)).display);
 for(const value of Object.values(a))assert.match(value,/^[0-9a-f]{32}$/);
 await assert.rejects(tags({getItem(){return null},setItem(){}}));
 assert.equal(stationStatus({data:{revision:1},pending:[]},true,1,{plan:1,revision:1,final:true}),'Game already posted');
});

import {footballLinks,programBar,firstVisit} from './coach-shell.js';
test('coach shortcuts respect sport, membership and current staff rights',()=>{
 const p={sport:'football',owner:'a',teams:['Varsity'],members:['a','b'],staff:{b:{role:'Read only'}}};
 const labels=uid=>footballLinks(p,uid).map(row=>row[0]);
 assert.deepEqual(labels('stranger'),[]);
 assert.ok(labels('a').includes('Playbook'));
 assert.ok(labels('a').includes('Import schedule'));
 assert.ok(labels('b').includes('Schedule'));
 for(const label of ['Playbook','Depth chart','Roster','Import schedule','Branding & rules'])assert.ok(!labels('b').includes(label));
 p.members.pop();
 assert.deepEqual(labels('b'),[]);
 assert.deepEqual(footballLinks({...p,sport:'basketball'},'a'),[]);
});
test('program entry gives staff a separate path and one create action',()=>{
 const btn=(label,action)=>'['+action+']';
 assert.equal(firstVisit(btn).split('[new]').length,2);
 assert.match(firstVisit(btn),/invitation link/);
 assert.match(programBar('',btn),/Switch program/);
 assert.match(programBar('',btn),/Find game or tool/);
});
