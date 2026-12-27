import {isManager} from './manager-data.js';
import {splitIssue,shared} from './shared-data.js';
import {allowed} from './pilot-data.js';

export const duties={
 scorer:['Official scorer','Enter every play for both teams. Turn on Share live for viewers and send the final.'],
 coach:['Head coach','Open Timeout for what to fix and what to keep doing.'],
 shots:['Shot analyst','Compare both shot charts and call out changes in shot selection.'],
 fouls:['Foul monitor','Track jersey numbers and personal fouls for substitutions.'],
 alerts:['Bench alerts','Watch for scoring runs, stops and other coaching alerts.'],
 stats:['Team stats','Compare possessions, efficiency, turnovers and offensive rebounds.']
};
export const presets={'Solo':1,'Coaching duo':2,'Full staff':4,'College / Pro':6};
export const limit=10;
export function station(index){
 return {name:'iPad '+(index+1),role:Object.keys(duties)[index]||'alerts',user:''};
}
export function preset(count,p,uid){
 const rows=Array.from({length:count},(_,i)=>station(i));
 if(count===1)rows[0].user=uid;
 else if(p.owner===uid)rows[1].user=uid;
 return rows;
}
export function decode(payload){
 try{
  const rows=JSON.parse(payload);
  if(Array.isArray(rows)&&rows.length>0&&rows.length<=limit&&
   rows.every(r=>r&&Object.hasOwn(duties,r.role)&&typeof r.role==='string'&&
    (r.stats===undefined||Array.isArray(r.stats)&&r.stats.every(k=>typeof k==='string'))&&
    typeof r.name==='string'&&r.name.length<=32&&typeof r.user==='string'&&r.user.length<=128))
   return rows.map(({name,role,user,stats,manager})=>{
    if(!stats)return {name,role,user};
    const row={name,role,user,stats};
    if(isManager(user)&&typeof manager==='string')row.manager=manager.slice(0,50);
    return row;
   });
 }catch{}
 return null;
}
export function issue(rows,p){
 if(!decode(JSON.stringify(rows)))return 'Choose a valid device setup.';
 if(rows.filter(r=>r.role==='scorer').length!==1)return 'Choose exactly one official scorer.';
 const names=new Set();
 for(const r of rows){
  const name=r.name.trim().toLowerCase();
  if(!name||names.has(name))return 'Give each iPad a different name.';
  names.add(name);
  if(isManager(r.user)&&shared(rows)){
   if(!r.manager?.trim())return 'Enter a manager name for '+r.name+'.';
   if(r.role==='scorer')return 'Choose a staff account with results access as game lead.';
  }else if(r.user&&!p.members.includes(r.user))return 'Replace the former staff member before publishing.';
  if(r.role==='scorer'&&!allowed(p,r.user,'results'))return 'Assign the scorer to a staff member with results access.';
 }
 return shared(rows)?splitIssue(rows,p):'';
}
export function available(r,p,uid){
 return p.members.includes(uid)&&(!r.user||r.user===uid)&&
  (r.role!=='scorer'||(uid===r.user&&allowed(p,uid,'results')));
}
