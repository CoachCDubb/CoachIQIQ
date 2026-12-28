import {week,shift,blankPlan} from './practice-data.js';
import {buildSession} from './training.js';

export const ranges=['Three-point','Midrange','Free throws'];
export const spots=['Left corner','Left wing','Top','Right wing','Right corner'];
export const locations=[
 [[32,60],[92,222],[250,282],[408,222],[468,60]],
 [[105,55],[144,162],[250,204],[356,162],[395,55]],
 [[250,190]]
];
// Digits 0–4 are misses, 5–9 are makes. The remainder identifies the spot.
export function shooting(rows,range){
 const zones=locations[ranges.indexOf(range)].map((_,i)=>({label:range===ranges[2]?'Line':spots[i],made:0,total:0}));
 let made=0,total=0,sessions=0;
 for(const row of rows){
  if(row.range!==range)continue;
  sessions++;
  for(const digit of row.shots){
   const zone=zones[Number(digit)%5];
   zone.total++;total++;
   if(Number(digit)>=5){zone.made++;made++;}
  }
 }
 const priority=zones.filter(z=>z.total>=5).sort((a,b)=>a.made/a.total-b.made/b.total||b.total-a.total)[0];
 return {made,total,zones,sessions,priority};
}

export const tracks={
 Guard:['Ball handling','Passing','Decision making','Shooting'],
 Wing:['Shooting','Finishing','Defense','Decision making'],
 Forward:['Finishing','Rebounding','Passing','Defense'],
 Center:['Rebounding','Defense','Finishing','Passing']
};
export function trackFor(position=''){
 return Object.keys(tracks).find(k=>position.startsWith(k))||'Wing';
}
export function weekRows(day,games,plans,team){
 return week(day).map(date=>{
  const booked=plans.filter(p=>p.team===team&&p.day===date&&p.state!=='Cancelled');
  const gamesToday=games.filter(g=>g.team===team&&g.day===date);
  const tomorrow=games.some(g=>g.team===team&&g.day===shift(date,1));
  const prior=games.some(g=>g.team===team&&g.day===shift(date,-1));
  const recent=plans.filter(p=>p.team===team&&p.state==='Completed'&&p.day<date&&p.day>=shift(date,-14));
  const reps=recent.flatMap(p=>p.blocks).filter(b=>b.reps?.attempts);
  const focus=tomorrow?'Shooting':prior?'Passing':'Balanced';
  return {date,booked,gamesToday,focus,minutes:tomorrow||prior?45:90,
   reason:tomorrow?'Game tomorrow':prior?'Day after game':reps.length?'Regular session':'Open gym slot'};
 });
}
export function makeWeek(rows,start,location){
 return rows.filter(r=>r.focus).map(r=>{
  if(r.booked.length||r.gamesToday.length)throw Error('Schedule changed. Reopen Plan week.');
  return blankPlan(r.team,r.season,r.date,{...buildSession(r.focus,r.minutes),start,location});
 });
}
export function gameNumbers(rows){
 const sum=k=>rows.reduce((n,r)=>n+r[k],0);
 return [{made:sum('three'),total:sum('threes')},
  {made:sum('fg')-sum('three'),total:sum('fga')-sum('threes')},
  {made:sum('ft'),total:sum('fta')}];
}
export const accuracy=r=>r.total?Math.round(100*r.made/r.total)+'%':'—';
export const line=r=>r.total?r.made+'/'+r.total+' · '+accuracy(r):'—';
