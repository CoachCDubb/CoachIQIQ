import {study,windowGame,sinceTimeout,boardTracking} from './basketball.js';
import {courtFouls,shootingAttempts} from './court.js';
import {rows} from './objectives.js';
import {focusForSide} from './model.js';

const sides=['offense','defense'];
const count=(xs,fn)=>xs.filter(fn).length;
const pair=(a,b)=>'Us '+a+' · Opponent '+b;
const units=(n,word)=>n+' '+word+(n===1?'':'s');
const span=n=>n===1?'last possession':'last '+n+' possessions';
const pct=s=>s.total?s.made+'/'+s.total:'—';
const sum=ps=>ps.reduce((n,p)=>n+p.points,0);
const key=unit=>unit?.length===5?[...unit].sort().join('/'):null;
export function facts(source,view,pending=false,checkpoint){
 const base=pending?{...source,possessions:source.possessions.slice(0,-1)}:source;
 const g=view==='half'?windowGame(base,'first'):base;
 if(view==='half'){
  g.period=Math.min(base.period,base.gameFormat==='Halves'?1:2);
  g.objectiveEvents=(base.objectiveEvents||[]).filter(e=>e.period<=g.period);
 }
 const log=g.possessions.filter(p=>!p.voided);
 const boundary=Math.max(-1,...(g.trackingGaps||[]).filter(x=>!x.resolved).map(x=>x.boundarySequence));
 const recent=log.filter(p=>p.sequence>boundary);
 const lists=sides.map(side=>log.filter(p=>p.teamSide===side));
 const [ours,theirs]=lists;
 const last=sides.map(side=>recent.filter(p=>p.teamSide===side).slice(-5));
 const [a,b]=sides.map(side=>study(log,side,g.technicalFreeThrows));
 const attempts=sides.map(side=>shootingAttempts(log,side,g.technicalFreeThrows));
 const data={
  recent:['Waiting for plays','Complete a possession'],
  players:['No credited points','Assign a scorer to a basket'],
  plays:['No play tags','Tag a situation or custom play'],
  tags:['No tags recorded','Use focus tags or manual goals'],
  five:view==='half'?['Live lineup only','Switch to Live to see the current five']:['No lineup sample','Record a possession with five selected'],
  since:view==='half'?['Live comparison only','Switch to Live for the latest timeout']:['Waiting for plays','Record a timeout report and the next play'],
  stops:['Waiting for defense','Complete a defensive possession'],
  shots:['No attempts','Record a made or missed field goal'],
  ft:['No attempts','Record free throws'],
  boards:['No rebound data','Track rebounds on missed shots'],
  fouls:['No credited fouls','Assign a foul to a player'],
  transition:['No fast breaks tagged','Tag transition possessions'],
  second:['No rebound data','Track offensive rebounds']
 };
 const recap=last.map((ps,i)=>ps.length?(i?'Opponent':'We')+' scored on '+count(ps,p=>p.points>0)+' of '+ps.length:(i?'Opponent has':'We have')+' no possessions yet');
 if(recent.length){
  data.recent=[...recap,['Each team’s possessions, oldest to newest',...last.map((ps,i)=>(i?'Opponent':'Us')+' · '+(ps.map(p=>p.turnover||p.forcedTurnover?'Turnover':units(p.points,'point')).join(' · ')||'No possessions yet'))]];
  const defense=recent.filter(p=>p.teamSide==='defense');
  let stops=0;
  for(const p of [...defense].reverse()){if(p.points)break;stops++;}
  if(defense.length)data.stops=[units(stops,'straight stop'),units(count(last[1],p=>!p.points),'stop')+' in their '+span(last[1].length),[count(defense,p=>!p.points)+' stops in '+defense.length+' defensive possessions'+(boundary<0?'':' since tracking resumed')]];
 }
 if(log.length){
  const quarter=g.period;
  data.losses=[pair(a.turnovers,b.turnovers),last[0].length?units(count(last[0],p=>p.turnover),'turnover')+' in our '+span(last[0].length):'No recent possessions for us',
   [...(a.types.length?['Our turnover causes']:[]),...a.types.map(t=>t.label+' · '+t.n),'Our turnovers in period '+quarter+' · '+count(ours,p=>p.period===quarter&&p.turnover),
    boundary<0?'Opponent points after our turnovers · '+b.after:'Points after turnovers unavailable across tracking gaps',
    'Our points after their turnovers · '+(boundary<0?a.after:'—')]];
 }
 if(boardTracking(g)&&log.length){
  const share=(label,won,lost)=>won+lost?[label+' · We got '+won+' of '+(won+lost)+' recorded rebounds ('+Math.round(100*won/(won+lost))+'%)']:[];
  data.boards=[pair(a.rebounds+b.defensive,b.rebounds+a.defensive),a.unknown+b.unknown?'No rebound recorded for '+units(a.unknown+b.unknown,'missed shot'):'Recorded rebounds',
   ['Offensive · '+pair(a.rebounds,b.rebounds),'Defensive · '+pair(b.defensive,a.defensive),
    ...share('After our misses',a.rebounds,a.defensive),...share('After their misses',b.defensive,b.rebounds)]];
  data.second=[pair(a.second,b.second),'Points after an offensive board',['Possessions with an offensive rebound · '+pair(a.secondTrips,b.secondTrips)]];
 }
 if(a.fg.total+b.fg.total)data.shots=[pair(pct(a.fg),pct(b.fg)),'Field goals made / attempted',['Twos · '+pair(pct(a.two),pct(b.two)),'Threes · '+pair(pct(a.three),pct(b.three))]];
 if(a.ft.total+b.ft.total)data.ft=[pair(pct(a.ft),pct(b.ft)),'Made / attempted',['Misses · '+pair(a.ft.total-a.ft.made,b.ft.total-b.ft.made)]];
 const paint=attempts.map(xs=>xs.filter(e=>e.type==='made2'&&e.spot));
 if(paint.flat().length){
  const inPaint=e=>Math.abs(e.spot.x-250)<=60&&e.spot.y<=190;
  const missing=a.two.made+b.two.made-paint.flat().length;
  const points=paint.map(xs=>2*count(xs,inPaint));
  const note=missing?'Missing locations for '+units(missing,'made 2-point shot'):
   points.some(Boolean)?'All made 2-point shots have locations':'All made 2-point shots were outside the paint';
  data.paint=[pair(...points),note,['Includes only two-point makes with a location inside the lane.']];
 }else data.paint=['No made shots with locations','Record where each 2-point shot went in'];
 const fast=lists.map(xs=>xs.filter(p=>p.transition));
 if(fast.flat().length)data.transition=[pair(...fast.map(sum)),'Tagged fast-break points',['Fast breaks · '+pair(...fast.map(xs=>xs.length))]];
 const players=[],fouls=[],calls=new Map(),tags=[];
 for(const [i,side] of sides.entries()){
  const who=i?'Their':'Our';
  const foulsByPlayer=courtFouls(g.draft&&view!=='half'?[...log,g.draft]:log,side);
  for(const [j,n] of foulsByPlayer.rows)if(j)fouls.push({n,text:who+' #'+j+' has '+units(n,'foul')});
  const totals=new Map();
  for(const p of last[i])for(const e of p.playEvents||[]){
   const pts=e.type==='ftMade'?1:/^made[123]$/.test(e.type)?Number(e.type.at(-1)):0;
   if(pts&&e.jersey)totals.set(e.jersey,(totals.get(e.jersey)||0)+pts);
  }
  for(const [j,n] of totals)players.push({n,text:who+' #'+j+' scored '+n+' of '+(i?'their':'our')+' '+units(sum(last[i]),'point')});
  for(const tag of focusForSide(g,side)){
   const n=lists[i].reduce((acc,p)=>acc+(['transition','rightHandDrive'].includes(tag.type)?Number(!!p[tag.type]):count(p.playEvents||[],e=>e.type===tag.type&&(tag.type!=='customTag'||tag.label===e.label))),0);
   if(n)tags.push((i?'Defense':'Offense')+' · '+tag.label+' · '+n);
  }
 }
 for(const p of ours)for(const label of new Set([...(p.situations||[]),...(p.playEvents||[]).filter(e=>e.type==='customTag').map(e=>e.label)])){
  if(!calls.has(label))calls.set(label,[]);
  calls.get(label).push(p);
 }
 const plays=[...calls].sort((x,y)=>y[1].length-x[1].length).map(([name,ps])=>name+' · '+count(ps,p=>p.points>0)+' of '+ps.length+' scored');
 if(plays.length)data.plays=[plays[0],'Tagged situations & custom labels',plays];
 for(const [id,items,label] of [['players',players,last[0].length===last[1].length?'Each team’s '+span(last[0].length):'Last '+units(last[0].length,'possession')+' for us · '+units(last[1].length,'possession')+' for them'],['fouls',fouls,'Recorded player fouls']]){
  const lines=items.sort((x,y)=>y.n-x.n).map(x=>x.text);
  if(lines.length)data[id]=[lines[0],label,lines.slice(1)];
 }
 const goals=rows(g).filter(o=>o.active!==false);
 const goalLines=goals.map(o=>{
  const unit=o.unit==='percentage'?'%':'';
  const target=['minimum','maximum'].includes(o.goalType)?' · Goal '+(o.goalType==='minimum'?'at least ':'at most ')+o.target+unit:'';
  return o.label+' · '+(o.goalType==='comparison'?pair(o.our,o.opponent):o.measured?o.value+unit:'Waiting for data')+target+' · '+o.status;
 });
 if(goals.length){
  const graded=goals.filter(o=>!o.incomplete&&['On target','Off target'].includes(o.status));
  data.goals=[graded.length?count(graded,o=>o.status==='On target')+' of '+graded.length+' on target':units(goals.length,'goal')+' tracked',goalLines[goals.findIndex(o=>o.status==='Off target')]||goalLines[0],goalLines];
 }else data.goals=['No goals set','Add game objectives to track targets'];
 const custom=[...tags,...goalLines.filter((_,i)=>!goals[i].automatic)];
 if(custom.length)data.tags=[custom[0],units(custom.length,'tracked item'),custom];
 const unit=key(g.lineup),stretch=[];
 if(unit&&view!=='half')for(const p of [...recent].reverse()){
  if(key(p.lineup)!==unit||p.period!==g.period)break;
  stretch.push(p);
 }
 if(stretch.length)data.five=[pair(...sides.map(s=>sum(stretch.filter(p=>p.teamSide===s)))),units(stretch.length,'consecutive possession')+' this period',[g.lineup.map(j=>'#'+j).join(' · ')]];
 const since=view!=='half'&&sinceTimeout(base,checkpoint);
 if(since?.gap)data.since=['Tracking gap','Comparison paused'];
 if(since&&!since.gap)data.since=[pair(since.us,since.them),'Since last timeout report',[units(since.losses,'turnover')+' by us · '+units(since.stops,'defensive stop')]];
 // Insert technical scores at their recorded boundaries before counting a run.
 const scores=[];
 const tech=new Map();
 for(const ft of g.technicalFreeThrows||[])if(!ft.voided&&ft.made&&ft.boundarySequence>boundary){
  const list=tech.get(ft.boundarySequence)||[];
  list.push({teamSide:ft.side==='our'?'offense':'defense',points:1});tech.set(ft.boundarySequence,list);
 }
 scores.push(...(tech.get(0)||[]));
 for(const p of g.possessions){
  if(!p.voided&&p.sequence>boundary&&p.points)scores.push(p);
  scores.push(...(tech.get(p.sequence)||[]));
 }
 if(scores.length){
  const side=scores.at(-1).teamSide;
  let n=0;
  for(const score of scores.reverse()){if(score.teamSide!==side)break;n+=score.points;}
  data.run=[(side==='offense'?'Us':'Opponent')+' '+n+'–0','Unanswered points',['Recorded baskets and free throws only. Score corrections excluded.']];
 }
 return data;
}

const flagCard={run:'run',losses:'losses',periodLoss:'losses',dry:'recent',leak:'recent',foul:'fouls',solo:'players',shot:'players',boards:'boards',glass:'boards',ftMiss:'ft',transition:'transition',rim:'paint',paint:'tags',outside:'shots',kill:'stops',goal:'goals',standard:'goals',pressure:'losses',swing:'recent'};

// Alerts are ranked. Keep the first trigger visible even when the card’s
// ordinary summary uses a different time window or a different player.
export function highlightCards(data,active,describe=h=>h.title){
 const flags=new Set(),extras=new Map();
 for(const h of active){
  const id=flagCard[h.key.split(':')[0]];
  if(!id)continue;
  const message=describe(h);
  if(flags.has(id)){
   if(!extras.has(id))extras.set(id,new Set());
   if(data[id][0]!==message)extras.get(id).add(message);
   continue;
  }
  flags.add(id);
  const [value,note,lines=[]]=data[id]||[];
  const player=id==='players';
  const swing=h.key.startsWith('swing:')&&message.includes(' and ');
  const [headline,comparison]=swing?message.split(' and '):[message];
  const details=player?[note,value,...lines]:swing?[value,note,...lines]:[note,...lines];
  const context=swing?comparison.replace(' in the previous 5',comparison.startsWith('1 ')?' point in the previous 5 possessions':' points in the previous 5 possessions'):
   player?'Tap for recent scoring by player':value||'Tap for details';
  data[id]=[headline,context,[...new Set(details.filter(line=>line&&line!==message))]];
  if(swing&&h.key.endsWith(':up'))data[id].improved=true;
 }
 for(const [id,more] of extras)if(more.size)data[id][2].push('Other active alerts',...more);
 return flags;
}
