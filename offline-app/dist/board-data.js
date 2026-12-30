import {study,windowGame,sinceTimeout,boardTracking} from './basketball.js';
import {courtFouls,shootingAttempts} from './court.js';
import {rows} from './objectives.js';
import {focusForSide} from './model.js';

const sides=['offense','defense'];
const count=(xs,fn)=>xs.filter(fn).length;
const pair=(a,b)=>'Us '+a+' · Them '+b;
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
 const recap=last.map(ps=>ps.length?count(ps,p=>p.points>0)+' of '+ps.length:'—');
 if(recent.length){
  data.recent=['Scored on '+recap[0],'Opponent scored on '+recap[1],last.map((ps,i)=>(i?'Them':'Us')+' · '+(ps.map(p=>p.turnover||p.forcedTurnover?'Turnover':p.points+' pts').join(' → ')||'No possessions yet'))];
  const defense=recent.filter(p=>p.teamSide==='defense');
  let stops=0;
  for(const p of [...defense].reverse()){if(p.points)break;stops++;}
  if(defense.length)data.stops=[stops+' straight',count(last[1],p=>!p.points)+' stops in their last '+last[1].length,[count(defense,p=>!p.points)+' stops in '+defense.length+' defensive possessions since last gap']];
 }
 if(log.length){
  const quarter=g.period;
  data.losses=[pair(a.turnovers,b.turnovers),'Our last '+last[0].length+' · '+count(last[0],p=>p.turnover)+' turnovers',
   [...a.types.map(t=>t.label+' · '+t.n),'Our turnovers in period '+quarter+' · '+count(ours,p=>p.period===quarter&&p.turnover),
    boundary<0?'Opponent points after our turnovers · '+b.after:'Points after turnovers unavailable across tracking gaps',
    'Our points after their turnovers · '+(boundary<0?a.after:'—')]];
 }
 if(boardTracking(g)&&log.length){
  data.boards=[pair(a.rebounds+b.defensive,b.rebounds+a.defensive),a.unknown+b.unknown?(a.unknown+b.unknown)+' missed shots unresolved':'Recorded rebounds',
   ['Offensive · '+pair(a.rebounds,b.rebounds),'Defensive · '+pair(b.defensive,a.defensive)]];
  data.second=[pair(a.second,b.second),'Points after an offensive board',['Possessions with an offensive rebound · '+pair(a.secondTrips,b.secondTrips)]];
 }
 if(a.fg.total+b.fg.total)data.shots=[pair(pct(a.fg),pct(b.fg)),'Field goals made / attempted',['Twos · '+pair(pct(a.two),pct(b.two)),'Threes · '+pair(pct(a.three),pct(b.three))]];
 if(a.ft.total+b.ft.total)data.ft=[pair(pct(a.ft),pct(b.ft)),'Made / attempted',['Misses · '+pair(a.ft.total-a.ft.made,b.ft.total-b.ft.made)]];
 const paint=attempts.map(xs=>xs.filter(e=>e.type==='made2'&&e.spot));
 if(paint.flat().length){
  const inPaint=e=>Math.abs(e.spot.x-250)<=60&&e.spot.y<=190;
  data.paint=[pair(...paint.map(xs=>2*count(xs,inPaint))),paint.flat().length+' of '+(a.two.made+b.two.made)+' made twos mapped',['Includes only two-point makes with a location inside the lane.']];
 }else data.paint=['No mapped makes','Add shot locations for twos'];
 const fast=lists.map(xs=>xs.filter(p=>p.transition));
 if(fast.flat().length)data.transition=[pair(...fast.map(sum)),'Tagged fast-break points',['Fast breaks · '+pair(...fast.map(xs=>xs.length))]];
 const players=[],fouls=[],calls=new Map(),tags=[];
 for(const [i,side] of sides.entries()){
  const who=i?'Their':'Our';
  const foulsByPlayer=courtFouls(g.draft&&view!=='half'?[...log,g.draft]:log,side);
  for(const [j,n] of foulsByPlayer.rows)if(j)fouls.push({n,text:who+' #'+j+' · '+n+' fouls'});
  const totals=new Map();
  for(const p of last[i])for(const e of p.playEvents||[]){
   const pts=e.type==='ftMade'?1:/^made[123]$/.test(e.type)?Number(e.type.at(-1)):0;
   if(pts&&e.jersey)totals.set(e.jersey,(totals.get(e.jersey)||0)+pts);
  }
  for(const [j,n] of totals)players.push({n,text:who+' #'+j+' · '+n+' of '+sum(last[i])+' pts'});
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
 for(const [id,items,label] of [['players',players,'Last five possessions per team'],['fouls',fouls,'Recorded player fouls']]){
  const lines=items.sort((x,y)=>y.n-x.n).map(x=>x.text);
  if(lines.length)data[id]=[lines[0],label,lines];
 }
 const goals=rows(g).filter(o=>o.active!==false);
 const goalLines=goals.map(o=>o.label+' · '+(o.goalType==='comparison'?pair(o.our,o.opponent):o.measured?o.value+(o.unit==='percentage'?'%':''):'—')+' · '+o.status);
 if(goals.length){
  const graded=goals.filter(o=>!o.incomplete&&['On target','Off target'].includes(o.status));
  data.goals=[graded.length?count(graded,o=>o.status==='On target')+' of '+graded.length+' on target':goals.length+' tracked',goalLines[goals.findIndex(o=>o.status==='Off target')]||goalLines[0],goalLines];
 }else data.goals=['No goals set','Add game objectives to track targets'];
 const custom=[...tags,...goalLines.filter((_,i)=>!goals[i].automatic)];
 if(custom.length)data.tags=[custom[0],custom.length+' tracked items',custom];
 const unit=key(g.lineup),stretch=[];
 if(unit&&view!=='half')for(const p of [...recent].reverse()){
  if(key(p.lineup)!==unit||p.period!==g.period)break;
  stretch.push(p);
 }
 if(stretch.length)data.five=[pair(...sides.map(s=>sum(stretch.filter(p=>p.teamSide===s)))),stretch.length+' consecutive possessions this period',[g.lineup.map(j=>'#'+j).join(' · ')]];
 const since=view!=='half'&&sinceTimeout(base,checkpoint);
 if(since?.gap)data.since=['Tracking gap','Comparison paused'];
 if(since&&!since.gap)data.since=[pair(since.us,since.them),'Since last timeout report',[since.losses+' turnovers · '+since.stops+' stops']];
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
