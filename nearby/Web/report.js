import {breakRows} from '../../foundation/game-break.js';
import {courtShots,shotReport} from '../../foundation/shot-data.js';
import {tracker,graded,goalLine} from './possessions.js';
import {segments} from './bench.js';
import {measures} from './gameday.js';
import {sharedFives} from '../../offline-app/src/best-five.js';

const rate=(n,d)=>d?Math.round(n*100/d)+'%':'—';
const split=(n,d)=>n+'/'+d+'  '+rate(n,d);
const playerLine=t=>[t.pts,t.oreb+t.dreb,t.ast,t.to,t.foul,t.stl,t.blk,t.fg+'/'+t.fga,t.three+'/'+t.threes,t.ft+'/'+t.fta];
export function reportData(g,state,goals,name=()=>''){
 const names=[g.team,g.opponent],teams=state.teams,totals=teams.map(t=>t.total),shots=courtShots(g.events);
 const sections=[];
 const section=(title,head,rows,extra={})=>{
  if(rows.length)sections.push({title,head,rows:rows.map(r=>r.map(String)),...extra});
 };
 const leaders=[];
 for(const [label,value] of [['Points',t=>t.pts],['Rebounds',t=>t.oreb+t.dreb],['Assists',t=>t.ast]]){
  const entries=teams.map((team,i)=>{
   const best=Math.max(0,...[...team.players.values()].map(value));
   if(!best)return '—';
   const people=[...team.players].filter(([,t])=>value(t)===best).map(([n])=>'#'+n+(name(i,n)?' '+name(i,n):''));
   return people.length===1?people[0]+' · '+best:people.length+' tied · '+best+' each';
  });
  if(entries.some(text=>text!=='—'))leaders.push([label,...entries]);
 }
 section('Player leaders',['Stat',...names],leaders);
 section('Scoring by period',['Period',...names],Array.from({length:g.period},(_,i)=>['P'+(i+1),...teams.map(t=>t.periods[i+1]||0)]));
 const compare=breakRows(state,false).slice(1,5);
 for(const [label,read] of [
  ['Field goals',t=>split(t.fg,t.fga)],['3 pointers',t=>split(t.three,t.threes)],['Free throws',t=>split(t.ft,t.fta)],
  ['Defensive rebounds',t=>t.dreb],['Assists',t=>t.ast],['Steals',t=>t.stl],['Blocks',t=>t.blk],
  ...(g.effort?[['Paint touches',t=>t.paint],['Deflections',t=>t.deflection],['Charges taken',t=>t.charge],['Loose balls',t=>t.loose]]:[])
 ])compare.push([label,...totals.map(read)]);
 section('Team comparison',['Game totals',...names],compare);
 const goalsRows=graded(g,goals||g.localGoals||[]).map(o=>[goalLine(o)]);
 for(const [key,target] of Object.entries(g.goals||{})){
  const [label,read,max]=measures[key];
  goalsRows.push([label+' · '+read(totals[0])+' · Goal '+(max?'at most ':'at least ')+target]);
 }
 section('Game objectives',['Progress'],goalsRows);
 for(const [side,team] of teams.entries()){
  const players=[...team.players].sort((a,b)=>b[1].pts-a[1].pts||Number(a[0])-Number(b[0]));
  const label=n=>'#'+n+(name(side,n)?' '+name(side,n):'');
  const rows=players.map(([n,t])=>[label(n),...playerLine(t)]);
  const remaining={...team.total};
  for(const [,t] of players)for(const k in remaining)remaining[k]-=t[k];
  if(Object.values(remaining).some(v=>v>0))rows.push(['Team only',...playerLine(remaining)]);
  section(names[side]+' · Players',['Player','PTS','REB','AST','TO','PF','STL','BLK','FG','3PT','FT'],rows,{side,numbers:players.map(([n])=>n)});
  const {sample,mapped,areas}=shotReport(shots,{side});
  if(sample.length)section(names[side]+' · '+mapped.length+' of '+sample.length+' shots mapped',['Shot area','Made / taken','FG %'],
   mapped.length?areas.filter(x=>x.n).map(x=>[x.label,x.made+' / '+x.n,x.fg]):[['No locations recorded','—','—']]);
 }
 const fives=sharedFives(state.log).sort((a,b)=>b.samples[0]+b.samples[1]-a.samples[0]-a.samples[1]);
 section('Our lineups',['Five on court','Scored','Allowed','Rebounds'],fives.map(f=>[f.players.map(n=>'#'+n).join(' '),...f.points,f.boards[0]]));
 const tags=new Map();
 for(const p of tracker(g).possessions)for(const label of p.situations){
  const key=(p.side?'Defense':'Offense')+' · '+label;
  const t=tags.get(key)||[key,0,0];t[1]++;t[2]+=p.points;tags.set(key,t);
 }
 section('Tagged possessions',['Tag','Trips','Points'],[...tags.values()]);
 section('Notes & checks',['Recorded at the bench'],[...(g.marks||[]).map(m=>['P'+m.period+' · '+(m.kind==='gap'?'Tracking gap':'Adjustment · '+segments(g,m))+' · '+m.label]),
 ...names.flatMap((n,i)=>{
  const ft=g.events.filter(e=>e.side===i&&!e.void&&e.technical);
  return ft.length?[[n+' · Technical FT '+ft.filter(e=>e.made).length+'/'+ft.length+' (included in totals)']]:[];
 })]);
 return {subtitle:[g.day,g.final?'Final':'Through period '+g.period].filter(Boolean).join('   /   '),names,scores:totals.map(t=>t.pts),sections};
}
export function showReport(g,state,goals,share,{live,sheet,add,button,row,native,leadRoster,crewPhotos}){
 const d=sheet('Game report');d.classList.add('sheet39');
 const data=reportData(g,state,goals,live.playerName);
 const actions=row(d,'row actions39');
 button(actions,'Close',()=>d.close());
 if(share){
  const label=add(actions,'label','Include names in PDF'),include=document.createElement('input');
  include.type='checkbox';label.prepend(include);
  button(actions,'Share PDF',async()=>{
   try{await native('report',JSON.stringify(include.checked?data:reportData(g,state,goals)));}
   catch{add(d,'p','Could not share the PDF. Close other windows and try again.','notice');}
  },'primary');
 }
 const root=add(d,'div',null,'report36 report39'),hero=add(root,'div',null,'hero39');
 add(hero,'small','COACHSENSE   /   BASKETBALL     •     '+data.subtitle);
 for(const i of [0,1]){
  const card=add(hero,'div');
  add(card,'span',data.names[i]+' ');add(card,'strong',data.scores[i]);
 }
 add(root,'small','Confirmed plays only. Reopen for updates. Team totals include unassigned stats.');
 for(const s of data.sections){
  const section=add(root,'section');
  add(section,'h3',s.title);
  const wrap=add(section,'div',null,'scroll-box'),table=add(wrap,'table');
  const tr=add(table,'tr');
  for(const text of s.head)add(tr,'th',text);
  for(const [i,r] of s.rows.entries()){
   const line=add(table,'tr');
   for(const [j,text] of r.entries()){
    const cell=add(line,'td');
    if(j===0&&s.side===0&&s.numbers[i])live.image(cell,(leadRoster()?.faces||crewPhotos())[s.numbers[i]]);
    add(cell,'span',text);
   }
  }
 }
 if(share)add(root,'small','PDF includes team names, objectives, tags and adjustment notes. Share only with approved staff.');
}
