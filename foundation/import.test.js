import {test} from 'node:test';
import assert from 'node:assert/strict';
import {previewRoster,columns} from './roster-import.js';
const row=(...values)=>({line:6,values:[...values,...Array(7-values.length).fill('')]});
const plan=(rows,players=[])=>previewRoster(rows,players,['Varsity','JV'],'Varsity');
test('repeat upload preserves identities, zero jerseys and omitted players',()=>{
 const rows=[row('00','Jordan Lee'),row('0','Ana Reyes','jv','guard','2028')];
 const {players}=plan(rows);
 assert.equal(players[0].jersey,'00');
 assert.equal(players[1].team,'JV');
 const second=plan(rows.slice(0,1),players);
 assert.deepEqual(second.players,players);
 assert.equal(second.changes[0].action,'Keep');
});
test('exported IDs allow a jersey swap and preserve secondary assignments',()=>{
 const {players}=plan([row('5','Alex'),row('7','Taylor')]);
 players[0].extra=[{team:'JV',jersey:'9'}];
 const next=players.map(p=>row(...columns(p)));
 next[0].values[0]='7';next[1].values[0]='5';
 const result=plan(next,players);
 assert.deepEqual(result.players[0],{...players[0],jersey:'7'});
 assert.equal(result.changes[1].action,'Update');
});
test('ambiguous edits, foreign IDs and directory conflicts never partially save',()=>{
 const {players}=plan([row('1','Alex')]);
 const original=structuredClone(players);
 for(const rows of [[row('2','Alex')],[row('1','Taylor')],[row('3','Bo','X')],[row('3','Bo','JV','Center','20')],
  [row('2','Bo','','','','','unknown')],[row('1','Alex'),row('1','Alex')],[],[row('1','Alex','','Guard')]])
  assert.throws(()=>plan(rows,players));
 assert.deepEqual(players,original);
});

import {formStrip,gameGroups,headToHead,scoreWindow,coachHome} from './dashboard.js';
test('today comes before overdue games and recent results keep ties',()=>{
 const games=[{id:1,day:'2027-01-01'},{id:2,day:'2027-01-02'},{id:3,day:'2027-01-03',us:0,them:0}];
 const {past,future,finals}=gameGroups(games,'2027-01-02');
 assert.deepEqual(past,[games[0]]);
 assert.deepEqual(future,[games[1]]);
 assert.deepEqual(formStrip(finals),{record:'0–0–1',marks:['T'],scored:'0.0',allowed:'0.0'});
 assert.equal(formStrip([]).scored,'—');
});
test('dashboard uses newest posted games, includes ties and scopes rematches to the same team',()=>{
 const finals=[5,3,1,0,-6,-2].map((n,i)=>({day:'2026-01-0'+(6-i),id:String(i),team:i?'A':'JV',opponent:'Blue',us:60+n,them:60}));
 const form=scoreWindow(finals,'5');
 assert.deepEqual([form.record,form.streak,form.close,form.margin],['3–1–1','W3','3–0–1',.6]);
 assert.deepEqual(form.chart,finals.slice(0,5).reverse());
 assert.deepEqual(headToHead(finals,{team:'A',day:'2026-01-04',opponent:'Blue'}),{count:4,last:finals[2],record:'1–2–1'});
 assert.equal(coachHome([],'all',String),'');
});

import {fixture,gameDate,navigation,nextGame} from './workspace.js';
const match={id:'g1',day:'2028-02-29',team:'Varsity',site:'Home',opponent:'East <A>'};
const workspace={page:'Home',can:()=>true,head:true,basketball:true,today:match.day,
 btn:(label,key,id)=>`[${key}|${id}|${label}]`,safe:text=>text.replaceAll('<','&lt;')};

test('featured game preserves local dates, escapes names and separates recovery from the primary action',()=>{
 assert.equal(gameDate(match.day,'2028-02-28').long,'Tuesday · February 29, 2028');
 const html=nextGame(match,[{...match,day:'2028-01-02',us:62,them:59}],workspace);
 assert.match(html,/Today · February 29, 2028/);
 assert.doesNotMatch(html,/<A>/);
 assert.match(html,/East &lt;A>/);
 assert.match(html,/Start \/ resume.*Assign stats.*Game plan.*<details.*Cloud recovery/);
 assert.match(html,/Previous meetings · 1–0/);
 assert.match(html,/<\/details>.*Remove game/);
});
test('match controls follow access, assignment mode and final status',()=>{
 const limited={...workspace,head:false,can:()=>false};
 const watch=fixture(match,limited);
 assert.match(watch,/Watch live.*My iPad/);
 assert.doesNotMatch(watch,/recover|track|scout|delete|score\|/);
 const shared=fixture({...match,crew:{}},workspace);
 assert.match(shared,/Shared stats/);
 assert.doesNotMatch(shared,/Start|Cloud recovery|Enter score/);
 const final=fixture({...match,crew:{},us:51,them:56},{...workspace,page:'History'});
 assert.match(final,/mark-L.*51–56/);
 assert.match(final,/Box score/);
 assert.doesNotMatch(final,/Assign stats|<details/);
 assert.match(final,/Remove game/);
 for(const page of ['Home','Game Day','History']){
  for(const game of [match,{...match,us:0,them:1,crew:{}}]){
   assert.doesNotMatch(fixture(game,{...limited,page}),/Remove game/);
   assert.equal(fixture(game,{...workspace,page}).split('Remove game').length,2);
  }
 }
 assert.match(fixture(match,{...workspace,page:'Game Day'}),/Remove/);
});
test('compact navigation keeps the three main pages first and respects staff permissions',()=>{
 const html=navigation('Home',()=>false,[{}],workspace.btn);
 assert.match(html,/Home.*Game Day.*History.*Teams.*Staff \(1\).*Settings.*aria-expanded="false"/);
 assert.doesNotMatch(html,/Scouting|Players|Practice/);
});

import {connection,searchGames,staffRoute} from './launch.js';
test('staff game links are scoped and cannot act as invitations or manager routes',()=>{
 const id='ABcd1234567890123456';
 assert.deepEqual(staffRoute('#game='+id+'/'+id),{program:id,game:id});
 for(const path of ['#join='+id,'#game='+id+'/', '#game='+id+'/'+id+'/more','#game=abc/'+id])assert.equal(staffRoute(path),null);
});
test('find game searches all teams and prioritizes today before past and final games',()=>{
 const rows=[{...match,id:'a',us:0,them:12},{...match,id:'b',day:'2028-02-28'},{...match,id:'c',team:'JV',crew:{version:2}}];
 const find=q=>searchGames(rows,q,match.day).map(r=>r.id);
 assert.deepEqual(find('east'),['c','b','a']);
 assert.deepEqual(find('SHARED  jv'),['c']);
 assert.deepEqual(find('final 2028'),['a']);
 assert.deepEqual(find('Varsity today'),['a']);
});
test('schedule status never claims a live connection while offline or waiting',()=>{
 assert.equal(connection({},true).label,'Connecting');
 assert.equal(connection({games:''},false).label,'Offline');
 assert.equal(connection({games:'Could not load games'},true).retry,true);
 assert.equal(connection({games:'Saving…'},true).label,'Saving');
 assert.equal(connection({games:''},true).label,'Connected');
});

import {pendingCounts} from './launch.js';
test('local review counts ignore archived plays and other accounts and programs',()=>{
 const key=(p,g,u)=>'shared-stat:'+JSON.stringify([p,g,u])+':';
 const prefix=key('program','game','coach');
 const storage={
  [prefix+'one']:'invalid',
  [prefix+'two-undo']:'pending',
  ['review:'+prefix+'backup']:'retained',
  [key('program','two','coach')+'3']:'saved',
  [key('program','game','other')+'4']:'hidden',
  [key('elsewhere','game','coach')+'5']:'hidden',
  'shared-stat:[bad]:malformed':'bad'
 };
 assert.deepEqual([...pendingCounts(storage,'program','coach')],[['game',2],['two',1]]);
});

import {scheduleRows,gameId} from './season-setup.js';
test('spreadsheet paste accepts local and ISO dates, keeps finals and separates teams',async()=>{
 const game={day:'2028-02-29',opponent:'Lake Ridge',team:'JV',site:'Away'};
 const paste='Date\tOpponent\tSite\r\n2/29/2028\tLake  RIDGE\taway\n2028-03-01,East,Neutral';
 const result=scheduleRows(paste,'JV',[{...game,us:60,them:52}]);
 assert.equal(result.games.length,1);
 assert.equal(result.skipped.length,1);
 assert.equal(await gameId(result.skipped[0]),await gameId(game));
 assert.match(await gameId(game),/^[0-9a-f]{20}$/);
 assert.equal(scheduleRows(paste,'Varsity',[game]).games.length,2);
});
test('invalid dates, duplicates, oversized pastes and site conflicts block the entire review',()=>{
 const good='2027-02-28,East,Home';
 for(const bad of ['2027-02-29,North,Home','1/1/2027,,Away',good,'2027-02-28,East,Neutral','2/28/2027,South,Gym'])
  assert.throws(()=>scheduleRows(good+'\n'+bad,'JV',[]),/row 2/);
 assert.throws(()=>scheduleRows(good,'JV',[{team:'JV',opponent:'East',site:'Away',day:'2027-02-28'}]),/different site/);
 assert.throws(()=>scheduleRows(Array.from({length:61},(_,i)=>'2/1/2027,East'+i+',Home').join('\n'),'JV',[]),/60 games/);
});

import {readPack,comparePack,launchRows} from './program-launch.js';
const launchGame={team:'Varsity',day:'2027-01-01',opponent:'East',site:'Away'};
const pack=games=>readPack(JSON.stringify({format:'CoachIQ schedule 1',program:'West',season:'2026',games}));
test('schedule file enforces bounded, scheduled-only, unique matchups',()=>{
 for(const change of [{day:'2027-02-29'},{time:'24:01'},{us:85},{site:'Unknown'},{opponent:'East\tWest'},{team:''}])
  assert.throws(()=>pack([{...launchGame,...change}]));
 assert.throws(()=>pack([launchGame,{...launchGame,opponent:' EAST '}]));
 assert.throws(()=>pack([]));
 assert.equal(pack([launchGame,{...launchGame,team:'JV'}]).teams.length,2);
});
test('mapping handles custom levels, skipped games, finals, doubleheaders and repeat uploads',()=>{
 const file=pack([launchGame,{...launchGame,team:'JV'}]);
 const map=new Map([['Varsity','Blue']]);
 const compare=(games=[],date=launchGame.day)=>comparePack(file,map,games,date);
 const [row,skip]=compare();
 assert.equal(skip.blocked,'Team skipped');
 assert.equal(row.game.team,'Blue');
 assert.equal(row.blocked,'');
 assert.equal(compare([row.game])[0].blocked,'Already scheduled');
 assert.equal(compare([{...row.game,us:0}])[0].blocked,'Final on file');
 assert.equal(compare([{...row.game,site:'Home'}])[0].blocked,'Site differs');
 assert.ok(compare([{...row.game,opponent:'North'}])[0].caution);
 assert.ok(compare([],'2027-01-02')[0].blocked);
 map.set('JV','Blue');
 assert.throws(()=>compare());
});
test('competition counts include secondary assignments and exclude inactive players and finals',()=>{
 const players=[{team:'Varsity',status:'Active',extra:[{team:'JV',jersey:'1'}]},{team:'JV',status:'Inactive'}];
 const rows=launchRows(['JV','Varsity'],players,[launchGame,{...launchGame,day:'2026-10-10'},{...launchGame,us:0,day:'2026-11-01'}],launchGame.day);
 assert.deepEqual(rows.map(r=>[r.count,r.past,r.next?.opponent]),[[1,0,undefined],[1,1,'East']]);
});

import {tip,byTip} from './tip.js';
test('tip times use the gym clock, put unknown tips last and survive import without review text',()=>{
 const file=pack([{...launchGame,time:'19:30',review:'Verify'},{...launchGame,opponent:'West',time:'10:00'}]);
 const rows=comparePack(file,new Map([['Varsity','V']]),[],launchGame.day);
 assert.equal(rows[1].caution,'Verify');
 assert.deepEqual(rows[1].game,{...launchGame,team:'V',time:'19:30'});
 assert.deepEqual([launchGame,...rows.map(r=>r.game)].sort(byTip).map(g=>tip(g.time)),['10:00 AM','7:30 PM','']);
 assert.equal(tip('12:00'),'12:00 PM');
 assert.equal(tip('00:30'),'12:30 AM');
});

import {candidates,gameDate as importDate,layout,localTip,prepareRows} from './document-data.js';
import {checkSchedule} from './season-setup.js';
const source=(kind,table)=>{
 const rows=prepareRows(table,kind);
 return candidates(rows,kind,layout(rows,kind),{teams:['Varsity','JV','Freshman'],season:'2026–27',fallback:'Varsity'});
};
test('flexible roster detects headings after a title and excludes extra fields',()=>{
 const {found,ignored}=source('roster',[['School'],['Last Name','First name','No.','Phone','Level','Pos'],['Fox','Jordan','# 00','private','JV','PG'],['Staff']]);
 assert.equal(ignored.length,1);
 const {source:line,...record}=found[0];
 assert.deepEqual(record,{jersey:'00',team:'JV',name:'Jordan Fox',position:'Guard',year:''});
});
test('side-by-side teams use neighboring jerseys, excluding an unnumbered manager',()=>{
 const {found}=source('roster',[['','Freshman','','JV','Varsity'],['#0','A Lee','#2','B James','C Hall'],['Manager','Helper']]);
 assert.deepEqual(found.map(x=>[x.team,x.name]),[['Freshman','A Lee'],['JV','B James']]);
});
test('district schedules expand times by level, keep venue and flag inferred dates',()=>{
 const {found}=source('schedule',[['Date','Day','Opponent','Site','Varsity','JV','Freshman'],['1/05','Tue','East*','East HS (A)','8:00 PM','5:00 PM','6:30 PM'],['12/11','Fri','Tournament','Home','TBA','—','']]);
 assert.deepEqual(found.map(x=>x.time),['20:00','17:00','18:30','']);
 assert.equal(found[0].day,'2027-01-05');
 assert.equal(found[0].site,'Away');
 assert.equal(found[0].opponent,'East');
 assert.ok(found.every(x=>x.issues.includes('Verify season year')));
 assert.ok(found[3].issues.includes('Check tip time'));
});
test('calendar and clock parsing rejects impossible values and ambiguous years',()=>{
 assert.equal(importDate('Jan 7, 2027',''),'2027-01-07');
 assert.equal(importDate('11/12/26',''),'2026-11-12');
 assert.equal(importDate('2/29/2027',''),'');
 assert.equal(importDate('1/5','2026'),'');
 assert.equal(localTip('12:00 AM'),'00:00');
 assert.equal(localTip('6 pm'),'18:00');
 assert.equal(localTip('24:10'),'');
});
test('plain lines, unknown destinations and unrecognized venues stay reviewable',()=>{
 assert.equal(source('roster',[['#00 Alexis Lee']]).found[0].jersey,'00');
 const game=source('schedule',[['1/10/2027 @ North 7:30 PM']]).found[0];
 assert.equal(game.site,'Away');
 assert.equal(game.time,'19:30');
 const other=source('schedule',[['Date','Opponent','Level','Gym'],['1/5/27','West','9B','North gym']]).found[0];
 assert.equal(other.team,'');
 assert.ok(other.issues.includes('Choose site'));
 assert.throws(()=>checkSchedule([game,game],[]));
 assert.equal(checkSchedule([game],[{...game,us:20}]).games.length,0);
});

import {rosterPreview,duplicates,player as footballPlayer} from './football.js';
test('football import preserves two-way players, detects shared numbers and skips repeats',()=>{
 const rows=[['Team list'],['First name','Last name','Jersey #','Offense','Defense','ST','Status'],['A','B','00','WR','CB','KR','limited'],['C','D','0','QB']];
 const {added}=rosterPreview(rows,[]);
 assert.deepEqual(duplicates(added),[0]);
 assert.equal(added[0].status,'Limited');
 assert.equal(added[0].special,'KR');
 assert.equal(added[0].defense,'CB');
 assert.equal(added[1].status,'Unconfirmed');
 assert.equal(rosterPreview(rows,added).skipped.length,2);
 assert.throws(()=>rosterPreview([['Name','Number'],['A B','2']],added),/different number/);
 assert.throws(()=>footballPlayer({name:'Test',number:'1x'}),/jersey/);
});
test('football handles a full 300-player team without truncation',()=>{
 const rows=[['Name','Number'],...Array.from({length:300},(_,i)=>['Test '+i,i%100])];
 assert.equal(rosterPreview(rows,[]).added.length,300);
 assert.throws(()=>rosterPreview(rows,[{name:'Prior'}]),/300/);
});
test('football separates combined positions and refuses mixed-team sheets',()=>{
 const rows=[['Name','Pos','Level'],['Test','WR/CB/KR','Varsity']];
 const {added:[p]}=rosterPreview(rows,[],'Varsity');
 assert.deepEqual([p.offense,p.defense,p.special],['WR','CB','KR']);
 assert.throws(()=>rosterPreview(rows,[],'JV'),/one team/);
});

import {hubLink,filtered,brief} from './hub-data.js';
test('private Hub links never match school staff invitations and a copied brief omits identities',()=>{
 const id='12345678901234567890';
 assert.equal(hubLink('#hub='+id),id);
 assert.equal(hubLink('#join='+id),undefined);
 assert.equal(hubLink('#hub='+id+'/other'),undefined);
 const first={title:'Depth chart',description:'Test description',author:'private',kind:'Feature',priority:'High',stage:'New',votes:[],assigned:'guest',note:'Review filter'};
 const second={...first,title:'Rotation',priority:'Low',votes:['guest'],assigned:''};
 assert.equal(filtered([second,first],'guest','','All','Priority')[0],first);
 assert.deepEqual(filtered([first,second],'guest','review','Assigned to me','Newest'),[first]);
 assert.equal(filtered([first,second],'guest','','All','Most votes')[0],second);
 assert.doesNotMatch(brief('Football',first),/private|guest/);
});

import {defaults as depthDefaults,formations,makePackage,validate as validChart,assign,check as checkDepth,suggestions,changes as differences} from './depth-data.js';
test('every personnel layout has eleven distinct spots and independent ranks',()=>{
 for(const [i,t] of formations.entries()){
  const packages=depthDefaults(),p=makePackage(i,'custom');
  p.name='New package';
  validChart([...packages,p]);
  assert.equal(p.slots.length,11,t.name);
  p.slots[0].ids[0]='demo';
  assert.equal(p.slots[1].ids[0],'');
 }
});
test('depth chart swaps ranks, allows two-way starters, rejects duplicate starters and names',()=>{
 const data=depthDefaults(),p=data[0];
 assign(p,0,0,'a');assign(p,0,1,'b');assign(p,0,0,'b');
 assert.deepEqual(p.slots[0].ids,['b','a','']);
 assign(data[1],0,0,'b');
 validChart(data);
 assign(p,1,0,'b');
 assert.throws(()=>validChart(data),/cannot start twice/);
 assign(p,1,0,'');
 p.slots[1].label='x';
 assert.throws(()=>validChart(data),/different label/);
});
test('next up reserves shared backups once, excludes other starters, flags missing players and jersey conflicts',()=>{
 const [p]=depthDefaults();
 p.slots[0].ids=['out','bench',''];
 p.slots[1].ids=['removed','bench','other'];
 p.slots[2].ids=['other','',''];
 p.slots[3].ids=['second','',''];
 const players=['out','bench','other','second'].map(id=>({id,status:id==='out'?'Out':'Available',number:'7'}));
 const a=checkDepth(p,players);
 assert.equal(a[0].next.id,'bench');
 assert.equal(a[1].next,undefined);
 assert.ok(a[1].flags.includes('Backup starts elsewhere'));
 assert.ok(a[1].flags.includes('Starter removed'));
 assert.ok(a[2].flags.includes('Shared starter number'));
});
test('suggestions preserve choices, use available position matches once and never alter the source',()=>{
 const [p]=depthDefaults();
 p.slots[0].ids[0]='kept';
 const roster=[{id:'wr',offense:'WR'},{id:'qb',offense:'QB'},{id:'reserve',offense:'QB'},{id:'not',defense:'RB'},{id:'injured',offense:'LT',status:'Out'}].map(x=>({status:'Available',...x}));
 const next=suggestions(p,roster);
 assert.deepEqual(next.slots.find(s=>s.label==='QB').ids,['qb','reserve','']);
 assert.equal(next.slots[0].ids[0],'kept');
 assert.equal(next.slots.flatMap(s=>s.ids).filter(Boolean).length,4);
 assert.equal(p.slots.flatMap(s=>s.ids).filter(Boolean).length,1);
});
test('package comparison handles empty spots, moved starters and substitutions',()=>{
 const [a]=depthDefaults(),b=makePackage(1,'heavy');
 a.slots[2].ids[0]='stay';a.slots[4].ids[0]='move';a.slots[6].ids[0]='out';
 b.slots[2].ids[0]='stay';b.slots[3].ids[0]='move';b.slots[8].ids[0]='in';
 assert.deepEqual(differences(a,b),{enter:['in'],leave:['out'],move:[{id:'move',from:'RG',to:'C'}]});
});
import {assignments as depthRoles,trade as tradeSpots} from './depth-data.js';
test('player lookup spans packages and swaps remove self-backup without disturbing other ranks',()=>{
 const p=depthDefaults();
 p[0].slots[0].ids=['a','b','c'];
 p[0].slots[1].ids=['b','d',''];
 p[1].slots[0].ids=['a','',''];
 assert.deepEqual(depthRoles(p).get('a').map(item=>item.unit),['Offense','Defense']);
 const swapped=tradeSpots(p[0],0,1);
 assert.deepEqual(swapped.slots[0].ids,['b','c','']);
 assert.deepEqual(swapped.slots[1].ids,['a','d','']);
 assert.equal(p[0].slots[0].ids[0],'a');
});

import {bounds} from './photo-frame.js';
import {emptyWeek,validateWeek,weekRoster,workloads,rotationWarning,unitSummary} from './week-data.js';
test('team framing preserves every edge at fit and headshots can move to either edge',()=>{
 assert.deepEqual(bounds(1200,600,false,1,80,30),[0,0,1200,600]);
 assert.deepEqual(bounds(600,1200,true,1,50,50),[0,300,600,600]);
 assert.deepEqual(bounds(1200,600,true,2,100,0),[900,0,300,300]);
});
test('game status affects availability, reserve checks and rotation without changing season data',()=>{
 const w=emptyWeek(),packs=depthDefaults(),p=packs[0];
 const players=['a','b'].map(id=>({id,name:id,status:'Available'}));
 assign(p,0,0,'a');assign(p,0,1,'b');assign(packs[1],0,0,'a');
 const sub={out:'a',in:'b',pkg:p.id,situation:'Goal line',note:''};
 w.units[0].subs.push(sub);
 assert.equal(rotationWarning(sub,packs,players),'');
 w.health.b='Out';
 const current=weekRoster(players,validateWeek(w));
 assert.match(rotationWarning(sub,packs,current),/Out/);
 assert.equal(unitSummary(packs,current,'removed',p.unit).missing,true);
 assert.equal(unitSummary(packs,current,p.id,p.unit).covered,0);
 assert.equal(workloads(packs,current)[0].twoWay,true);
 assert.equal(weekRoster(players,emptyWeek())[1].status,'Available');
 sub.in='a';assert.throws(()=>validateWeek(w));
});
