import {boardTracking,shifts} from './basketball.js';
import {standards} from './program.js';
import {courtFouls} from './court.js';
import {playerLabel} from './credit.js';
import {rows} from './objectives.js';

import {rules} from './boards.js';
export {rules};
let preferences=()=>null;
export function boardReader(read){preferences=read;}
export const modes={facts:'Facts only',insights:'Facts + insights',suggestions:'Facts + coaching suggestions'};
export function mode(g){
 const value=preferences(g)?.mode||g.alertSettings?.mode;
 return typeof value==='string'&&Object.hasOwn(modes,value)?value:'insights';
}
export function details(g,h){
 const choice=mode(g);
 return [choice!=='facts'&&h.evidence,choice==='suggestions'&&h.tip].filter(Boolean);
}
function shotDetail(events){
 const parts=[];
 const twos=events.filter(e=>e.type.endsWith('2'));
 const threes=events.filter(e=>e.type.endsWith('3'));
 const ft=events.filter(e=>e.type==='ftMade');
 const singles=events.filter(e=>e.type==='made1');
 const paint=twos.filter(e=>e.spot&&Math.abs(e.spot.x-250)<=60&&e.spot.y<=190);
 if(twos.length)parts.push(twos.length+' two-pointer'+(twos.length===1?'':'s'));
 if(threes.length)parts.push(threes.length+' three-pointer'+(threes.length===1?'':'s'));
 if(ft.length)parts.push(ft.length+' free throw'+(ft.length===1?'':'s'));
 if(singles.length)parts.push(singles.length+' single-point scores');
 if(paint.length)parts.push(paint.length+' in the paint');
 return parts.join(' · ');
}
function tripDetail(ps){
 if(!ps.length)return '';
 return sum(ps)+' points on '+ps.length+' trips · '+rate(ps).toFixed(2)+' PPP';
}
export function settings(g){
 const overrides=preferences(g)?.alerts;
 return Object.fromEntries(Object.entries(rules).map(([id,[,base,max,step=1]])=>{
  const option=overrides?.[id];
  const n=option?option[0]==='off'?0:option[1]:g.alertSettings?.[id];
  return [id,Number.isFinite(n)&&n>=0&&n<=max&&Number.isInteger(n*10)&&Number.isInteger(n*10/(step*10))?n:base];
 }));
}
const sum=(ps,fn=p=>p.points)=>ps.reduce((n,p)=>n+Number(fn(p)||0),0);
function streak(list,test){
 let n=0;
 for(let i=list.length-1;i>=0&&test(list[i]);i--)n++;
 return n;
}
const tagged=(p,key)=>p[key]||p.trackedTags?.includes(key);
const rate=ps=>sum(ps)/ps.length;
const shot=e=>/^(made|miss)[23]$/.test(e.type);
const metrics={
 boards:['offensive rebounds allowed',p=>p.offensiveRebounds,'offensiveRebound'],
 losses:['turnovers',p=>p.turnover],paint:['paint touches',p=>p.paintTouch,'paintTouch'],
 defense:['points allowed',p=>p.points],offense:['points scored',p=>p.points]
};
// Only connect consecutive recorded trips within the same period and after the last gap.
function turnoverRead(log,last){
 const losses=last.filter(p=>p.turnover);
 const live=losses.filter(p=>p.ball==='Live').length;
 const causes=new Map();
 const following=[];
 for(const p of losses){
  if(p.cause&&p.cause!=='Other')causes.set(p.cause,(causes.get(p.cause)||0)+1);
  const next=log[log.indexOf(p)+1];
  if(next?.teamSide==='defense'&&next.period===p.period)following.push(next);
 }
 const [cause,n]=[...causes].sort((a,b)=>b[1]-a[1])[0]||[];
 const detail=[];
 if(n>=2)detail.push(cause+' ×'+n);
 if(live)detail.push(live+' live-ball');
 if(following.length)detail.push(sum(following)+' points allowed on '+following.length+' ensuing trips');
 const tip=n>=2&&cause==='Bad pass'?'Where did the passing window close? Check the receiver and the nearest outlet.':
  live>=2?'Who protects the basket when we lose a live ball?':'Where did possession break down on those turnovers?';
 return {tip,evidence:detail.join(' · ')||tripDetail(last)};
}
function glassRead(trips){
 const chances=trips.filter(p=>p.offensiveRebounds);
 let points=0,tracked=0;
 for(const p of chances){
  const events=p.playEvents||[],start=events.findIndex(e=>e.type==='offensiveRebound');
  if(start<0)continue;
  const value=e=>e.type==='ftMade'?1:/^made[123]$/.test(e.type)?Number(e.type.at(-1)):0;
  if(sum(events,value)!==p.points)continue;
  tracked++;
  points+=sum(events.slice(start+1),value);
 }
 const repeat=chances.filter(p=>p.offensiveRebounds>1).length;
 const detail=[chances.length+' of 5 trips extended'];
 if(tracked===chances.length)detail.push(points+' second-chance points');
 return {evidence:detail.join(' · '),tip:repeat?'Who finds the next rebounder when the first putback misses?':'Check who picks up the shooter and who finds the weak-side rebounder.'};
}
function droughtRead(trips){
 const misses=trips.flatMap(p=>p.playEvents||[]).filter(e=>/^miss[23]$/.test(e.type));
 const tough=misses.filter(e=>['Tough','Poor'].includes(e.quality)).length;
 const good=misses.filter(e=>['Great','Good'].includes(e.quality)).length;
 const losses=sum(trips,p=>p.turnover);
 const detail=[losses+' turnovers',misses.length+' recorded FG misses'];
 if(tough)detail.push(tough+' graded tough or poor');
 if(good)detail.push(good+' graded good or great');
 const tip=losses>=2?'What is keeping us from getting a shot? Check the last two turnovers.':
  tough>=2&&tough>good?'Where was the extra pass available before the difficult shots?':
  good>=2&&good>tough?'Are those still the looks we want? Check the shot quality before changing the action.':
  'Are we losing the ball, settling, or missing good looks?';
 return {tip,evidence:detail.join(' · ')};
}
export function evaluate(g){
 const cfg=settings(g),out=[];
 const focus=g.focusBySide?.offense||g.focus;
 if(focus&&!focus.some(t=>t.type==='paintTouch'))cfg.paint=cfg.lift=0;
 if(!boardTracking(g))cfg.boards=cfg.glass=0;
 const all=g.possessions.filter(p=>!p.voided);
 const gap=(g.trackingGaps||[]).reduce((n,x)=>x.resolved?n:Math.max(n,x.boundarySequence),-1);
 const log=all.filter(p=>p.sequence>gap);
 const ours=log.filter(p=>p.teamSide==='offense'),theirs=log.filter(p=>p.teamSide==='defense');
 function add(key,rank,title,tip,side='defense',metric=side,evidence=''){
  out.push({key,rank,title,tip,side,metric,evidence});
 }
 const halves=g.gameFormat==='Halves';
 const thresholds=[cfg.late, ...(!halves&&g.period===1?[cfg.early]:[]),...(g.period<=(halves?1:2)?[cfg.half]:[])].filter(Boolean);
 for(const side of ['offense','defense']){
  const us=side==='offense',team=us?g.team:g.opponent;
  const name=j=>team+' '+playerLabel(g,us?'us':'opponent',j);
  const fouls=courtFouls(g.status==='live'&&g.draft?[...all,g.draft]:all,side);
  for(const [j,n] of fouls.rows){
   if(j&&thresholds.length&&n>=Math.min(...thresholds,g.program?.limit??Infinity))add('foul:'+side+':'+j+':'+n,n>=g.program?.limit?(us?110:101):us?(cfg.late&&n>=cfg.late?100:84):69,
    name(j)+' · '+n+' fouls'+(n>=g.program?.limit?' · check foul limit':''),n>=g.program?.limit?'Verify eligibility with the scorer.':us?'Check the foul count and consider a substitution.':'Check who is on the floor. Consider attacking this matchup.',us?'defense':'offense',undefined,(halves?'Half ':'Period ')+g.period+' · '+team+' has '+fouls.total+' recorded fouls this game');
  }
  const attempts=new Map(),shots=[];
  for(const p of (us?ours:theirs))for(const e of p.playEvents||[]){
   if(!shot(e))continue;
   shots.push(e);
   if(!e.jersey){attempts.clear();continue;}
   if(!attempts.has(e.jersey))attempts.set(e.jersey,[]);
   attempts.get(e.jersey).push(e);
  }
  for(const [j,list] of attempts){
   const made=list.at(-1).type.startsWith('made'),limit=made?cfg.hot:cfg.cold;
   const n=streak(list,e=>e.type.startsWith('made')===made);
   if(limit&&n>=limit)add('shot:'+side+':'+j+':'+made,us?(made?49:64):(made?89:55),
    name(j)+' · '+n+' straight '+(made?'makes':'misses'),
    us?(made?'Can we create that same look again?':'What changed about the looks this player is getting?'):
    (made?'Where is this player getting open?':'Are these the shots we want to allow?'),side,side,shotDetail(list.slice(-n)));
  }
  if(us&&cfg.outside){
   const threes=shots.filter(e=>e.type.endsWith('3')).slice(-9);
   const misses=threes.filter(e=>e.type==='miss3').length;
   if(threes.length===9&&misses>=cfg.outside)add('outside',66,misses+' misses in our last 9 threes','Are we getting the perimeter looks we want?',side,side,Math.round((9-misses)*100/9)+'% from three in that sample');
  }
  if(!us&&cfg.rim){
   const located=shots.filter(e=>e.spot).slice(-7);
   const makes=located.filter(e=>e.type==='made2'&&Math.abs(e.spot.x-250)<=60&&e.spot.y<=190).length;
   if(located.length===7&&makes>=cfg.rim)add('rim',86,makes+' paint makes in their last 7 located shots','Where are the openings into the lane?',side,side,2*makes+' points from those paint makes');
  }
 }
 // Build the scoring order without counting technical score adjustments twice.
 const scores=[],tech=new Map();
 for(const e of g.technicalFreeThrows||[])if(e.made&&!e.voided&&e.boundarySequence>gap){
  if(!tech.has(e.boundarySequence))tech.set(e.boundarySequence,[]);
  tech.get(e.boundarySequence).push(e);
 }
 function technical(n){for(const e of tech.get(n)||[])scores.push({side:e.side==='our'?'offense':'defense',n:1,j:e.jersey,event:{type:'ftMade'}});}
 technical(0);
 for(const p of g.possessions){
  if(!p.voided&&p.sequence>gap&&p.points){
   const events=(p.playEvents||[]).filter(e=>/^made[123]$|^ftMade$/.test(e.type))
    .map(e=>({side:p.teamSide,n:e.type==='ftMade'?1:Number(e.type.at(-1)),j:e.jersey,event:e}));
   if(sum(events,e=>e.n)===p.points)scores.push(...events);
   else scores.push({side:p.teamSide,n:p.points});
  }
  technical(p.sequence);
 }
 for(const side of ['offense','defense']){
  const us=side==='offense',team=us?g.team:g.opponent;
  const last=scores.filter(e=>e.side===side).at(-1);
  if(!last)continue;
  let run=0,solo=0;
  const individual=[],unanswered=[];
  for(let i=scores.length-1;i>=0&&scores[i].side===side;i--){run+=scores[i].n;unanswered.push(scores[i]);}
  for(let i=scores.length-1;i>=0&&last.j;i--){
   if(scores[i].side!==side)continue;
   if(scores[i].j!==last.j)break;
   solo+=scores[i].n;individual.push(scores[i].event);
  }
  if(cfg.run&&run>=cfg.run)add('run:'+side,us?51:95,team+' · '+run+'–0 run',us?'What has worked on these trips?':'What has changed since our last score?',side,side,unanswered.every(e=>e.event)?shotDetail(unanswered.map(e=>e.event)):'Includes scoring without a shot breakdown.');
  if(cfg.solo&&solo>=cfg.solo)add('solo:'+side+':'+last.j,us?54:91,(us?'Our ':'Opponent ')+playerLabel(g,us?'us':'opponent',last.j)+(us?' scored our last ':' scored their team’s last ')+solo+' points',us?'Can we keep creating the looks this player is converting?':'Where is this player finding scoring chances?',side,side,shotDetail(individual));
 }
 const stops=streak(theirs,p=>!p.points),kills=cfg.kill?Math.floor(stops/cfg.kill):0;
 if(cfg.kill&&kills)add('kill:'+kills,58,(g.program?.kill?g.program.kill+' × '+kills:kills===1?'Kill':kills===2?'Double kill':kills+' kills')+' · '+stops+' straight stops','Keep communicating and finish the next stop with a rebound.');
 const dry=streak(ours,p=>!p.points),leak=streak(theirs,p=>p.points>0);
 if(cfg.dry&&dry>=cfg.dry){
  const read=droughtRead(ours.slice(-dry));
  add('dry',82,dry+' empty offensive trips',read.tip,'offense','offense',read.evidence);
 }
 if(cfg.leak&&leak>=cfg.leak)add('leak',88,'They scored on '+leak+' straight trips','Where did the first advantage come from on the last two scores?');
 const periodLoss=ours.filter(p=>p.period===g.period&&p.turnover).length;
 if(cfg.periodLoss&&periodLoss>=cfg.periodLoss)add('periodLoss:'+g.period,86,periodLoss+' turnovers this period','','offense','losses');
 const free=[];
 const technicalByBoundary=new Map();
 for(const e of g.technicalFreeThrows||[])if(!e.voided&&e.side==='our'&&e.boundarySequence>gap){
  const items=technicalByBoundary.get(e.boundarySequence)||[];
  items.push(e.made);technicalByBoundary.set(e.boundarySequence,items);
 }
 free.push(...(technicalByBoundary.get(0)||[]));
 for(const p of g.possessions){
  if(!p.voided&&p.sequence>gap&&p.teamSide==='offense')for(const e of p.playEvents||[])if(['ftMade','ftMiss'].includes(e.type))free.push(e.type==='ftMade');
  free.push(...(technicalByBoundary.get(p.sequence)||[]));
 }
 const missesFT=streak(free,x=>!x);
 if(cfg.ftMiss&&missesFT>=cfg.ftMiss)add('ftMiss',77,missesFT+' straight missed free throws','','offense');
 const last=ours.slice(-5),def=theirs.slice(-5);
 const losses=sum(last,p=>p.turnover),boards=sum(def,p=>p.offensiveRebounds);
 if(cfg.losses&&last.length===5&&losses>=cfg.losses){
  const read=turnoverRead(log,last);
  add('losses',87,losses+' turnovers in 5 trips',read.tip,'offense','losses',read.evidence);
 }
 if(cfg.losses&&last.length===5){
  const counts=new Map();
  for(const p of last)for(const e of p.playEvents||[])if(e.type==='turnoverCommitted'&&e.jersey)counts.set(e.jersey,(counts.get(e.jersey)||0)+1);
  for(const [j,n] of counts)if(n>=cfg.losses){
   const alert=out.find(a=>a.key==='losses');
   if(alert)alert.title=playerLabel(g,'us',j)+' · '+n+' turnovers in 5 team trips';
  }
 }
 if(cfg.boards&&def.length===5&&boards>=cfg.boards){
  const read=glassRead(def);
  add('boards',90,boards+' offensive rebounds allowed in 5 trips',read.tip,'defense','boards',read.evidence);
 }
 const forced=sum(theirs.slice(-7),p=>p.forcedTurnover),glass=sum(ours.slice(-6),p=>p.offensiveRebounds>0);
 if(cfg.pressure&&theirs.length>=7&&forced>=cfg.pressure)add('pressure',48,forced+' turnovers forced in 7 trips','Keep pressure on the ball without losing containment.');
 if(cfg.glass&&ours.length>=6&&glass>=cfg.glass)add('glass',46,'Offensive boards on '+glass+' of 6 trips','Keep attacking the glass with floor balance.','offense');
 const noTouch=streak(ours,p=>tagged(p,'paintTouch')&&!p.paintTouch);
 const touched=g.status==='live'&&g.draft?.teamSide==='offense'&&(g.draft.paintTouch||g.draft.playEvents?.some(e=>e.type==='paintTouch'));
 if(cfg.paint&&!touched&&noTouch>=cfg.paint)add('paint',73,noTouch+' completed possessions without a recorded paint touch','Where can we create a paint touch in our offense?','offense','paint');
 const covered=ours.filter(p=>tagged(p,'paintTouch')),inside=covered.filter(p=>p.paintTouch),other=covered.filter(p=>!p.paintTouch);
 if(cfg.lift&&inside.length>=4&&other.length>=4&&rate(inside)-rate(other)>=cfg.lift)
  add('lift',47,'Paint touch '+rate(inside).toFixed(2)+' PPP ('+inside.length+') vs '+rate(other).toFixed(2)+' ('+other.length+')','Check which paint entries created a good look. This is a recorded sample.','offense');
 const transition=sum(theirs.filter(p=>p.period===g.period&&p.transition));
 if(cfg.transition&&transition>=cfg.transition)add('transition:'+g.period,81,transition+' transition points allowed this period','Who is responsible for getting back on these trips?');
 const drives=streak(theirs,p=>p.rightHandDrive&&p.points>0);
 if(cfg.drive&&drives>=cfg.drive)add('drive',85,drives+' straight scoring trips with right-hand drives','Where is the first advantage on these drives?');
 const ppp=rate(theirs.slice(-10));
 if(cfg.efficiency&&theirs.length>=10&&ppp>cfg.efficiency)add('efficiency',76,ppp.toFixed(2)+' PPP allowed over 10 trips','Review where the best opponent looks are coming from.');
 if(cfg.goal&&log.length>=cfg.goal&&g.objectives?.length)for(const o of rows(g)){
  if(o.status==='On target')add('goal:'+o.id,43,o.label+' · on target','Keep checking this game-plan objective.','offense');
 }
 for(const r of standards(g))if(r.status==='Off target')add('standard:'+r.k,74,r.title,r.cue||'Review the last few trips against your goal.',r.side,'standard',r.sample);
 // One change at a time. Existing run and streak alerts already cover those cases.
 if(cfg.swing){
  const move=shifts(g).find(x=>Math.abs(x.change)>=cfg.swing);
  if(move){
   const {side,impact,recent,prior}=move;
   const overlap=out.some(x=>x.key.startsWith('run:')||
    (x.side===side&&['dry','leak','losses','boards'].includes(x.key)));
   if(!overlap){
    const label=side==='offense'?'We scored':'Opponent scored';
    const detail=side==='offense'?recent.losses+' turnover'+(recent.losses===1?'':'s')+' by us':recent.empty+' defensive stop'+(recent.empty===1?'':'s')+' by us';
    add('swing:'+side+':'+(impact>0?'up':'down'),impact>0?50:75,
     label+' '+recent.points+(recent.points===1?' point in ':' points in ')+(side==='offense'?'our':'their')+' last 5 possessions and '+prior.points+' in the previous 5','',side,side,
     detail+' in the last 5 possessions');
   }
  }
 }
 const evidence={
  kill:sum(theirs.slice(-stops),p=>p.forcedTurnover)+' forced turnovers during the streak',
  dry:sum(ours.slice(-dry),p=>p.turnover)+' turnovers during the drought',
  leak:leak?tripDetail(theirs.slice(-leak)):'',
  losses:tripDetail(last),boards:tripDetail(def),pressure:tripDetail(theirs.slice(-7)),
  glass:tripDetail(ours.slice(-6)),paint:noTouch?tripDetail(ours.slice(-noTouch)):'',
  lift:sum(inside)+' points on paint-touch trips · '+sum(other)+' on other tracked trips',
  transition:theirs.filter(p=>p.period===g.period&&p.transition).length+' recorded transition trips this period',
  drive:drives?tripDetail(theirs.slice(-drives)):'',efficiency:sum(theirs.slice(-10))+' points allowed in that stretch',
  goal:log.length+' recorded possessions since the start or last gap'
 };
 for(const a of out)if(!a.evidence)a.evidence=evidence[a.key.split(':')[0]]||'';
 return out.sort((a,b)=>b.rank-a.rank);
}

// Recalculate comparisons on every edit. A tracking gap invalidates the comparison.
export function comparison(g,item){
 const spec=Object.hasOwn(metrics,item.metric)&&metrics[item.metric];
 if(!spec||!Number.isInteger(item.at))return null;
 const [label,measure,tag]=spec;
 const log=g.possessions.filter(p=>!p.voided&&p.teamSide===item.side);
 const before=log.filter(p=>p.sequence<=item.at).slice(-5);
 const after=log.filter(p=>p.sequence>item.at).slice(0,5);
 if(before.length<5||[...before,...after].some(p=>tag&&!tagged(p,tag)))return null;
 if(g.trackingGaps?.some(x=>!x.resolved&&x.boundarySequence>=before[0].sequence&&
   (after.length<5||x.boundarySequence<after[4].sequence)))return null;
 const a=sum(before,measure),b=sum(after,measure);
 return {label,a,b,n:after.length,better:item.metric==='paint'||item.metric==='offense'?b>a:b<a};
}
function records(g){
 return Array.isArray(g.alertHistory)?g.alertHistory.filter(h=>h&&typeof h.key==='string'&&typeof h.title==='string'&&typeof h.id==='string'&&typeof h.tip==='string'&&Number.isFinite(h.rank)).slice(-150):[];
}
export function snapshot(g){
 const history=records(g).map(h=>({...h}));
 const active=evaluate(g);
 for(const h of history){
  if(!h.addressed||(preferences(g)?.follow??g.alertSettings?.follow)===false||g.possessions.length>h.at+20)continue;
  const c=comparison(g,h);
  if(c?.n!==5)continue;
  active.push({key:'check:'+h.id,rank:c.better?59:78,title:'Adjustment update · '+c.label+' '+c.a+' → '+c.b,
   evidence:'Five trips before and after “'+h.title+'”.',tip:c.better?'Is the change worth continuing?':'What else changed over those trips?',side:h.side});
 }
 const keys=new Set(active.map(x=>x.key));
 for(const h of history)if(!keys.has(h.key))h.open=false;
 const now=Date.now();
 for(const a of active){
  let h=history.find(x=>x.open&&x.key===a.key);
  if(!h){
   h={id:crypto.randomUUID(),key:a.key,open:true,period:g.period,sequence:g.possessions.length,created:now};
   history.push(h);
  }
  if(!h.dismissed&&!h.addressed)Object.assign(h,a);
 }
 const live=history.filter(h=>h.open&&!h.dismissed&&!h.addressed).sort((a,b)=>b.rank-a.rank||b.created-a.created);
 return {live,history:history.slice(-150),unread:live.filter(h=>!h.read).length};
}
// One signal per pattern in the timeout brief. Keep the remaining alerts in the inbox.
export function priorities(live){
 const selected=[],seen=new Set();
 for(const alert of live){
  const [kind,side,j]=alert.key.split(':');
  const group=['shot','solo'].includes(kind)?side+':'+j:alert.key;
  if(seen.has(group))continue;
  seen.add(group);
  selected.push(alert);
  if(selected.length===3)break;
 }
 return selected;
}
// Preserve rank within a topic. Show supporting patterns in More alerts.
export function alertHighlights(live){
 const topics=new Set(),out=[];
 for(const item of live){
  const [kind,side]=item.key.split(':');
  const topic=kind==='run'?(side==='defense'?'allowed':'scored'):
   ['leak','efficiency'].includes(kind)?'allowed':
   ['dry','losses'].includes(kind)?'empty':
   ['shot','solo'].includes(kind)?item.key.split(':').slice(0,3).join(':').replace(/^shot:/,'solo:'):item.key;
  if(topics.has(topic))continue;
  topics.add(topic);
  out.push(item);
  if(out.length===2)break;
 }
 return out;
}
export function sync(g){
 if(g.status==='live'&&!g.transferLocked)g.alertHistory=snapshot(g).history;
}
export function respond(g,id,choice){
 sync(g);
 const item=g.alertHistory?.find(h=>h.id===id&&h.open);
 if(!item||g.status!=='live'||g.transferLocked)throw Error('This alert is no longer active.');
 item.read=true;
 if(choice==='address'){
  item.addressed=true;
  item.at=g.possessions.length;
 }else item.dismissed=true;
}
