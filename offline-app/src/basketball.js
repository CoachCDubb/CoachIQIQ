import {signedDistance,shootingAttempts,shootingSplits} from './court.js';

export const fields={
 assist:'Assists',steal:'Steals',block:'Blocks',drawn:'Fouls drawn',
 chart:'Shot chart',fast:'Make from location',players:'Individual shot credit',defense:'Defensive responsibility',
 turnovers:'Turnover player',detail:'Turnover type and live/dead ball',quality:'Shot quality',
 askBoard:'Ask who got the ball after every miss',rebounds:'Track misses even with chart and player credit off',manualBoard:'Standalone OREB for unrecorded misses',situations:'Situational tags',lineups:'Our five on the floor',auto:'Auto-switch'
};
export const levels={
 Basic:['auto','manualBoard'],
 Standard:['auto','chart','fast','players'],
 Advanced:['auto','chart','fast','players','defense','turnovers','detail','quality','rebounds','situations','lineups']
};
export const grades=['Great','Good','Tough','Poor'];
export const contexts=['ATO','BLOB','SLOB','Press','Zone','Man','End period','Close game'];
export const causes=['Bad pass','Ball handling','Travel','Offensive foul','Out of bounds','Five seconds','Other'];
export function preset(name){
 return Object.fromEntries(Object.keys(fields).map(k=>[k,levels[name].includes(k)]));
}
export function config(g){
 return {...preset('Basic'),...g.tracking,auto:g.autoSwitch!==false,chart:g.shotChartEnabled!==false,
  players:g.tracking?.players??true,defense:!!g.creditSettings?.defense,turnovers:!!g.creditSettings?.turnovers};
}
export function apply(g,profile){
 const options=Object.fromEntries(Object.keys(fields).map(k=>[k,!!profile[k]]));
 options.reboundMode=reboundMode({tracking:profile});
 g.tracking=options;
 g.autoSwitch=options.auto;
 g.shotChartEnabled=options.chart;
 g.creditSettings={...g.creditSettings,offense:options.players,defense:options.defense,turnovers:options.turnovers};
 if(!options.lineups)g.lineup=[];
}
export function arcDistance(point,line){
 return Math.abs(signedDistance(point,line));
}
export function windowGame(g,scope){
 if(scope==='all')return g;
 const half=g.gameFormat==='Halves'?1:2;
 const inside=p=>scope==='first'?p.period<=half:scope==='second'?p.period>half&&p.period<=2*half:p.period===Number(scope);
 const recent=scope.startsWith('last');
 const active=g.possessions.filter(p=>!p.voided);
 const possessions=recent?active.slice(-Number(scope.slice(4))):active.filter(inside);
 const technicalFreeThrows=(g.technicalFreeThrows||[]).filter(e=>recent?e.boundarySequence>=(possessions[0]?.sequence??Infinity):inside(e));
 const scoreAdjustments=(g.scoreAdjustments||[]).filter(e=>recent?technicalFreeThrows.some(t=>t.scoreAdjustmentId===e.id):inside(e));
 const trackingGaps=(g.trackingGaps||[]).filter(x=>x.boundarySequence>=(possessions[0]?.sequence??Infinity)-1&&x.boundarySequence<=possessions.at(-1)?.sequence);
 return {...g,possessions,technicalFreeThrows,scoreAdjustments,trackingGaps,status:'completed',draft:null,finalScore:null};
}
const sum=(list,fn=p=>p.points)=>list.reduce((n,p)=>n+Number(fn(p)||0),0);
const pct=(a,b)=>b?Math.round(a/b*100)+'%':'—';
const isTO=p=>p.turnover||p.forcedTurnover;
const other=side=>side==='offense'?'defense':'offense';
function group(map,key,p){
 const row=map.get(key)||{label:key,n:0,points:0};
 row.n++;row.points+=p.points;map.set(key,row);
}
export function study(log,side,technical=[]){
 log=log.filter(p=>!p.voided);
 const trips=log.filter(p=>p.teamSide===side);
 const attempts=shootingAttempts(trips,side,technical);
 const [fg,two,three,ft]=shootingSplits(attempts);
 const turnovers=sum(trips,isTO);
 const reboundTrips=trips.filter(p=>p.offensiveRebounds);
 const rebounds=sum(reboundTrips,p=>p.offensiveRebounds);
 const defensive=sum(attempts,e=>e.rebound==='defensive');
 const unknown=sum(attempts,e=>/^miss/.test(e.type)&&!e.rebound);
 const groups=new Map(),quality=new Map(),types=new Map();
 let after=0,live=0,livePts=0,dead=0,second=0;
 for(let i=0;i<log.length;i++){
  const p=log[i],prev=log[i-1];
  if(p.teamSide!==side)continue;
  const events=p.playEvents||[];
  const first=events.findIndex(e=>e.type==='offensiveRebound');
  if(first>=0)second+=sum(events.slice(first+1),e=>e.type==='ftMade'?1:/^made[123]$/.test(e.type)?Number(e.type.at(-1)):0);
  const labels=new Set([...(p.situations||[]),...events.filter(e=>e.type==='ato').map(()=>'ATO')]);
  if(p.transition)labels.add('Transition');
  if(p.offensiveRebounds)labels.add('Possessions with an offensive rebound');
  if(p.paintTouch)labels.add('Paint touch');
  if(prev&&prev.period===p.period&&!p.gapBefore&&!prev.gapAfter&&prev.teamSide===other(side)){
   if(isTO(prev)){
    labels.add('After turnover');after+=p.points;
    if(prev.ball==='Live')livePts+=p.points;
   }else if(prev.playEvents?.at(-1)?.rebound==='defensive')labels.add('After defensive rebound');
   else if(prev.playEvents?.some(e=>/^made[23]$/.test(e.type))&&!prev.playEvents.some(e=>e.type==='freeThrows'))labels.add('After basket');
  }
  for(const label of labels)group(groups,label,p);
  if(isTO(p)){
   group(types,p.cause||'Unclassified',p);
   if(p.ball==='Live')live++;
   if(p.ball==='Dead')dead++;
  }
  for(const e of events)if(/^(made|miss)[23]$/.test(e.type)){
   group(quality,e.quality||'Ungraded',{points:e.type.startsWith('made')?Number(e.type.at(-1)):0});
  }
 }
 for(const period of new Set(trips.map(p=>p.period))){
  const ps=trips.filter(p=>p.period===period);
  ps.slice(0,4).forEach(p=>group(groups,'First 4 per period',p));
  ps.slice(-4).forEach(p=>group(groups,'Latest 4 per period',p));
 }
 return {trips:trips.length,points:sum(trips),ppp:trips.length?(sum(trips)/trips.length).toFixed(2):'—',
  efg:pct(fg.made+three.made/2,fg.total),toRate:pct(turnovers,trips.length),ftRate:pct(ft.total,fg.total),
  orb:unknown?'Incomplete':pct(rebounds,rebounds+defensive),rebounds,defensive,unknown,turnovers,live,dead,after,livePts,
  second,secondTrips:reboundTrips.length,multiple:reboundTrips.filter(p=>p.offensiveRebounds>1).length,
  groups:[...groups.values()],types:[...types.values()],quality:[...quality.values()],fg,two,three,ft};
}
export function stops(log,size=3){
 let streak=0,best=0,chances=0,kills=0,doubles=0,lostBoards=0,after=0,converted=0,pending=false;
 for(const p of log){
  if(p.gapBefore){streak=0;pending=false;}
  if(p.teamSide==='defense'){
   pending=false;
   if(streak%size===size-1){
    chances++;
    if(!p.points){kills++;pending=true;}
    else if(p.offensiveRebounds)lostBoards++;
   }
   streak=p.points?0:streak+1;
   if(streak&&streak%(2*size)===0)doubles++;
   best=Math.max(streak,best);
  }else if(pending){after+=p.points;converted++;pending=false;}
  if(p.gapAfter){streak=0;pending=false;}
 }
 return {streak,best,chances,kills,doubles,lostBoards,after,converted,rate:pct(kills,chances)};
}
function orderedFive(lineup){
 if(!Array.isArray(lineup)||lineup.length!==5||new Set(lineup).size!==5)return null;
 return [...lineup].sort((a,b)=>Number(a)-Number(b)||String(a).localeCompare(String(b)));
}
function groupRow(players){
 return {players,key:players.map(j=>'#'+j).join(' '),off:0,def:0,scored:0,allowed:0,scoringTrips:0,stops:0,losses:0,forced:0,oreb:0,dreb:0,conceded:0,unknown:0};
}
function updateRow(row,p,boards){
 if(p.teamSide==='offense'){
  if(p.points>0)row.scoringTrips++;
  row.off++;row.scored+=p.points;row.oreb+=p.offensiveRebounds||0;
  if(isTO(p))row.losses++;
 }else{
  if(!p.points)row.stops++;
  row.def++;row.allowed+=p.points;row.conceded+=p.offensiveRebounds||0;
  if(isTO(p))row.forced++;
  row.dreb+=boards.won;row.unknown+=boards.unknown;
 }
}
function rates(row){
 const offense=row.off?row.scored/row.off:null,defense=row.def?row.allowed/row.def:null;
 return {...row,offense,defense,margin:row.scored-row.allowed,net:row.off&&row.def?offense-defense:null};
}
export const lineupMinimum=5;
export function rotation(log,currentFive=null){
 const groups=new Map(),pairs=new Map(),players=new Map(),all=groupRow([]);
 let stint=null,prior=null,total=0;
 function record(map,jerseys,p,boards){
  const key=jerseys.join('/');
  if(!map.has(key))map.set(key,groupRow(jerseys));
  updateRow(map.get(key),p,boards);
 }
 for(const p of log){
  if(p.voided)continue;
  total++;
  const five=orderedFive(p.lineup);
  if(!five){stint=null;continue;}
  const boards={won:0,unknown:0};
  if(p.teamSide==='defense')for(const e of p.playEvents||[]){
   if(!/^miss[23]$/.test(e.type)&&!(e.type==='ftMiss'&&e.rebound))continue;
   if(e.rebound==='defensive')boards.won++;
   else if(!e.rebound)boards.unknown++;
  }
  const key=five.join('/');
  if(!stint||p.gapBefore||stint.id!==key){
   prior=p.gapBefore?null:stint;
   stint={...groupRow(five),id:key};
  }
  updateRow(stint,p,boards);
  updateRow(all,p,boards);
  record(groups,five,p,boards);
  five.forEach((j,i)=>{
   record(players,[j],p,boards);
   for(const other of five.slice(i+1))record(pairs,[j,other],p,boards);
  });
  if(p.gapAfter)stint=null;
 }
 const selected=orderedFive(currentFive);
 if(selected&&selected.join("/")!==stint?.id){prior=stint;stint=groupRow(selected);}
 const ranked=map=>[...map.values()].map(rates).sort((a,b)=>b.off+b.def-a.off-a.def);
 const units=ranked(groups);
 const individuals=ranked(players).map(row=>{
  const bench=groupRow([]);
  for(const field of ['off','def','scored','allowed'])bench[field]=all[field]-row[field];
  return {...row,bench:rates(bench)};
 });
 const leaders={};
 for(const [side,field,sign] of [['off','offense',1],['def','defense',-1]]){
  const eligible=units.filter(u=>u[side]>=lineupMinimum).sort((a,b)=>sign*(b[field]-a[field]));
  if(eligible.length>=2&&eligible[0][field]!==eligible[1][field])leaders[side]=eligible[0];
 }
 const combinations=ranked(pairs);
 const qualified=combinations.filter(u=>u.off>=lineupMinimum&&u.def>=lineupMinimum).sort((a,b)=>b.net-a.net);
 if(qualified.length>1&&qualified[0].net-qualified[1].net>0.000001)leaders.pair=qualified[0];
 return {units,individuals,pairs:combinations,leaders,total,covered:all.off+all.def,
  latest:stint?rates(stint):null,prior:stint&&prior?rates(prior):null};
}
export function units(log){return rotation(log).units;}
export function momentum(log,technical=[]){
 let margin=0;
 const points=[0];
 const ordered=technical.filter(t=>!t.voided&&t.made).sort((a,b)=>a.boundarySequence-b.boundarySequence);
 function add(n){margin+=n;points.push(margin);}
 for(const p of log){
  while(ordered.length&&ordered[0].boundarySequence<p.sequence)add(ordered.shift().side==='our'?1:-1);
  add((p.teamSide==='offense'?1:-1)*p.points);
 }
 for(const t of ordered)add(t.side==='our'?1:-1);
 return points;
}
export function practiceNeeds(us,opp){
 const needs=[];
 if(us.turnovers)needs.push(['Ball security',us.turnovers+' turnovers',/pass|press|turnover|ball handling|security/i]);
 if(opp.rebounds)needs.push(['Defensive rebounding',opp.rebounds+' offensive boards allowed',/rebound|box out|glass/i]);
 if(us.ft.total>us.ft.made)needs.push(['Free throws',(us.ft.total-us.ft.made)+' missed FTs',/free throw|\bft\b/i]);
 if(us.two.total>us.two.made)needs.push(['Two-point shooting',(us.two.total-us.two.made)+' missed twos',/finish|shoot|layup/i]);
 const trans=opp.groups.find(r=>r.label==='Transition');
 if(trans?.points)needs.push(['Transition defense',trans.points+' transition points allowed',/transition|sprint|balance/i]);
 return needs;
}

export function showManualBoard(g){
 const cfg=config(g);
 const last=g.draft.playEvents.at(-1);
 if(last?.type==='offensiveRebound'&&g.draft.playEvents.at(-2)?.rebound==='offensive')return false;
 return last?.type==='ftMiss'||cfg.manualBoard;
}

export function saveUnit(g,unit,bench=[]){
 if(unit.length!==5||new Set(unit).size!==5||[...unit,...bench].some(n=>typeof n!=='string'||!/^\d{1,3}$/.test(n)))throw Error('Choose five different jersey numbers.');
 g.tracking={...config(g),lineups:true};
 g.lineup=[...unit];
 g.subNumbers=[...new Set([...unit,...bench])];
}
export function photoKey(g,jersey){
 const player=g.ourRoster.find(p=>String(p.jersey)===jersey);
 return 'PHOTO-'+JSON.stringify([g.trackingProgram||'',g.team,g.season||'',jersey,player?.name||g.id]);
}

export const reboundModes={individual:'Individual · our five when available',team:'Team only',off:'Off',prompt:'Full popup after each miss'};
export function reboundMode(g){
 const cfg=g.tracking||{};
 return cfg.askBoard?'prompt':['team','off'].includes(cfg.reboundMode)?cfg.reboundMode:'individual';
}
export function reboundRows(log){
 const rows=new Map();
 function add(j,k){
  if(!j)return;
  const row=rows.get(j)||{jersey:j,oreb:0,dreb:0};
  row[k]++;
  rows.set(j,row);
 }
 for(const p of log){
  if(p.voided)continue;
  for(const e of p.playEvents||[]){
   if(p.teamSide==='offense'&&e.type==='offensiveRebound')add(e.jersey,'oreb');
   if(p.teamSide==='defense'&&e.rebound==='defensive')add(e.rebounder,'dreb');
  }
 }
 return [...rows.values()].sort((a,b)=>b.oreb+b.dreb-a.oreb-a.dreb);
}

// Keep Us and Them fixed on screen even after the miss auto-switches sides.
export function boardChoices(shootingSide){
 return shootingSide==='offense'
  ?{us:'offensive',them:'defensive',ourBall:'retain',theirBall:'change'}
  :{us:'defensive',them:'offensive',ourBall:'change',theirBall:'retain'};
}

// Compare equal numbers of completed trips, independent of side switching.
export function gameFlow(g){
 const boundary=Math.max(-1,...(g.trackingGaps||[]).filter(x=>!x.resolved).map(x=>x.boundarySequence));
 const log=g.possessions.filter(p=>!p.voided&&(boundary<0||p.sequence>boundary));
 function summarize(trips){
  return {n:trips.length,points:sum(trips),losses:sum(trips,isTO),
   empty:trips.filter(p=>!p.points).length,
   second:sum(trips,p=>p.offensiveRebounds?p.points:0)};
 }
 return ['offense','defense'].map(side=>{
  const trips=log.filter(p=>p.teamSide===side).slice(-10);
  const recent=summarize(trips.slice(-5));
  const prior=trips.length===10?summarize(trips.slice(0,5)):null;
  return {side,recent,prior,series:trips.slice(-5).map(p=>p.points)};
 });
}

// Surface observed changes without inferring a play call or cause.
export function flowChange({recent,prior}){
 if(!prior)return '';
 const change=recent.points-prior.points;
 const shifts=[['turnovers','losses'],['second-chance pts','second'],['empty trips','empty']]
  .filter(([,k])=>prior[k]!==recent[k]).map(([label,k])=>label+' '+prior[k]+' → '+recent[k]);
 return [change?Math.abs(change)+(change>0?' more':' fewer')+(Math.abs(change)===1?' point':' points'):'Scoring even',...shifts].join(' · ');
}

// The categories overlap. Never sum them to reconstruct a score.
export function scoringEdges(log,technical=[]){
 const active=log.filter(p=>!p.voided);
 const sides=['offense','defense'].map(side=>{
  const s=study(active,side,technical);
  const shots=shootingAttempts(active,side);
  const paint=shots.filter(e=>e.type==='made2'&&e.spot&&Math.abs(e.spot.x-250)<=60&&e.spot.y<=190);
  return [s.after,s.second,s.ft.made,3*s.three.made,2*paint.length,
   sum(active.filter(p=>p.teamSide===side&&p.transition))];
 });
 const labels=['Off turnovers','Second chance','Free throws','Three-pointers','Paint · located','Transition · tagged'];
 return labels.map((label,i)=>({label,us:sides[0][i],them:sides[1][i],diff:sides[0][i]-sides[1][i]}))
  .filter(x=>x.us||x.them).sort((a,b)=>Math.abs(b.diff)-Math.abs(a.diff));
}

export function opponentRead(log,gaps=[]){
 const boundary=Math.max(-1,...gaps.filter(x=>!x.resolved).map(x=>x.boundarySequence));
 const trips=log.filter(p=>!p.voided&&p.teamSide==='defense'&&p.sequence>boundary).slice(-8);
 if(trips.length<5)return [];
 const lines=[],shots=shootingAttempts(trips,'defense'),players=new Map();
 const points=sum(trips);
 for(const p of trips)for(const e of p.playEvents||[]){
  if(!e.jersey)continue;
  const n=e.type==='ftMade'?1:/^made[123]$/.test(e.type)?Number(e.type.at(-1)):0;
  if(n)players.set(e.jersey,(players.get(e.jersey)||0)+n);
 }
 const top=[...players].sort((a,b)=>b[1]-a[1])[0];
 if(top&&top[1]>=6&&top[1]>points/2&&top[1]<=points)lines.push('#'+top[0]+' scored '+top[1]+' of '+points+' points');
 const fg=shots.filter(e=>/^(made|miss)[23]$/.test(e.type));
 const threes=fg.filter(e=>e.type.endsWith('3'));
 if(fg.length>=5&&threes.length>=fg.length/2)lines.push(threes.length+' of '+fg.length+' shots from three · '+threes.filter(e=>e.type==='made3').length+' made');
 const paint=fg.filter(e=>e.type.endsWith('2')&&e.spot&&Math.abs(e.spot.x-250)<=60&&e.spot.y<=190);
 if(paint.length>=4)lines.push(paint.filter(e=>e.type==='made2').length+'/'+paint.length+' on located paint shots');
 const scores=trips.filter(p=>p.points>0).length;
 if(scores<=trips.length/3||scores>=trips.length*2/3)lines.push('Scored on '+scores+' of '+trips.length+' trips');
 return lines.slice(0,2).map(text=>({text,n:trips.length}));
}

// A timeout report is a timestamp, not evidence of who called a timeout.
export function sinceTimeout(g,checkpointId){
 const reports=g.reportCheckpoints||[];
 const index=checkpointId?reports.findIndex(c=>c.id===checkpointId):reports.length;
 if(index<0)return null;
 const last=reports.slice(0,index).findLast(c=>c.kind==='timeout');
 if(!last)return null;
 const end=reports[index],start=last.boundarySequence;
 const gaps=(g.trackingGaps||[]).slice(0,end?.snapshot.gapCount);
 if(gaps.some(x=>!x.resolved&&x.boundarySequence>=start))return {gap:true};
 const log=g.possessions.filter(p=>!p.voided&&p.sequence>start&&(!end||p.sequence<=end.boundarySequence));
 const ft=(g.technicalFreeThrows||[]).slice(last.snapshot.technicalEventCount||0,end?.snapshot.technicalEventCount).filter(t=>!t.voided&&t.made);
 if(!log.length&&!ft.length)return null;
 const a=log.filter(p=>p.teamSide==='offense'),d=log.filter(p=>p.teamSide==='defense');
 const before=g.possessions.filter(p=>!p.voided&&p.teamSide==='defense'&&p.sequence<=start).slice(-5);
 const comparable=before.length===5&&d.length>=5&&!gaps.some(x=>!x.resolved&&x.boundarySequence>=before[0].sequence);
 return {us:sum(a)+ft.filter(t=>t.side==='our').length,them:sum(d)+ft.filter(t=>t.side==='opponent').length,
  trips:log.length,losses:sum(a,isTO),ours:a.length,stops:d.filter(p=>!p.points).length,theirs:d.length,
  ppp:comparable?[sum(before)/5,sum(d.slice(0,5))/5]:null};
}

// Live prompts follow the active tracking choices. Reports also preserve
// observations made earlier in the game before settings changed.
export function boardTracking(g){
 return reboundMode(g)!=='off'||!!g.tracking?.manualBoard;
}
export function coverage(g){
 const log=g.possessions.filter(p=>!p.voided);
 const boards=boardTracking(g)||log.some(p=>p.offensiveRebounds||p.playEvents?.some(e=>e.rebound));
 const detail=config(g).detail||log.some(p=>p.ball||p.cause);
 const tag=(key,side)=>[side||'offense',side||'defense'].some(s=>
  (g.focusBySide?.[s]||g.focus||[]).some(t=>t.type===key)||
  log.some(p=>p.teamSide===s&&(p.trackedTags?.includes(key)||p.playEvents?.some(e=>e.type===key))));
 return {boards,detail,tag};
}

// Only explicit credits count. A forced turnover alone is not a steal.
export const creditNames={assist:'Assist',steal:'Steal',block:'Block',drawn:'Foul drawn'};
export function creditPlays(p){
 if(!p||p.voided)return [];
 const rows=[];
 function add(kind,index,defense,actor=''){
  const key=kind+'-'+index,side=defense?other(p.teamSide):p.teamSide;
  const value=p.extraCredits?.[key];
  const valid=value==='none'||(typeof value==='string'&&/^\d{1,3}$/.test(value)&&!(kind==='assist'&&actor===value));
  rows.push({pid:p.possessionId,sequence:p.sequence,period:p.period,key,index,kind,side,actor,value:valid?value:''});
 }
 (p.playEvents||[]).forEach((e,i)=>{
  if(/^made[23]$/.test(e.type))add('assist',i,false,e.jersey);
  if(/^miss[23]$/.test(e.type))add('block',i,true,e.jersey);
  if(['foulRetained','foulFreeThrows'].includes(e.type))add('drawn',i,false,e.jersey);
 });
 if(isTO(p)&&p.ball!=='Dead')add('steal',0,true);
 return rows;
}
export function setExtra(g,pid,key,value,revision){
 const draft=g.status==='live'&&pid===g.draft?.id;
 const p=draft?g.draft:g.possessions.find(x=>x.possessionId===pid&&!x.voided);
 const play=creditPlays(p).find(x=>x.key===key);
 if(!play||g.transferLocked||revision!==g.revision)throw Error('This play changed. Reopen player stats.');
 if(typeof value!=='string'||!/^([0-9]{1,3}|none)?$/.test(value))throw Error('Enter a jersey number.');
 if(value&&play.kind==='assist'&&value===play.actor)throw Error('Choose a teammate of the scorer.');
 p.extraCredits={...p.extraCredits};
 if(value)p.extraCredits[key]=value;
 else delete p.extraCredits[key];
}
export function playerImpact(log,side,technical=[]){
 const rows=new Map();
 function get(j){
  if(!j||!/^\d{1,3}$/.test(j))return;
  if(!rows.has(j))rows.set(j,{jersey:j,assist:0,steal:0,block:0,drawn:0,to:0,margin:0,trips:0});
  return rows.get(j);
 }
 for(const p of log){
  if(p.voided)continue;
  if(side==='offense'&&p.lineup?.length===5)for(const j of p.lineup){
   const r=get(j);
   r.trips++;r.margin+=p.teamSide==='offense'?p.points:-p.points;
  }
  for(const c of creditPlays(p))if(c.side===side&&get(c.value))get(c.value)[c.kind]++;
  if(p.teamSide===side)for(const e of p.playEvents||[]){
   if(e.type==='turnoverCommitted'&&get(e.jersey))get(e.jersey).to++;
  }
 }
 const shots=shootingAttempts(log,side,technical);
 for(const e of shots)get(e.jersey);
 for(const r of rows.values()){
  const [fg,two,three,ft]=shootingSplits(shots.filter(e=>e.jersey===r.jersey));
  const attempts=fg.total+.44*ft.total;
  r.ts=attempts?pct(2*two.made+3*three.made+ft.made,2*attempts):'—';
  r.ratio=r.to?(r.assist/r.to).toFixed(2):'—';
 }
 return [...rows.values()].sort((a,b)=>Number(a.jersey)-Number(b.jersey));
}
export function zones(events){
 const bins=new Map();
 const located=events.filter(e=>e.spot&&/^(made|miss)[23]$/.test(e.type));
 for(const e of located){
  const {x,y}=e.spot,dx=Math.abs(x-250);
  const label=e.type.endsWith('3')?(y<=100?(x<250?'Left corner 3':'Right corner 3'):'Above break 3'):
   Math.hypot(dx,y-52.5)<=40?'Rim':dx<=60&&y<=190?'Other paint':'Midrange';
  const row=bins.get(label)||{label,n:0,made:0,points:0};
  row.n++;
  if(e.type.startsWith('made')){row.made++;row.points+=Number(e.type.at(-1));}
  bins.set(label,row);
 }
 return [...bins.values()].map(r=>({...r,share:pct(r.n,located.length),fg:pct(r.made,r.n),pps:(r.points/r.n).toFixed(2)}));
}
export function scoringProfile(log,side){
 const active=log.filter(p=>!p.voided),trips=active.filter(p=>p.teamSide===side);
 const sample=ps=>({n:ps.length,points:sum(ps),ppp:ps.length?(sum(ps)/ps.length).toFixed(2):'—'});
 const data=study(active,side);
 const paint=shootingAttempts(active,side).filter(e=>e.type==='made2'&&e.spot&&Math.abs(e.spot.x-250)<=60&&e.spot.y<=190);
 return {paint:paint.length*2,second:data.second,after:data.after,
  transition:sample(trips.filter(p=>p.transition)),
  half:sample(trips.filter(p=>!p.transition&&p.trackedTags?.includes('transition'))),
  ato:sample(trips.filter(p=>p.playEvents?.some(e=>e.type==='ato')||p.situations?.includes('ATO')))};
}

// Compare like-sized windows for each side, without crossing a tracking gap.
export function shifts(g){
 return gameFlow(g).filter(r=>r.prior).map(({side,recent,prior})=>{
  const change=recent.points-prior.points;
  return {side,recent,prior,change,impact:side==='offense'?change:-change};
 }).sort((a,b)=>Math.abs(b.impact)-Math.abs(a.impact));
}

function benchTotals(log){
 let points=0,allowed=0,off=0,def=0,losses=0,stops=0;
 for(const p of log){
  if(p.voided)continue;
  if(p.teamSide==='offense'){
   off++;points+=p.points;
   if(isTO(p))losses++;
  }else{
   def++;allowed+=p.points;
   if(p.points===0)stops++;
  }
 }
 return {points,allowed,off,def,losses,stops};
}
const incomplete=g=>g.trackingGaps?.some(x=>!x.resolved);
export function benchRead(g,games=[],half=false){
 const log=g.possessions.filter(p=>!p.voided);
 const total=benchTotals(log);
 const gap=!!incomplete(g);
 const history=!gap&&typeof g.season==='string'&&g.season.trim()?games.filter(x=>x.status==='completed'&&x.id!==g.id&&
  x.team===g.team&&x.season===g.season&&x.trackingProgram===g.trackingProgram&&
  !!x.practice===!!g.practice&&x.gameDate&&x.gameDate<=g.gameDate&&!incomplete(x))
  .map(x=>benchTotals(x.possessions)).filter(t=>t.off&&t.def):[];
 const pooled=benchTotals([]);
 for(const t of history)for(const k of Object.keys(pooled))pooled[k]+=t[k];
 const baseline=history.length>=3&&Math.min(pooled.off,pooled.def)>=30?pooled:null;
 let periods=[];
 if(half&&!gap){
  const halves=g.gameFormat==='Halves';
  const mid=Math.floor(log.length/2);
  const pair=halves?[log.slice(0,mid),log.slice(mid)]:[log.filter(p=>p.period===1),log.filter(p=>p.period===2)];
  if(pair.every(ps=>ps.length))periods=pair.map((ps,i)=>({
   label:halves?(i?'Later trips':'Opening trips'):'Q'+(i+1),...benchTotals(ps)
  }));
 }
 return {total,baseline,gap,games:history.length,periods,flow:gameFlow(g),shifts:shifts(g)};
}

export function lineupInsights(r){
 const qualified=u=>Math.min(u.off,u.def)>=lineupMinimum;
 function winner(rows,measure){
  const sorted=rows.slice().sort((a,b)=>measure(b)-measure(a));
  return sorted.length>1&&measure(sorted[0])-measure(sorted[1])>1e-6?sorted[0]:null;
 }
 const groups=r.units.filter(qualified);
 const rebounding=r.units.filter(u=>!u.unknown&&u.dreb+u.conceded>=lineupMinimum);
 const latest=r.latest,prior=r.prior;
 return {
  best:winner(groups,u=>u.net),worst:winner(groups,u=>-u.net),
  boards:winner(rebounding,u=>u.dreb/(u.dreb+u.conceded)),
  change:latest&&prior&&qualified(latest)&&qualified(prior)?latest.net-prior.net:null
 };
}

// Pool trips, not game averages. An unnamed or reassigned jersey cannot
// establish that a group of five is the same group across games.
export function seasonFive(g,games,players){
 const five=orderedFive(players);
 if(!five||!g.season||incomplete(g))return null;
 function names(game){
  return five.map(j=>game.ourRoster?.find(p=>p.jersey===j)?.name?.trim().toLowerCase());
 }
 const identity=names(g);
 if(!identity.every(Boolean))return null;
 const combined=groupRow(five);
 let count=0;
 for(const x of games){
  if(x.id===g.id||x.status!=='completed'||x.team!==g.team||x.season!==g.season||
   x.trackingProgram!==g.trackingProgram||!!x.practice!==!!g.practice||
   !x.gameDate||x.gameDate>g.gameDate||incomplete(x)||names(x).some((n,i)=>n!==identity[i]))continue;
  let matched=false;
  for(const p of x.possessions){
   if(p.voided||orderedFive(p.lineup)?.join('/')!==five.join('/'))continue;
   matched=true;
   if(p.teamSide==='offense'){combined.off++;combined.scored+=p.points;}
   else{combined.def++;combined.allowed+=p.points;}
  }
  if(matched)count++;
 }
 if(count<2||Math.min(combined.off,combined.def)<10)return null;
 return {...rates(combined),games:count};
}

// Keep scoreboard corrections separate from credited plays and recent possessions.
export function courtside(g){
 const log=g.possessions.filter(p=>!p.voided);
 const shiftsNow=shifts(g).filter(s=>s.change);
 const swing=shiftsNow[0];
 if(incomplete(g))return {swing,edges:[],players:[]};
 const all=scoringEdges(log,g.technicalFreeThrows);
 const edges=[all.find(x=>x.diff>0),all.find(x=>x.diff<0)].filter(Boolean);
 const players=[];
 for(const side of ['offense','defense']){
  const trips=log.filter(p=>p.teamSide===side),recent=trips.slice(-5);
  const scores=new Map();
  let unknown=0;
  function add(j,n,latest){
   if(!n)return;
   if(!/^\d{1,3}$/.test(j??'')){unknown+=n;return;}
   const row=scores.get(j)||{jersey:j,points:0,last:0};
   row.points+=n;
   if(latest)row.last+=n;
   scores.set(j,row);
  }
  for(const p of trips){
   let accounted=0;
   for(const e of p.playEvents||[]){
    const points=e.type==='ftMade'?1:/^made[123]$/.test(e.type)?Number(e.type.at(-1)):0;
    add(e.jersey,points,recent.includes(p));
    accounted+=points;
   }
   unknown+=Math.max(0,p.points-accounted);
  }
  for(const t of g.technicalFreeThrows||[])if(!t.voided&&t.made&&t.side===(side==='offense'?'our':'opponent'))add(t.jersey,1,false);
  const ranked=[...scores.values()].sort((a,b)=>b.points-a.points);
  const top=ranked.filter(r=>r.points===ranked[0].points);
  if(top.length)players.push({side,top,unknown,n:recent.length});
 }
 const boards=reboundRows(log);
 const impact=playerImpact(log,'offense').map(r=>{
  const b=boards.find(x=>x.jersey===r.jersey);
  return {...r,boards:b?b.oreb+b.dreb:0};
 });
 for(const b of boards)if(!impact.some(r=>r.jersey===b.jersey))impact.push({jersey:b.jersey,boards:b.oreb+b.dreb});
 const support=['boards','assist','steal','block'].flatMap(key=>{
  const value=Math.max(0,...impact.map(r=>r[key]||0));
  return value>=2?[{key,value,leaders:impact.filter(r=>r[key]===value).map(r=>r.jersey)}]:[];
 });
 const unit=orderedFive(g.lineup);
 let stretch;
 if(unit){
  const tail=[];
  for(let i=log.length-1;i>=0;i--){
   if(orderedFive(log[i].lineup)?.join(',')!==unit.join(','))break;
   tail.push(log[i]);
  }
  const stats=benchTotals(tail);
  if(stats.off&&stats.def)stretch={...stats,unit};
 }
 return {edges,players,swing,support,stretch};
}

// Keep streaks within one tracked group and period. An untracked possession
// interrupts a stretch even when the same five come back on the floor.
export function rotationStory(log){
 const stretches=[];
 let row,run=0,stops=0;
 for(const p of log){
  if(p.voided)continue;
  const five=orderedFive(p.lineup);
  if(!five){row=null;continue;}
  const key=five.join('/');
  if(!row||p.gapBefore||row.key!==key||row.period!==p.period){
   row={key,players:five,period:p.period,scored:0,allowed:0,off:0,def:0,losses:0,stops:0,best:0,worst:0,straight:0};
   stretches.push(row);
   stops=run=0;
  }
  if(p.teamSide==='offense'){
   row.off++;
   row.scored+=p.points;
   if(isTO(p))row.losses++;
   if(p.points)run=Math.max(0,run)+p.points;
  }else{
   row.def++;
   row.allowed+=p.points;
   if(p.points){stops=0;run=Math.min(0,run)-p.points;}
   else{row.stops++;stops++;}
  }
  row.best=Math.max(row.best,run);
  row.worst=Math.max(row.worst,-run);
  row.straight=Math.max(row.straight,stops);
 }
 const leaders=[];
 for(const [key,min] of [['best',5],['straight',3],['worst',5]]){
  const value=Math.max(0,...stretches.map(r=>r[key]));
  if(value<min)continue;
  const rows=stretches.filter(r=>r[key]===value);
  leaders.push({key,value,row:rows.at(-1),count:rows.length});
 }
 return {stretches,leaders};
}

// A possession-only window. Never bridge an unresolved tracking gap or
// count the tentative end of a miss that may still be an offensive rebound.
export function pulseWindow(game,scope,pending=false){
 const boundary=Math.max(-1,...(game.trackingGaps||[]).filter(x=>!x.resolved).map(x=>x.boundarySequence));
 const saved=pending?game.possessions.slice(0,-1):game.possessions;
 let trips=saved.filter(p=>!p.voided&&(boundary<0||p.sequence>boundary));
 if(scope==='period')trips=trips.filter(p=>p.period===game.period);
 if(scope==='recent')trips=trips.slice(-10);
 const teams=['offense','defense'].map(side=>{
  const log=trips.filter(p=>p.teamSide===side);
  return {n:log.length,points:sum(log),turnovers:log.filter(isTO).length,empty:log.filter(p=>!p.points).length};
 });
 const margins=[0];
 for(const p of trips)margins.push(margins.at(-1)+(p.teamSide==='offense'?p.points:-p.points));
 return {trips,teams,margins,afterGap:boundary>=0};
}

export function quickKey(event){
 if(event.repeat||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey||event.isComposing||event.defaultPrevented)return;
 return ({'2':'made2','3':'made3',j:'miss2',k:'miss3',t:'turnover'})[event.key];
}

// Input is the already filtered pulse window. Each side gets at most five
// completed trips, so an old stretch cannot drown out a recent adjustment.
export function benchCues(trips){
 const rows=[];
 const cue=(side,title,detail,keep=false)=>rows.push([title,detail,side,keep]);
 const ours=trips.filter(p=>!p.voided&&p.teamSide==='offense').slice(-5);
 const theirs=trips.filter(p=>!p.voided&&p.teamSide==='defense').slice(-5);
 if(ours.length>=3){
  const losses=ours.filter(isTO).length;
  const total=sum(ours);
  if(losses>=2)cue('Offense','Our turnovers',losses+' turnovers on our last '+ours.length+' possessions.');
  else if(total===0)cue('Offense','Our scoring drought',ours.length+' straight empty offensive trips.');
  else if(ours.length===5&&total>=7)cue('Offense','Our scoring',total+' points in our last five possessions.',true);
 }
 if(theirs.length>=3){
  const second=theirs.filter(p=>p.offensiveRebounds>0).length;
  const threes=shootingAttempts(theirs,'defense').filter(e=>e.type==='made3').length;
  const stops=theirs.filter(p=>!p.points).length;
  const detail=' on their last '+theirs.length+' possessions.';
  const scorer=opponentRead(theirs).find(x=>x.text.startsWith('#'));
  if(scorer)cue('Defense','Opponent '+scorer.text.split(' ')[0],scorer.text+detail);
  else if(threes>=2)cue('Defense','Opponent three-pointers',threes+' made threes'+detail);
  else if(second>=2)cue('Defense','Opponent second chances','Second chances on '+second+' of their last '+theirs.length+' possessions.');
  else if(!stops)cue('Defense','Opponent scoring','They scored on all '+theirs.length+' recent trips.');
  else if(stops>=4)cue('Defense','Our stops',stops+' stops'+detail,true);
 }
 return rows;
}
