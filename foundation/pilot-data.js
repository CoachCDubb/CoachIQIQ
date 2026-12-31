import {footballRoles} from './football.js';
export const roles=['Assistant coach','Associate head coach','Manager','Statistician','Read only'];
export const grants={schedule:'Schedule',results:'Results and backups',practice:'Practice and rosters',development:'Development',scout:'Scouting'};
export function allowed(p,uid,key){
 if(!p?.members?.includes(uid))return false;
 if(uid===p.owner)return true;
 const info=p.staff?.[uid];
 if(p.sport==='football')return footballRoles.includes(info?.role)&&info.role!=='Read only'&&(info[key]===true||key==='viewRoster'&&info.editRoster===true);
 return roles.includes(info?.role)&&info.role!=='Read only'&&info[key]===true&&
  (key!=='development'||info.practice===true);
}
export function audit(p){
 return p.members.map(id=>{
  const info=p.staff?.[id],owner=id===p.owner;
  const enabled=Object.keys(grants).filter(key=>allowed(p,id,key));
  const ignored=Object.keys(grants).filter(key=>info?.[key]&&!enabled.includes(key));
  return {name:owner?'Head coach':info?.name||'Unnamed staff',role:owner?'Owner':info?.role||'Missing role',
   enabled,review:!owner&&(!roles.includes(info?.role)||!!ignored.length)};
 });
}
export function validShortcut(m){
 return !!m&&['program','id','team','opponent','day'].every(k=>typeof m[k]==='string'&&m[k].trim())&&
  !m.program.includes('/')&&!m.id.includes('/')&&/^\d{4}-\d{2}-\d{2}$/.test(m.day);
}
export function shortcutAllowed(saved,programs,confirmed){
 if(!validShortcut(saved))return false;
 const program=programs.find(d=>d.id===saved.program);
 return program?program.results:!confirmed;
}
export function capacity(estimate){
 if(!Number.isFinite(estimate?.quota)||!Number.isFinite(estimate.usage)||estimate.quota<=0)return null;
 const free=Math.max(0,Math.floor((estimate.quota-estimate.usage)/1048576));
 return {free,low:free<50};
}
export const steps=[
 'Reopen offline on this device and verify a saved test score.',
 'Reconnect and confirm the final reached History.',
 'Rehearse backup and handoff with a second approved device.',
 'Check the deployed layout and team printout on this device.'
];
export const oversight=[
 'Review staff grants and confirm access removal on a second account.',
 'Confirm school approval, retention dates and a deletion contact.',
 'Review Firebase usage, budget alerts and the fallback scoring procedure.'
];
export function checklist(owner){return owner?[...steps,...oversight]:steps;}
export function readChecks(raw,count){
 try{
  const parsed=JSON.parse(raw);
  return Array.from({length:count},(_,i)=>Number.isSafeInteger(parsed?.[i])&&parsed[i]>0&&parsed[i]<=Date.now()?parsed[i]:0);
 }catch{return Array(count).fill(0);}
}
export function summary(checks,marks){
 if(checks.some(c=>c.state==='Needs attention'))return 'Needs attention';
 if(!checks.length||checks.some(c=>c.state!=='Passed')||!marks.length||marks.some(x=>!x))return 'Review needed';
 return 'Rehearsal complete';
}
// Export only check names and statuses. Avoid identifiers, free text and device details.
export function diagnosticReport(checks,marks,version){
 return ['CoachSense '+version+' · '+summary(checks,marks),new Date().toISOString(),
  ...checks.map(c=>c.name+' · '+c.state),
  'Manual checks · '+marks.filter(Boolean).length+' of '+marks.length].join('\n');
}
