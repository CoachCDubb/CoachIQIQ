import {summarize} from './shared-data.js';

// Period scoring and personal foul trouble use different windows.
export function breakRows(state,periodOnly){
 const teams=periodOnly?summarize(state.log.filter(e=>e.period===state.period)).teams:state.teams;
 return [
  ['Points',t=>t.total.pts],
  ['Rebounds',t=>t.total.oreb+t.total.dreb],
  ['Offensive rebounds',t=>t.total.oreb],
  ['Turnovers',t=>t.total.to],
  ['Team fouls',t=>t.total.foul+t.total.teamFoul],
  ['Field goals',t=>t.total.fg+' / '+t.total.fga],
  ['Three-pointers',t=>t.total.three+' / '+t.total.threes],
  ['Free throws',t=>t.total.ft+' / '+t.total.fta]
 ].map(([label,value])=>[label,...teams.map(value)]);
}
export function foulWatch(t){
 return [...t.players].filter(([,p])=>p.foul>=4).sort((a,b)=>b[1].foul-a[1].foul)
  .map(([n,p])=>'#'+n+' · '+p.foul+' fouls'+(t.five.has(n)?' (on court)':''));
}
export function gameBreak(root,state,names,add,periodOnly=true,changed=()=>{}){
 const box=add(root,'div',null,'break-card');
 const bar=add(box,'div',null,'break-tabs');
 const table=add(box,'table');
 const buttons=['Period '+state.period,'Whole game'].map((name,i)=>{
  const b=add(bar,'button',name);b.type='button';
  b.onclick=()=>{draw(i===0);changed(i===0);};
  return b;
 });
 function draw(period){
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(period===(i===0))));
  table.replaceChildren();
  const rows=[['Stat',...names],...breakRows(state,period)];
  rows.forEach((cells,i)=>{
   const tr=add(table,'tr');
   cells.forEach((cell,j)=>add(tr,i&&j?'td':'th',String(cell)));
  });
 }
 draw(periodOnly);
 add(box,'small','Shots show makes / attempts. Only recorded plays count.');
 state.teams.forEach((t,i)=>{
  const list=foulWatch(t);
  if(list.length)add(box,'p',names[i]+' · Game fouls by player (4+) · '+list.join('  /  '),'foul-watch');
 });
 return box;
}

// A blank pair is optional. Once started, compare both sides, including zeros.
export function paperCheck(values,expected,names){
 if(values.every(v=>v===''))return {ok:true,text:''};
 const errors=[];
 values.forEach((text,i)=>{
  if(!/^\d{1,3}$/.test(text))errors.push('Enter '+names[i]+' points.');
  else if(Number(text)!==expected[i])errors.push(names[i]+' · Book '+text+' / CoachSense '+expected[i]+'.');
 });
 return {ok:!errors.length,text:errors.join(' ')||'Both scores match.'};
}
