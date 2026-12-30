import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,finishPossession,finishGame} from '../offline-app/dist/model.js';
import {aggregate} from '../offline-app/dist/season.js';
import {analysisHTML} from './season-view.js';
import {candidates,seasonGame,selection,loadFinals,practiceNotes,playerWindow} from './season-data.js';

function fixture(day,jersey='00',name='Sam'){
 const m={id:String(day),day:'2026-12-'+String(day).padStart(2,'0'),team:'Varsity',opponent:'East',site:'Away',us:3,them:2};
 const g=createGame({...m,gameDate:m.day,ourRoster:[{jersey,name}]},{season:'Winter'});
 g.draft.jersey=jersey;
 finishPossession(g,3,false,null,{x:20,y:280});
 finishPossession(g,2);
 finishGame(g,3,2);
 const saved={source:g.id,sport:'basketball',revision:5,payload:JSON.stringify({...g,revision:5,transferLocked:true})};
 return {m,saved,game:seasonGame(saved,m)};
}
const state={team:'Varsity',season:'Winter',tab:'Trends',limit:'5'};
test('only selected team finals in the inclusive range are fetched, newest first',()=>{
 const {m}=fixture(2);
 const rows=[m,{...m,team:'JV'},{...m,us:null},fixture(1).m,fixture(3).m,fixture(4).m];
 assert.deepEqual(candidates(rows,'Varsity',m.day,'2026-12-03').map(x=>x.id),['3','2']);
});
test('season, team and venue stay separate and last five comparisons do not overlap',()=>{
 const list=Array.from({length:11},(_,i)=>fixture(11-i).game);
 const sample=[{...list[0],season:'Fall'},{...list[0],team:'JV'},...list];
 const {games,previous,recent,prior}=selection(sample,state);
 assert.deepEqual(games,list.slice(0,5));
 assert.deepEqual(previous,list.slice(5,10));
 assert.deepEqual(recent,games);
 assert.deepEqual(prior,previous);
 assert.equal(selection(sample,{...state,venue:'Home'}).games.length,0);
 const data=aggregate(games);
 assert.deepEqual([data.attack,data.defense,data.record],['3.00','2.00','5–0']);
 assert.equal(playerWindow(games,'#00 · Sam')[0],15);
});
test('player credits preserve jersey zeros, separate reassigned numbers and escape labels',()=>{
 const games=[fixture(3).game,fixture(2,'0').game,fixture(1,'00','<img src=x>').game];
 assert.equal(aggregate(games).players.size,3);
 const html=analysisHTML(games,{...state,tab:'Players',player:'#00 · Sam'});
 assert.match(html,/&lt;img src=x&gt;/);
 assert.doesNotMatch(html,/<img src=x>/);
 assert.match(html,/Recent credits/);
 assert.match(html,/<svg/);
});
test('partial reads, duplicate source and score edits are explicit',async()=>{
 const {m,saved}=fixture(1);
 const rows=[{...m,us:1},m,m,m,m];
 const responses=[saved,saved,undefined,{...saved,source:'bad'},null];
 const result=await loadFinals(rows,async()=>{
  const next=responses.shift();
  if(next===null)throw Error('offline');
  return next;
 },()=>true,()=>{});
 assert.equal(result.games.length,1);
 assert.equal(result.issues.length,5);
 const totals=aggregate(result.games);
 assert.equal(totals.record,'0–1');
 assert.equal(totals.attack,'3.00');
});
test('access denial aborts the report and cancellation stops the next batch',async()=>{
 const {m,saved}=fixture(1);
 await assert.rejects(loadFinals([m],async()=>{throw {code:'permission-denied'};},()=>true,()=>{}),{code:'permission-denied'});
 let calls=0;
 const result=await loadFinals(Array(10).fill(m),async()=>{calls++;return saved;},()=>calls<4,()=>{});
 assert.equal(calls,4);
 assert.equal(result,undefined);
});
test('coaching suggestions need repeated comparable evidence without tracking gaps',()=>{
 const games=[1,2,3].map(day=>fixture(day).game);
 assert.deepEqual(practiceNotes(games),[]);
 for(const game of games)game.possessions.forEach(p=>p.transition=true);
 assert.deepEqual(practiceNotes(games.slice(0,2)),[]);
 assert.equal(practiceNotes(games)[0].count,3);
 games[0].trackingGaps=[{resolved:false}];
 assert.deepEqual(practiceNotes(games),[]);
});

import {sharedFinal,combine,comparison,snapshot,profiles,rates,runs,milestone,scoringPatterns} from './growth.js';
test('combined finals use schedule totals once, reject stale boards and exclude voids and score-only player games',async()=>{
 const {game,m}=fixture(1);
 const match={...m,id:'shared',revision:4,crew:{roster:[{jersey:'00',name:'Sam'}]}};
 const events=[
  {kind:'fg',made:true,value:3,player:'00'},{kind:'fg',made:true,value:2,player:'0',void:true},
  {kind:'fg',made:true,value:2,side:1},{kind:'ast',player:'0'}
 ].map((e,i)=>({id:String(i),time:i,period:1,side:0,...e}));
 const board={revision:4,events};
 assert.throws(()=>sharedFinal(match,{...board,revision:3}));
 const {boards}=await loadFinals([match],async()=>assert.fail(),()=>true,()=>{},async()=>board);
 const rows=combine([match,m,{...m,id:'manual',us:0}],[game],boards,'program');
 assert.equal(snapshot(rows).record,'2–1');
 assert.equal(snapshot(rows).covered,2);
 const players=profiles(rows);
 assert.equal(players.length,2);
 assert.equal(players.find(p=>p.label==='#00 Sam').rows.length,2);
 assert.equal(players.find(p=>p.label==='#0').rows[0].pts,0);
 assert.equal(rows[2].source,'Score only');
 assert.equal(runs(rows).current,'W2');
});
test('mismatched finals stay in record and out of shooting comparisons',()=>{
 const {game,m}=fixture(1);
 const rows=combine([{...m,us:1}],[game],new Map());
 assert.equal(snapshot(rows).covered,0);
 assert.equal(snapshot(rows).record,'0–1');
 assert.equal(comparison(profiles(rows)[0].rows,3,true).groups[0].length,0);
});
test('development pools attempts, requires two distinct windows and suppresses tiny samples',()=>{
 const row=profiles(combine([fixture(1).m],[fixture(1).game],new Map()))[0].rows[0];
 const rows=[1,5,6,1,2,1].map((fg,i)=>({...row,fg,fga:i%3?6:1,three:0,threes:0}));
 const c=comparison(rows,3,true);
 assert.equal(rates(c.samples[0]).fg,12/13);
 assert.equal(c.changes.length,1);
 assert.equal(c.changes[0][3],4/13);
 assert.equal(comparison(rows.slice(0,5),3,true).changes.length,0);
 assert.equal(comparison(Array(6).fill(row),3,true).changes.length,0);
});
test('a player goal skips partial games and measures streaks and separate windows',()=>{
 const list=[2,3,1,0,0,1,4].map((dreb,i)=>({dreb,oreb:1,partial:i===2}));
 const m=milestone(list,'reb',3,3);
 assert.equal(m.streak,2);
 assert.equal(m.all.count,6);
 assert.equal(m.latest.hits,2);
 assert.equal(m.prior.hits,1);
 assert.equal(milestone(list,'reb',0,3),null);
});
test('category margins reconcile to the tracked final and split wins from losses',()=>{
 const {game,m}=fixture(2);
 const r=combine([m],[game],new Map())[0];
 const patterns=scoringPatterns([r,{...r,teams:null}]);
 assert.equal(patterns.reduce((n,p)=>n+p.average,0),1);
 assert.equal(patterns[1].wins,3);
 assert.equal(patterns[1].losses,null);
});
test('a rebound-only game stays with the linked player when a jersey changes',()=>{
 const id='12345678-1234-1234-1234-123456789012';
 const games=[fixture(2),fixture(1,'2')];
 for(const {game} of games){
  game.rosterProgram='p';
  game.ourRoster[0].playerId=id;
 }
 games[0].game.possessions=[{teamSide:'offense',playEvents:[{type:'offensiveRebound',jersey:'00'}],points:0}];
 const players=profiles(combine(games.map(x=>x.m),games.map(x=>x.game),new Map(),'p'));
 assert.equal(players.length,1);
 assert.equal(players[0].rows[0].oreb,1);
 assert.equal(players[0].rows[1].pts,3);
});
test('recent playmaking compares supported per-game credits and ignores missing categories',()=>{
 const base=profiles(combine([fixture(1).m],[fixture(1).game],new Map()))[0].rows[0];
 const c=comparison([5,5,5,2,2,2].map((ast,i)=>({...base,ast,stl:i<3?3:0})),3,true);
 assert.deepEqual(c.changes,[['Assists',3,'per game',2,5]]);
});

import {seasonShots,trackerShots,boardShots,shotReport} from './shot-data.js';
test('only complete scores feed the court, with credited players and unlocated attempts preserved',()=>{
 const {m,game}=fixture(1);
 const all=combine([m,{...m,id:'manual'}],[game],new Map());
 const shots=seasonShots(all);
 assert.equal(shots.length,2);
 const us=shotReport(shots,{key:profiles(all)[0].key,period:1,game:0});
 assert.equal(us.points,3);
 assert.equal(us.mapped.length,1);
 assert.equal(us.areas[0].label,'Above break 3');
 const them=shotReport(shots,{side:1});
 assert.equal(them.points,2);
 assert.equal(them.mapped.length,0);
 assert.equal(seasonShots(combine([{...m,us:7}],[game],new Map())).length,0);
});
test('iPad locations scale to the tracker court and ignore erased attempts, erased locations and free throws',()=>{
 const events=[
  {kind:'fg',value:3,made:true,player:'00'},
  {kind:'spot',shot:'0',x:0,y:10},
  {kind:'fg',value:2,made:false,player:'0'},
  {kind:'spot',shot:'2',x:50,y:25,void:true},
  {kind:'fg',value:2,made:true,void:true},
  {kind:'ft',value:1,made:true}
 ].map((e,i)=>({id:String(i),time:i,side:0,period:2,...e}));
 const board=sharedFinal({revision:6,crew:{}},{revision:6,events});
 assert.equal(board.shots.length,2);
 const area=shotReport(board.shots,{zone:'Left corner 3',value:3});
 assert.equal(area.points,3);
 assert.deepEqual(area.selected[0].spot,{x:0,y:42});
 assert.equal(area.selected[0].jersey,'00');
 assert.equal(shotReport(board.shots,{value:2}).mapped.length,0);
 assert.equal(shotReport(board.shots,{period:1}).selected.length,0);
});
test('out of range coordinates never create court marks and void possessions are excluded',()=>{
 const p={teamSide:'offense',period:1,playEvents:[{type:'miss2',spot:{x:-1,y:0}},{type:'ftMade'}]};
 const shots=trackerShots([p,{...p,voided:true}]);
 assert.equal(shots.length,1);
 assert.equal(shots[0].spot,null);
 assert.equal(boardShots({log:[{kind:'fg',value:2,id:'a'}],spots:new Map([['a',{x:null,y:0}]])})[0].spot,null);
});
test('linked player shot filters follow jersey changes and do not pick up a reused jersey',()=>{
 const data=[fixture(1),fixture(2,'15'),fixture(3)];
 for(const {game} of data.slice(0,2)){
  game.rosterProgram='p';
  game.ourRoster[0].playerId='12345678-1234-1234-1234-123456789012';
 }
 const rows=combine(data.map(d=>d.m),data.map(d=>d.game),new Map(),'p');
 const key=profiles(rows).find(p=>p.linked).key;
 const shots=seasonShots(rows);
 assert.deepEqual(shotReport(shots,{key}).selected.map(s=>s.jersey),['00','15']);
 assert.equal(shotReport(shots,{key,game:2}).selected.length,0);
});

import {playerSample,production,contribution,marginDrivers,formGroups,brief,roster} from './briefing.js';
import {counters as emptyLine} from './shared-data.js';
function box(pts,shots,day='2027-01-01'){
 const row={...emptyLine(),key:'id:a',jersey:'00',label:'<Lee>',pts,fg:pts/2,fga:shots,dreb:10};
 const team={...row,pts:pts+4,fg:row.fg+2,fga:shots+6};
 const other={...emptyLine(),pts:8,fg:4,fga:8};
 return {people:[row],teams:[team,other],day,site:'Home',opponent:'<East>',margin:pts-4,us:pts+4,them:8};
}
test('profile credits use matched games, no partial, score-only, blank or ambiguous lines',()=>{
 const g=box(10,6),rows=[g,{...g,partial:true},{...g,teams:null},{...g,people:[...g.people,...g.people]},
  {...g,people:[{...emptyLine(),key:'id:a'}]},box(2,4)];
 const sample=playerSample(rows,'id:a');
 assert.equal(sample.length,2);
 assert.equal(production(sample).eFG,.6);
 assert.equal(production(sample).PTS,6);
 const c=contribution(sample);
 assert.equal(c.median,6);assert.equal(c.doubles,1);
 assert.deepEqual(c.shares[0],['Points',12,20,.6]);
 assert.equal(c.shares[2][3],null);
 assert.equal(production([]).PTS,null);
});
test('margin drivers reconcile scores, require recurrence and exclude missing logs',()=>{
 const g=box(10,8);
 assert.equal(marginDrivers([g,g,{...g,teams:null}]).signal,undefined);
 const {items,signal}=marginDrivers([g,g,box(2,4)]);
 assert.equal(signal.label,'Two-pointers');
 assert.equal(items.reduce((n,p)=>n+p.average,0),10/3);
 assert.equal(marginDrivers([g,g,box(2,4),box(2,4)]).signal,undefined);
});
test('staff reports escape labels, retain close games and separate latest from prior',()=>{
 const games=[box(10,6),box(2,5),box(4,6)];
 assert.deepEqual(formGroups(games,2).map(([,g])=>g.length),[3,2,1,1,1,2]);
 assert.match(brief(games,3,false),/&lt;East&gt;/);
 assert.match(roster(games,profiles(games),'AST'),/&lt;Lee&gt;/);
 assert.doesNotMatch(brief(playerSample(games,'id:a'),3,true),/<East>/);
});

import {periodLines} from './briefing.js';
test('period shooting separates opponent attempts and exact player keys without needing a spot',()=>{
 const shots=[{side:0,period:2,key:'00',made:true,value:3},{side:0,period:2,key:'0',made:false,value:2},
  {side:1,period:2,made:true,value:2},{side:0,period:null,made:true,value:2}];
 const [period,unmapped]=periodLines(shots);
 assert.equal(period.ours.perShot,1.5);assert.equal(period.theirs.points,2);
 assert.equal(unmapped.period,null);
 const [player]=periodLines(shots,'00');
 assert.equal(player.ours.perShot,3);assert.equal(player.theirs.perShot,null);
});

import {gameCheck as verifyGame} from './game-check.js';
import {summarize as replayStats} from './shared-data.js';
import {study as readPossessions} from '../offline-app/dist/basketball.js';

// One independent book, two differently shaped inputs. Never use a
// production counter or one tracker as the expected value for the other.
test('24 scorebooks reconcile solo, shared, player, period and season statistics',()=>{
 const blank=()=>({pts:0,fg:0,fga:0,three:0,threes:0,ft:0,fta:0,oreb:0,dreb:0,ast:0,to:0,stl:0,blk:0,foul:0});
 const season=[blank(),blank()],rows=[];
 const check=(actual,want)=>{for(const key in want)assert.equal(actual[key],want[key],key);};
 for(let game=0;game<24;game++){
  const book=[blank(),blank()],players=new Map(),periods=[[],[]];
  const events=[],possessions=[],technicalFreeThrows=[];
  let period=1;
  function add(side,jersey,values){
   const lines=[book[side],season[side]];
   if(!side&&jersey){
    if(!players.has(jersey))players.set(jersey,blank());
    lines.push(players.get(jersey));
   }
   for(const row of lines)for(const [k,v] of Object.entries(values))row[k]+=v;
   periods[side][period-1]+=values.pts||0;
  }
  function event(kind,side,player='',data={}){
   const time=events.length+1;
   events.push({kind,time,period,side,player,id:String(time),...data});
  }
  for(period=1;period<=4+game%3;period++){
   periods.forEach(s=>s.push(0));
   if(period>1)event('period',0);
   for(let i=0;i<28+game%7;i++){
    const side=i%2,opp=1-side,j=['0','00','14','23',''][Math.floor(i/2+game+period)%5],other='8';
    const playEvents=[],extraCredits={};
    const p={teamSide:side?'defense':'offense',period,playEvents,extraCredits,points:0,offensiveRebounds:0};
    const play=(type,jersey,extra={})=>playEvents.push({type,jersey,...extra});
    switch((Math.floor(i/2)+side+game+period)%8){
     case 0:
      add(side,j,{pts:3,fg:1,fga:1,three:1,threes:1});add(side,other,{ast:1});
      event('fg',side,j,{made:true,value:3});event('ast',side,other);
      play('made3',j);extraCredits['assist-0']=other;p.points=3;break;
     case 1:
      add(side,j,{fga:1,threes:1});add(opp,other,{dreb:1,blk:1});
      event('fg',side,j,{made:false,value:3});event('blk',opp,other);event('dreb',opp,other);
      play('miss3',j,{rebound:'defensive',rebounder:other});extraCredits['block-0']=other;break;
     case 2:
      add(side,j,{fga:2,fg:1,pts:2});add(side,other,{oreb:1});
      event('fg',side,j,{made:false,value:2});event('oreb',side,other);event('fg',side,j,{made:true,value:2});
      play('miss2',j,{rebound:'offensive'});play('offensiveRebound',other);play('made2',j);
      p.offensiveRebounds=1;p.points=2;break;
     case 3:
      add(side,j,{to:1});add(opp,other,{stl:1});
      event('to',side,j);event('stl',opp,other);
      p[side?'forcedTurnover':'turnover']=true;play('turnoverCommitted',j);extraCredits['steal-0']=other;break;
     case 4:
      add(side,j,{fta:2,ft:1,pts:1});add(opp,other,{foul:1});
      event('foul',opp,other);event('ft',side,j,{value:1,made:false});event('ft',side,j,{value:1,made:true});
      play('foulFreeThrows',other);play('ftMiss',j);play('ftMade',j);p.points=1;break;
     case 5:
      add(side,j,{fta:1,ft:1,pts:1});event('ft',side,j,{value:1,made:true});
      technicalFreeThrows.push({side:side?'opponent':'our',made:true,jersey:j,period});continue;
     case 6:
      event('fg',side,j,{made:true,value:3,void:true});play('made3',j);p.voided=true;p.points=3;break;
     case 7:
      add(side,'',{to:1});event('to',side);p.ball='Dead';p[side?'forcedTurnover':'turnover']=true;break;
    }
    possessions.push(p);
   }
  }
  const fixture={id:String(game),us:book[0].pts,them:book[1].pts,crew:{roster:[]},revision:events.length};
  const shared=sharedFinal(fixture,{events,revision:events.length});
  const solo=combine([{...fixture,crew:null}],[{matchId:fixture.id,possessions,technicalFreeThrows}],new Map())[0];
  const audit=verifyGame(replayStats(events),{});
  assert.deepEqual(audit.issues,[]);
  assert.deepEqual(audit.sides.map(s=>s.periods),periods);
  for(const report of [solo,shared]){
   for(let i=0;i<2;i++)check(report.teams[i],book[i]);
   for(const [jersey,credits] of players)check(report.people.find(p=>p.jersey===jersey),credits);
  }
  assert.equal(readPossessions(possessions,'offense').points,book[0].pts-technicalFreeThrows.filter(t=>t.side==='our').length);
  rows.push(solo);
 }
 const combined=snapshot(rows);
 check(combined.our,season[0]);check(combined.their,season[1]);
});

import {versionAt,pendingChange} from './ipad-sync.js';
test('a late correction is replayed one version at a time and never overwrites a different school decision',()=>{
 const target={id:'shot',player:'00',side:0,kind:'fg',value:2,made:true,void:false,period:1,time:7,by:'coach',
  edits:[{editor:'coach',player:'4',side:1,value:3,made:false},{editor:'coach',player:'3',side:0,value:3,made:true}]};
 const first=versionAt(target,0),middle=pendingChange(first,target);
 assert.equal(middle.player,'3');
 assert.equal(middle.edits.length,1);
 assert.deepEqual(pendingChange(middle,target),target);
 assert.equal(pendingChange(target,target),null);
 assert.throws(()=>pendingChange({...first,player:'8'},target));
 assert.throws(()=>pendingChange({...middle,void:true},target));
 assert.throws(()=>pendingChange({...target,edits:[{...target.edits[0],editor:'other'},target.edits[1]]},target));
 assert.equal(pendingChange(target,{...target,void:true}).void,true);
});
