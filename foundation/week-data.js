import {units,check,assignments} from './depth-data.js';
import {availability,positions} from './football.js';

export const situations=[
 ['First down','Second down','Third and short','Third and long','Fourth down','Red zone','Goal line','Two minute','Backed up'],
 ['Early downs','Third and short','Third and long','Fourth down','Red zone','Goal line','Two minute','Sudden change'],
 ['Kickoff','Kick return','Punt','Punt return','Field goal / PAT','Field goal block','Onside','Hands team']
];
export function emptyWeek(){return {health:{},units:units.map(()=>({focus:'',base:'',calls:[],subs:[]}))};}
export function validateWeek(w){
 const text=(v,n)=>typeof v==='string'&&v.length<=n;
 if(!w||!w.health||typeof w.health!=='object'||Array.isArray(w.health)||Object.keys(w.health).length>400||
  !Object.values(w.health).every(v=>availability.includes(v))||!Array.isArray(w.units)||w.units.length!==3)throw Error('Invalid game plan.');
 for(const u of w.units){
  if(!text(u.focus,500)||!text(u.base,48)||![u.calls,u.subs].every(a=>Array.isArray(a)&&a.length<=48))throw Error('Use up to 48 calls and 48 substitutions per unit.');
  for(const row of [...u.calls,...u.subs]){
   if(!text(row.pkg,48)||!text(row.situation,56)||!row.situation.trim()||!text(row.note,180))throw Error('Check the package, situation and notes.');
  }
  for(const c of u.calls)if(!text(c.call,100)||!c.call.trim()||!text(c.formation,64))throw Error('Enter a call and check the formation.');
  for(const s of u.subs)if(!text(s.in,128)||!text(s.out,128)||!s.in||!s.out||s.in===s.out)throw Error('Pick two different players.');
 }
 return w;
}
export function weekRoster(players,week){
 return players.map(p=>({...p,seasonStatus:p.status,status:week.health[p.id]||p.status}));
}
export function unitSummary(packages,players,base,unit){
 const library=packages.filter(p=>p.unit===unit);
 const selected=library.find(p=>p.id===base)||library[0];
 const audit=check(selected,players);
 return {library,selected,audit,missing:!!base&&selected.id!==base,ready:audit.filter(a=>a.starter?.status==='Available').length,
  covered:audit.filter(a=>a.next).length};
}
export function workloads(packages,players){
 const jobs=assignments(packages);
 return players.map(p=>{
  const roles=jobs.get(p.id)||[];
  const starts=[...new Set(roles.filter(r=>r.rank===0).map(r=>r.unit))];
  return {p,roles,starts,twoWay:starts.includes('Offense')&&starts.includes('Defense'),codes:positions(p)};
 }).sort((a,b)=>b.starts.length-a.starts.length||b.roles.length-a.roles.length||a.p.name.localeCompare(b.p.name));
}
export function rotationWarning(row,packages,players){
 const p=packages.find(t=>t.id===row.pkg),reserve=players.find(x=>x.id===row.in);
 if(!p)return 'Package removed';
 if(!players.some(x=>x.id===row.out)||!reserve)return 'Player removed';
 const starters=p.slots.map(s=>s.ids[0]);
 if(!starters.includes(row.out))return 'Outgoing player no longer starts';
 if(starters.includes(row.in))return 'Replacement already starts';
 return reserve.status==='Available'?'':'Replacement · '+reserve.status;
}
