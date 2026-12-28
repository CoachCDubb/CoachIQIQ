import {library,skills,progress,shift} from './practice-data.js';

const themes={
 'Balanced':[2,4,8,10,9],
 Shooting:[1,2,12,13,14],
 Finishing:[15,16,17,10,18],
 'Ball handling':[19,3,20,21,10],
 Passing:[22,23,2,24,10],
 Defense:[6,7,5,25,9],
 Rebounding:[26,4,27,28,9],
 'Decision making':[10,21,8,24,18],
 Leadership:[29,30,25,31,9],
 Conditioning:[32,33,8,28,34]
};
export const focuses=['Balanced',...skills];

// Allocate whole minutes by largest remainder, retaining at least one per drill.
export function fitMinutes(blocks,total){
 if(!blocks.length||!Number.isInteger(total)||total<blocks.length||total>Math.min(480,180*blocks.length))
  throw Error('Allow 1–180 minutes per block and at most 480 minutes total.');
 if(blocks.every(b=>Number.isInteger(b.minutes)&&b.minutes>=1&&b.minutes<=180)&&blocks.reduce((n,b)=>n+b.minutes,0)===total)
  return blocks.map(b=>b.minutes);
 const result=blocks.map(()=>1);
 let left=total-blocks.length;
 while(left){
  const open=blocks.map((b,i)=>({i,weight:b.minutes>0&&Number.isFinite(b.minutes)?b.minutes:1})).filter(x=>result[x.i]<180);
  const sum=open.reduce((s,x)=>s+x.weight,0);
  const pool=left;
  for(const x of open){
   const raw=pool*x.weight/sum;
   const extra=Math.min(Math.floor(raw),180-result[x.i]);
   x.rest=raw-Math.floor(raw);
   result[x.i]+=extra;left-=extra;
  }
  for(const {i} of open.sort((a,b)=>b.rest-a.rest)){
   if(left&&result[i]<180){result[i]++;left--;}
  }
 }
 return result;
}

export function buildSession(skill,total){
 if(!focuses.includes(skill)||!Number.isInteger(total)||total<30||total>180)throw Error('Choose 30–180 whole minutes and a focus.');
 const choices=themes[skill];
 const middle=total<50?[choices[0],choices[4]]:total<75?[choices[0],choices[1],choices[4]]:choices;
 const drills=[0,...middle,11].map(i=>library[i]);
 const mins=fitMinutes(drills,total);
 return {title:skill==='Balanced'?'Team practice':skill+' practice',
  focus:drills[1].cue,blocks:drills.map((d,i)=>({...d,minutes:mins[i]}))};
}

export function followUps(records,team,season,day){
 const rows=new Map();
 for(const {kind,data:d} of records){
  if(d.team!==team||d.season!==season||!['goal','evaluation'].includes(kind))continue;
  if(!rows.has(d.playerId))rows.set(d.playerId,{open:[],ratings:new Map(),met:0});
  const row=rows.get(d.playerId);
  if(kind==='goal'){
   if(progress(d).achieved)row.met++;
   else row.open.push(d);
  }else{
   if(!row.ratings.has(d.skill))row.ratings.set(d.skill,[]);
   row.ratings.get(d.skill).push(d);
  }
 }
 for(const row of rows.values()){
  row.open.sort((a,b)=>a.day.localeCompare(b.day));
  row.due=row.open.filter(d=>d.day<=shift(day,7)).length;
  for(const list of row.ratings.values())list.sort((a,b)=>b.day.localeCompare(a.day));
  const latest=[...row.ratings.values()].map(list=>list[0]).sort((a,b)=>b.day.localeCompare(a.day))[0];
  row.focus=row.open[0]?.skill||latest?.skill;
 }
 return rows;
}

export function repSummary(plans){
 const rows=new Map();
 for(const plan of plans){
  if(plan.state!=='Completed')continue;
  for(const {title,reps} of plan.blocks){
   if(!reps?.attempts)continue;
   if(!rows.has(title))rows.set(title,{title,makes:0,attempts:0});
   const entry=rows.get(title);
   entry.makes+=reps.makes;entry.attempts+=reps.attempts;
  }
 }
 return [...rows.values()].map(r=>({...r,rate:Math.round(100*r.makes/r.attempts)+'%'}));
}
