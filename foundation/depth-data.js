import {positions} from './football.js';

export const units=['Offense','Defense','Special teams'];
// Separate lines in the field view. Each label is independently editable.
export const formations=[
 ['11 personnel · 1 RB, 1 TE','X LT LG C RG RT TE Z|Slot|QB RB'],
 ['12 personnel · 1 RB, 2 TE','X LT LG C RG RT TE Z|H|QB RB'],
 ['21 personnel · 2 RB, 1 TE','X LT LG C RG RT TE Z|QB FB|RB'],
 ['10 personnel · 1 RB, 0 TE','X LT LG C RG RT Z|Slot-L Slot-R|QB RB'],
 ['22 personnel · 2 RB, 2 TE','TE-L LT LG C RG RT TE-R X|QB FB|RB'],
 ['Goal line · 2 RB, 3 TE','TE-L LT LG C RG RT TE-R|H QB FB|RB'],
 ['4–2–5','FS SS|CB-L Will Mike Nickel CB-R|DE-L DT NT DE-R'],
 ['4–3','FS SS|CB-L Will Mike Sam CB-R|DE-L DT NT DE-R'],
 ['3–4','FS SS|CB-L OLB-L Will Mike OLB-R CB-R|DE-L NT DE-R'],
 ['3–3–5','FS SS|CB-L Mike Nickel CB-R|Will Sam|DE-L NT DE-R'],
 ['Dime · 6 DB','FS SS|CB-L Nickel Mike Dime CB-R|DE-L DT NT DE-R'],
 ['Kickoff','L5 L4 L3 L2 L1|K|R1 R2 R3 R4 R5'],
 ['Kick return','L2 L1 C R1 R2|Wing-L Upback Wing-R|Lead|KR-L KR-R'],
 ['Punt','Gun-L LT LG LS RG RT Gun-R|Wing-L PP Wing-R|P'],
 ['Punt return','PR|Hold-L Hold-R|L4 L3 L2 L1 R1 R2 R3 R4'],
 ['Field goal / PAT','End-L LT LG LS RG RT End-R|Wing-L Wing-R|Holder K'],
 ['Field goal block','Safety|Edge-L DT-L NT DT-R Edge-R|L2 L1 Mike R1 R2']
].map(([name,lines],i)=>({name,unit:units[i<6?0:i<11?1:2],lines:lines.split('|').map(line=>line.split(' '))}));
export const ranks=['Starter','First backup','Second backup'];
export function makePackage(index,id,source){
 const t=formations[index];
 const slots=t.lines.flat().map(label=>{
  const match=source?.slots.find(s=>s.label===label);
  return {label,ids:match?[...match.ids]:['','','']};
 });
 return {id,template:index,unit:t.unit,name:t.name,slots};
}
export const defaults=()=>[0,6,11].map((i,n)=>makePackage(i,'base-'+n));
export function validate(packages){
 if(!Array.isArray(packages)||packages.length<1||packages.length>36)throw Error('Use 1 to 36 packages per team.');
 const ids=new Set(),names=new Set();
 for(const p of packages){
  if(!Number.isInteger(p.template)||!formations[p.template]||p.unit!==formations[p.template].unit||
   typeof p.id!=='string'||!/^[-a-zA-Z0-9]{1,48}$/.test(p.id)||ids.has(p.id)||!Array.isArray(p.slots)||p.slots.length!==11)throw Error('Invalid package.');
  if(typeof p.name!=='string'||!p.name.trim()||p.name.length>54||names.has(p.unit+p.name.trim().toLowerCase()))throw Error('Give each package in a unit a unique name.');
  ids.add(p.id);names.add(p.unit+p.name.trim().toLowerCase());
  const starters=new Set(),labels=new Set();
  for(const s of p.slots){
   if(typeof s.label!=='string'||!s.label.trim()||s.label.length>12||labels.has(s.label.trim().toUpperCase()))throw Error('Use a different label for each position, like WR-L and WR-R.');
   labels.add(s.label.trim().toUpperCase());
   if(!Array.isArray(s.ids)||s.ids.length!==3||s.ids.some(v=>typeof v!=='string'||v.length>128))throw Error('Invalid depth chart.');
   const used=s.ids.filter(Boolean);
   if(new Set(used).size!==used.length)throw Error('A player can only appear once at this position.');
   if(s.ids[0]&&starters.has(s.ids[0]))throw Error('A player cannot start twice in one package. Move the other starter first.');
   starters.add(s.ids[0]);
  }
 }
 if(units.some(unit=>!packages.some(p=>p.unit===unit)))throw Error('Keep at least one package in each unit.');
 return packages;
}
export function assign(pkg,slot,rank,id){
 const row=pkg.slots[slot].ids;
 const prev=id?row.indexOf(id):-1;
 if(prev!==-1)row[prev]=row[rank];
 row[rank]=id;
}
// Coaches can use their own exact position codes as well as common groups.
const groups={X:['WR'],Z:['WR'],SLOT:['WR'],H:['TE'],LT:['OT','OL'],RT:['OT','OL'],LG:['OG','OL'],RG:['OG','OL'],C:['OL'],FB:['RB'],MIKE:['MLB','ILB','LB'],WILL:['LB','OLB','ILB'],SAM:['LB','OLB'],OLB:['LB'],SS:['S','DB'],FS:['S','DB'],CB:['DB'],NICKEL:['DB','CB'],DIME:['DB','CB'],DT:['DL'],NT:['DT','DL'],DE:['EDGE','DL'],K:['PK','KOS'],HOLDER:['HOLDER'],KR:['PR'],PR:['KR']};
export function matchScore(player,pkg,label){
 const field=['offense','defense','special'][units.indexOf(pkg.unit)];
 const codes=positions({[field]:player[field]});
 const key=label.trim().toUpperCase(),base=key.replace(/-[LR]$/,'');
 if(codes.includes(key))return 3;
 if(codes.includes(base))return 2;
 return codes.some(c=>groups[base]?.includes?.(c))?1:0;
}
export function suggestions(pkg,players){
 const result=structuredClone(pkg);
 const available=players.filter(p=>p.status==='Available');
 const used=new Set(result.slots.flatMap(s=>s.ids).filter(Boolean));
 for(let rank=0;rank<3;rank++){
  const open=result.slots.filter(s=>!s.ids[rank]&&(!rank||s.ids[rank-1])).map(s=>({
   s,choices:available.map(p=>({id:p.id,n:matchScore(p,pkg,s.label)})).filter(x=>x.n&&!used.has(x.id)).sort((a,b)=>b.n-a.n)
  }));
  open.sort((a,b)=>a.choices.length-b.choices.length);
  for(const {s,choices} of open){
   const option=choices.find(x=>!used.has(x.id));
   if(option){s.ids[rank]=option.id;used.add(option.id);}
  }
 }
 return result;
}
export function check(pkg,players){
 const roster=new Map(players.map(p=>[p.id,p]));
 const starters=new Set(pkg.slots.map(s=>s.ids[0]).filter(Boolean));
 const reserved=new Set(starters),numbers=new Map(),backups=new Map();
 for(const s of pkg.slots){
  const n=roster.get(s.ids[0])?.number;
  if(n)numbers.set(+n,(numbers.get(+n)||0)+1);
  for(const id of s.ids.slice(1))if(id)backups.set(id,(backups.get(id)||0)+1);
 }
 return pkg.slots.map(({label,ids})=>{
  const [starter,...bench]=ids.map(id=>roster.get(id));
  const flags=[];
  if(!starter)flags.push(ids[0]?'Starter removed':'No starter');
  else{
   if(starter.status!=='Available')flags.push('Starter · '+starter.status);
   if(starter.number&&numbers.get(+starter.number)>1)flags.push('Shared starter number');
  }
  if(ids.slice(1).some(id=>id&&!roster.has(id)))flags.push('Backup removed');
  const ready=bench.filter(p=>p?.status==='Available'&&!starters.has(p.id));
  if(bench.some(p=>p&&starters.has(p.id)))flags.push('Backup starts elsewhere');
  if(ready.some(p=>backups.get(p.id)>1))flags.push('Backup covers multiple spots');
  if(!ready.length)flags.push('No available backup off the field');
  const next=ready.find(p=>!reserved.has(p.id));
  const needs=!starter||starter.status==='Out';
  if(needs&&next)reserved.add(next.id);
  return {label,starter,flags,next,needs};
 });
}
export function changes(before,after){
 const starters=p=>p.slots.map(s=>s.ids[0]).filter(Boolean);
 const a=starters(before),b=starters(after);
 return {enter:b.filter(id=>!a.includes(id)),leave:a.filter(id=>!b.includes(id)),
  move:after.slots.filter(s=>s.ids[0]&&a.includes(s.ids[0])&&before.slots.find(x=>x.ids[0]===s.ids[0]).label!==s.label)
   .map(s=>({id:s.ids[0],from:before.slots.find(x=>x.ids[0]===s.ids[0]).label,to:s.label}))};
}

export function assignments(packages){
 const jobs=new Map();
 for(const p of packages)for(const [spot,s] of p.slots.entries()){
  s.ids.forEach((id,rank)=>{
   if(!id)return;
   if(!jobs.has(id))jobs.set(id,[]);
   jobs.get(id).push({unit:p.unit,packageId:p.id,name:p.name,spot,label:s.label,rank});
  });
 }
 return jobs;
}

// Swapping an existing starter must never leave them backing up themselves.
export function trade(pkg,a,b){
 const next=structuredClone(pkg);
 const left=next.slots[a].ids,right=next.slots[b].ids;
 [left[0],right[0]]=[right[0],left[0]];
 for(const ids of [left,right])if(ids[0]){
  const depth=ids.slice(1).filter(id=>id&&id!==ids[0]);
  ids[1]=depth[0]||'';ids[2]=depth[1]||'';
 }
 return next;
}
