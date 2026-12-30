import {playerName,scoring,sign,shotRows} from '../offline-app/dist/recap.js';
import {rotation,duration,tags} from './rotation.js';
import {liveRead,focusResult} from './live-read.js';
import {evaluate} from './objectives.js';

export function sharedData(game,state){
 const {crew}=game,roster=crew.roster||[];
 const log=state.log.filter(e=>!e.void).reverse();
 const tracked=rotation(state.log,log.at(-1)?.time||0);
 const read=liveRead(state,crew,tracked);
 const events=log.filter(e=>e.made).map(e=>({period:e.period,side:e.side,points:e.value}));
 const totals=state.teams.map(t=>t.total);
 const edges=scoring(totals.map(t=>2*(t.fg-t.three)),totals.map(t=>3*t.three),totals.map(t=>t.ft));
 const team=tracked.teams[0],box=state.teams[0].players;
 const players=[...new Set([...box.keys(),...team.players.keys()])].sort((a,b)=>Number(a)-Number(b)).map(j=>{
  const p=box.get(j),time=team.players.get(j),bits=[(p?.pts||0)+' credited pts'];
  for(const [n,label] of [[(p?.oreb||0)+(p?.dreb||0),'REB'],[p?.ast,'AST'],[p?.stl,'STL'],[p?.blk,'BLK'],[p?.deflection,'deflections'],[p?.charge,'charges taken']])
   if(n)bits.push(n+' '+label);
  if(time?.ms)bits.push(duration(time.ms)+' MIN');
  if(time&&[...team.units.keys()].some(key=>key.split(' · ').includes(j)))bits.push(sign(time.net)+' ±');
  const shots=p?shotRows({made:p.fg,total:p.fga},{made:p.three,total:p.threes},{made:p.ft,total:p.fta}):[];
  return {jersey:j,shots,name:playerName(roster,j),line:bits.join(' · ')};
 });
 const grades=evaluate(crew,state).map(g=>{
  const unit=g.metric.endsWith('%')?'%':'';
  return [g.label,(g.met==null?'Ungraded':g.value+unit+' · '+(g.met?'Met':'Missed'))+' · '+g.metric+' · '+g.direction+' '+g.target+unit];
 });
 const units=[...team.units].map(([key,u])=>({name:'#'+key.split(' · ').join('  #'),sample:duration(u.ms),scored:u.for,allowed:u.against,qualified:u.ms>=120000}));
 const tactics=[];
 for(const [kind,map] of Object.entries(tracked.scouting)){
  for(const [label,row] of [...map].sort((a,b)=>b[1].count-a[1].count)){
   tactics.push([tags[kind]+' · '+label,row.points+' pts '+(kind==='call'?'scored':'allowed')+' / '+row.count+' tags · '+(row.points/row.count).toFixed(2)+' points per possession'+(row.count<4?' · Small sample':'')]);
  }
 }
 const timeouts=[];
 let mark=null,window=[];
 function interval(){
  if(!mark)return;
  const points=[0,0];
  for(const e of window)if(e.made)points[e.side]+=e.value;
  const focus=focusResult(mark.label,window,crew,state.spots);
  timeouts.push(['P'+mark.period+' · '+mark.label,points.join('–')+(focus?' · '+focus:'')]);
 }
 for(const e of log){
  if(e.kind==='timeout'){interval();mark=e;window=[];}
  else if(mark)window.push(e);
 }
 interval();
 const opponent=read.theirs.players.slice(0,3).map(p=>['#'+p.key,p.pts+' pts from field · '+p.made+'/'+p.n+' FG · '+p.threes+' threes']);
 const notes=[],staffNotes=units.length?['Plus/minus counts scoring with a complete five. Minutes depend on the manual clock.']:[];
 const attempts=read.ours.fg.length+read.theirs.fg.length;
 if(attempts)staffNotes.push((read.ours.mapped+read.theirs.mapped)+' of '+attempts+' shots located across both teams.');
 if(timeouts.length)staffNotes.push('Timeout intervals end at the next marker or the final. They do not establish cause.');
 return {periodCount:state.period,day:game.day,names:[game.team,game.opponent],final:[game.us,game.them],events,edges,players,units,grades,timeouts,tactics,opponent,notes,staffNotes,
  rule:'At least 2 minutes together',keep:read.keeps[0],fix:read.fixes[0]};
}
