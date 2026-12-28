import {summarize} from './shared-data.js';
import {rotation,duration} from './rotation.js';

export const focuses=['Protect the ball','Finish the stop','Protect the paint','Deny the three','Attack the rim','Other'];
const pair=()=>[0,0];
const fmt=n=>n.toFixed(2);
const name=(j,roster)=>('#'+j+' '+(roster.find(p=>p.jersey===j)?.name||'')).trim();

// Score changes and shot attempts are observable on every shared board.
// Never infer possessions from event order across independent devices.
function scoring(log){
 const points=pair(),makes=log.filter(e=>e.made),margins=[0];
 let run=0,last=null;
 for(const e of makes.slice().reverse()){
  points[e.side]+=e.value;
  margins.push(points[0]-points[1]);
  run=(last===e.side?run:0)+e.value;last=e.side;
 }
 return {points,margins,run,last};
}
function shots(log,spots,side){
 const fg=log.filter(e=>e.kind==='fg'&&e.side===side);
 const zones=new Map(),players=new Map();
 function credit(map,key,e){
  const r=map.get(key)||{key,n:0,made:0,pts:0,threes:0};
  r.n++;
  if(e.made){r.made++;r.pts+=e.value;if(e.value===3)r.threes++;}
  map.set(key,r);
 }
 let mapped=0;
 for(const e of fg){
  if(e.player)credit(players,e.player,e);
  const p=spots.get(e.id);
  if(p)mapped++;
  const zone=e.value===3?'Threes':!p?'Unlocated twos':
   p.x>=38&&p.x<=62&&p.y*4.2<=190?'Paint':'Other twos';
  credit(zones,zone,e);
 }
 return {fg,mapped,zones,players:[...players.values()].sort((a,b)=>b.pts-a.pts||b.n-a.n)};
}
export function benchRead(team,r,roster){
 const five=r.teams[0].floor,players=r.teams[0].players;
 if(five.size!==5)return null;
 const pf=j=>team.players.get(j)?.foul||0;
 const risk=[...five].filter(j=>pf(j)>=3).sort((a,b)=>pf(b)-pf(a))[0];
 const bench=[...players].filter(([j,p])=>!five.has(j)&&p.since!=null&&pf(j)<3&&r.elapsed-p.since>=60000)
  .sort((a,b)=>a[1].since-b[1].since);
 const rest=bench.length?name(bench[0][0],roster)+' has rested '+duration(r.elapsed-bench[0][1].since)+'.':'';
 const current=[...five].sort().join(' · ');
 const unit=r.teams[0].units.get(current);
 const alternatives=[...r.teams[0].units].filter(([key,u])=>{
  const members=key.split(' · ');
  return u.ms>=120000&&u.for-u.against>=4&&members.filter(j=>five.has(j)).length===4&&
   members.every(j=>pf(j)<3&&j!==risk);
 }).sort((a,b)=>(b[1].for-b[1].against)-(a[1].for-a[1].against));
 let swap='';
 if(alternatives.length&&(risk||(unit.ms>=120000&&unit.against-unit.for>=4))){
  const [key,u]=alternatives[0],group=key.split(' · ');
  swap='Consider '+name(group.find(j=>!five.has(j)),roster)+' for #'+[...five].find(j=>!group.includes(j))+
   '. That five scored '+u.for+'–'+u.against+' in '+duration(u.ms)+'.';
 }
 if(risk)return {title:'Check '+name(risk,roster),detail:pf(risk)+' fouls on the floor. '+(swap||rest||'Review the matchup before the next stop.')};
 if(swap)return {title:'Review the current five',detail:unit.for+'–'+unit.against+' in '+duration(unit.ms)+'. '+swap};
 return null;
}
function tagReads(scouting){
 const reads=[];
 for(const [kind,map] of Object.entries(scouting)){
  for(const [label,row] of map){
   if(row.count<4)continue;
   const ppp=row.points/row.count,offense=kind==='call';
   const good=offense?ppp>=1.2:ppp<=0.8;
   const poor=offense?ppp<=0.7:ppp>=1.3;
   if(!good&&!poor)continue;
   const title=kind==='matchup'?(good?'Keep ':'Review ')+label:
    kind==='coverage'?(good?'Stay with ':'Revisit ')+label:(good?'Go back to ':'Adjust ')+label;
   reads.push({good,title,detail:row.points+' points '+(offense?'scored':'allowed')+' in '+row.count+' tagged possessions · '+fmt(ppp)+' PPP',count:row.count});
  }
 }
 return reads.sort((a,b)=>b.count-a.count);
}
export function focusResult(label,events,crew,spots){
 const count=(kind,side)=>events.filter(e=>e.kind===kind&&e.side===side).length;
 if(label==='Protect the ball')return crew.to?count('to',0)+(count('to',0)===1?' turnover':' turnovers'):'Turnovers unassigned';
 if(label==='Finish the stop'){
  if(!crew.oreb||!crew.dreb)return 'Need both rebound assignments';
  const won=count('dreb',0),lost=count('oreb',1);
  return won+lost?won+' of '+(won+lost)+' defensive boards won':'No rebound chances logged';
 }
 if(label==='Deny the three'){
  const attempts=events.filter(e=>e.kind==='fg'&&e.side===1&&e.value===3);
  return attempts.length?attempts.filter(e=>e.made).length+'/'+attempts.length+' opponent threes':'No opponent threes logged';
 }
 if(['Protect the paint','Attack the rim'].includes(label)){
  const defense=label==='Protect the paint',s=shots(events,spots,defense?1:0);
  const paint=s.zones.get('Paint'),unknown=s.zones.get('Unlocated twos');
  const result=paint?paint.made+'/'+paint.n+(defense?' opponent':' team')+' paint shots':'No mapped paint shots';
  return result+(unknown?' · '+unknown.n+' unlocated twos':'');
 }
 return '';
}
export function liveRead(state,crew,r,scope='game',roster=[]){
 const active=state.log.filter(e=>!e.void);
 const marker=active.findIndex(e=>e.kind==='timeout');
 const after=marker<0?null:active.slice(0,marker);
 const log=scope==='period'?active.filter(e=>e.period===state.period):scope==='timeout'&&after?after:active;
 const {teams}=scope==='game'?state:summarize(log);
 const [us,them]=teams.map(t=>t.total);
 const score=scoring(log);
 const [ours,theirs]=[0,1].map(i=>shots(log,state.spots,i));
 const scouting=scope==='game'?r.scouting:rotation(log,log[0]?.time||0).scouting;
 const tactics=tagReads(scouting);
 const fixes=[],keeps=[];
 const fix=(title,detail)=>fixes.push({title,detail});
 const keep=(title,detail)=>keeps.push({title,detail});
 const recent=log.filter(e=>e.side===0&&(e.kind==='to'||e.kind==='fg')).slice(0,6);
 const giveaways=recent.filter(e=>e.kind==='to').length;
 if(crew.to&&giveaways>=2)fix('Give the ball handler an outlet',giveaways+' turnovers in our last '+recent.length+' shots and turnovers. Show a second passing option.');
 const threat=theirs.players.find(p=>p.n>=3&&(p.threes>=2||p.pts>=6)&&p.pts/p.n>=1.2);
 if(threat)fix((threat.threes>=2?'Deny the catch for #':'Find #')+threat.key,threat.made+'/'+threat.n+' from the floor · '+threat.pts+' field-goal points'+(threat.threes?' · '+threat.threes+' made threes':''));
 const chances=them.oreb+us.dreb;
 if(crew.oreb&&crew.dreb&&chances>=5){
  if(them.oreb/chances>=0.4)fix('Hit first, then pursue the ball','They won '+them.oreb+' of '+chances+' rebounds at our defensive end.');
  if(us.dreb/chances>=0.8)keep('Keep finishing stops',us.dreb+' defensive boards on '+chances+' rebound chances.');
 }
 for(const [zone,title] of [['Paint','Bring help earlier'],['Threes','Close out under control']]){
  const z=theirs.zones.get(zone);
  if(z&&z.n>=4&&z.pts/z.n>=1.2)fix(title,'Opponent · '+zone+' · '+z.made+'/'+z.n+' for '+z.pts+' points.');
 }
 for(const v of tactics)(v.good?keep:fix)(v.title,v.detail);
 const paint=ours.zones.get('Paint');
 if(paint?.n>=4&&paint.made/paint.n>=0.6)keep('Get back to the paint',paint.made+'/'+paint.n+' on mapped attempts inside.');
 if(score.run>=6){
  if(score.last===1)fix('Settle the next possession',score.run+' unanswered points allowed. Get organized before the first pass.');
  else keep('Keep the pressure on',score.run+' unanswered points. Stay with the current approach.');
 }
 const timeout=after&&{result:focusResult(active[marker].label,after,crew,state.spots),focus:active[marker].label,period:active[marker].period,points:scoring(after).points,
  previous:scoring(active.slice(marker+1).filter(e=>e.made).slice(0,5)).points,
  next:scoring(after.filter(e=>e.made).slice(-5)).points,
  ready:after.filter(e=>e.made).length>=5&&active.slice(marker+1).filter(e=>e.made).length>=5};
 const edges=[
  ['Two-point scoring',(us.fg-us.three)*2,(them.fg-them.three)*2],
  ['Three-point scoring',us.three*3,them.three*3],['Free throws',us.ft,them.ft]
 ];
 return {score,ours,theirs,teams,edges,scouting,fixes,keeps,timeout,bench:benchRead(state.teams[0],r,roster)};
}
