import {week,shift,blankPlan,library,skills} from './practice-data.js';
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
// Compare like drills across different days. Pool repeated blocks on a day
// and suppress small samples so a single miss cannot set a team priority.
export function recentDrop(plans,team,date){
 const grouped=new Map();
 const cutoff=shift(date,-14);
 for(const plan of plans){
  if(plan.team!==team||plan.state!=='Completed'||plan.day>=date||plan.day<cutoff)continue;
  for(const b of plan.blocks){
   if(!b.reps?.attempts)continue;
   const skill=library.find(d=>d.title===b.title)?.category;
   if(!skills.includes(skill))continue;
   if(!grouped.has(b.title))grouped.set(b.title,new Map());
   const days=grouped.get(b.title);
   const point=days.get(plan.day)||{skill,day:plan.day,made:0,total:0};
   point.made+=b.reps.makes;point.total+=b.reps.attempts;
   days.set(plan.day,point);
  }
 }
 let best=null;
 for(const [title,days] of grouped){
  const [last,prev]=[...days.values()].filter(d=>d.total>=10).sort((a,b)=>b.day.localeCompare(a.day));
  if(!prev)continue;
  const loss=100*(prev.made/prev.total-last.made/last.total);
  if(loss>=10-1e-8&&(!best||loss>best.loss))best={title,last,prev,loss};
 }
 return best;
}
export function weekRows(day,games,plans,team){
 return week(day).map(date=>{
  const booked=plans.filter(p=>p.team===team&&p.day===date&&p.state!=='Cancelled');
  const gamesToday=games.filter(g=>g.team===team&&g.day===date);
  const tomorrow=games.some(g=>g.team===team&&g.day===shift(date,1));
  const prior=games.some(g=>g.team===team&&g.day===shift(date,-1));
  const drop=recentDrop(plans,team,date);
  const focus=tomorrow?'Shooting':prior?'Passing':drop?.last.skill||'Balanced';
  return {date,booked,gamesToday,focus,minutes:tomorrow||prior?45:90,
   reason:tomorrow?'Game tomorrow':prior?'Day after game':drop?drop.title+' · '+line(drop.prev)+' → '+line(drop.last):'Open gym slot'};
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

// Group by gym date before comparing, so two workouts on one day cannot
// look like a trend just because Firestore returned them in a different order.
export function shootingTrend(workouts,range){
 const totals=new Map();
 for(const row of workouts){
  if(row.range!==range)continue;
  const d=totals.get(row.day)||{day:row.day,made:0,total:0};
  const result=shooting([row],range);
  d.made+=result.made;d.total+=result.total;
  totals.set(row.day,d);
 }
 const dates=[...totals.values()].sort((a,b)=>b.day.localeCompare(a.day));
 const [last,previous]=dates.filter(d=>d.total>=10);
 const change=previous?Math.round(100*(last.made/last.total-previous.made/previous.total)):null;
 return {dates,last,previous,change};
}
