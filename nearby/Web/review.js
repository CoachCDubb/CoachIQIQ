import {draggable} from './drag.js';
import {ball} from './gameday.js';
import {graded,goalLine} from './possessions.js';
import {activeTag} from './notes.js';
import {mountShots} from '../../foundation/shot-view.js';
import {courtShots,shotReport} from '../../foundation/shot-data.js';
import {breakRows} from '../../foundation/game-break.js';
import {measures} from './gameday.js';

const line=t=>t.pts+' pts · '+(t.oreb+t.dreb)+' rebounds · '+t.ast+' assists · '+t.to+' turnovers · '+t.stl+' steals · '+t.blk+' blocks · '+t.foul+' fouls';
const shooting=t=>'FG '+t.fg+'/'+t.fga+' · 3 PT '+t.three+'/'+t.threes+' · FT '+t.ft+'/'+t.fta;
export function run(g){
 const points=g.events.filter(e=>!e.void&&e.made&&e.period===g.period);
 const side=points.at(-1)?.side;
 let total=0;
 for(const e of points.reverse()){
  if(e.side!==side)break;
  total+=e.value;
 }
 return total>=6?(side?g.opponent:g.team)+' scored the last '+total+' points of this period.':'';
}
export function reportLines(g,state){
 const names=[g.team,g.opponent],shots=courtShots(g.events);
 const lines=['CoachSense  /  '+(g.final?'FINAL':'Through period '+g.period)+'  /  Revision '+g.rev,
  names.map((name,i)=>name+' '+state.teams[i].total.pts).join('   –   '),''];
 for(let i=1;i<=g.period;i++)lines.push('Period '+i+'     '+state.teams.map(t=>t.periods[i]||0).join(' – '));
 lines.push('',...breakRows(state,false).slice(1).map(([label,a,b])=>label+'     '+a+'   |   '+b));
 for(const [key,target] of Object.entries(g.goals||{})){
  const [name,read,max]=measures[key];
  lines.push(names[0]+' · '+name+' '+read(state.teams[0].total)+' · Goal '+(max?'at most ':'at least ')+target);
 }
 state.teams.forEach((team,side)=>{
  const {sample,mapped,areas}=shotReport(shots,{side});
  lines.push('',names[side],line(team.total),mapped.length+' of '+sample.length+' field goal attempts mapped');
  if(g.effort)lines.push(team.total.paint+' paint touches · '+team.total.deflection+' deflections · '+team.total.charge+' charges taken · '+team.total.loose+' loose balls');
  for(const a of areas)lines.push(a.label+'   '+a.made+'/'+a.n+' · '+a.fg);
  for(const [n,t] of [...team.players].sort(([a],[b])=>Number(a)-Number(b)))lines.push('#'+n+'   '+line(t)+' · '+shooting(t));
 });
 lines.push('','Recorded plays only. Team totals include plays without a jersey.');
 return lines;
}
export function reviewTools({add,row,button,sheet,live,leadRoster,native}){
 let filters={},game;
 function chart(root,g,state,station,canShoot){
  if(game!==g.id){filters={side:0};game=g.id;}
  const shots=courtShots(g.events);
  const people=state.teams.flatMap((team,side)=>[...new Set([...(side?[]:g.roster),...team.players.keys()])].map(n=>{
   const name=!side&&leadRoster()?.roster?.find(r=>r.jersey===n)?.name;
   return {side,n,key:side+'-'+n,label:(side?g.opponent:g.team)+' #'+n+(name?' · '+name:'')};
  }));
  if(filters.key&&!people.some(p=>p.key===filters.key))filters.key=undefined;
  function entry(map,filters){
   if(!canShoot||g.final||ball(g).side!==filters.side||filters.period&&filters.period!==g.period)return;
   const side=filters.side;
   const numbers=side?[...state.teams[1].players.keys()]:state.teams[0].five.size?[...state.teams[0].five]:g.roster;
   const container=document.createElement('div');
   map.closest('.shot-map').before(container);
   const bar=row(container,'row jerseys direct37');
   for(const n of numbers){
    const b=button(bar,'#'+n,()=>live.chart(g,side,n,null,station));
    if(!side)live.jersey(b,station,n);
    draggable(b,map,spot=>live.chart(g,side,n,null,station,spot));
   }
   if(numbers.length)add(container,'small','Drag a jersey onto the court, then choose Make or Miss.');
  }
  const area=add(root,'div',null,'analysis36');
  mountShots(area,shots,[],people,g.team,null,i=>{
   const {side,n,label}=people[i],stats=state.teams[side].players.get(n);
   const d=sheet(label);
   if(!side)live.image(add(d,'div',null,'portrait36'),leadRoster()?.faces?.[n]);
   if(stats){
    add(d,'strong',line(stats));add(d,'p',shooting(stats));
    for(const a of shotReport(shots,{side,key:people[i].key}).areas)add(d,'p',a.label+' · '+a.made+' of '+a.n+' made');
   }else add(d,'p','No stats recorded yet.');
   button(row(d),'Close',()=>d.close());
  },{title:g.final?'Final':'Period '+g.period+' · Game to date',opponent:g.opponent,filters,entry});
 }
 function report(root,g,state,share,goals){
  button(root,'Game report',()=>{
   const d=sheet('Game report'),lines=reportLines(g,state);
   const tags=(g.notes||[]).filter(n=>n.kind==='tag'&&activeTag(n,g.events[n.at-1]));
   for(const t of tags)lines.push('P'+t.period+' · '+(t.side?g.opponent:g.team)+' · '+t.label+' · '+t.points+' pts');
   if(goals||g.localGoals)lines.push(...graded(g,goals||g.localGoals).map(goalLine));
   const bar=row(d);
   button(bar,'Close',()=>d.close());
   if(share)button(bar,'Share report',()=>native('report',lines.join('\n')),'primary');
   add(d,'small','Snapshot of confirmed plays. Reopen for updates.');
   add(d,'div',lines.join('\n'),'report36');
  });
 }
 function plan(root,brief,state,g){
  const panel=add(root,'details',null,'splits35');
  add(panel,'summary','Game plan · '+brief.focus);
  add(panel,'small','Lead iPad only · Saved at game setup');
  for(const key of ['offense','defense','transition','special'])if(brief[key]){
   add(panel,'strong',key[0].toUpperCase()+key.slice(1));add(panel,'p',brief[key]);
  }
 }
 return {chart,report,plan};
}
