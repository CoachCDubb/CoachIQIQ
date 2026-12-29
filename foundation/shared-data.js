import {tags,substitute,duration} from './rotation.js';
import {isManager} from './manager-data.js';
// The assignment key is also the write capability checked by Firestore.
export const categories={
 fg:'Field goals',ft:'Free throws',sub:'Substitutions',oreb:'Offensive rebounds',dreb:'Defensive rebounds',
 foul:'Personal fouls',teamFoul:'Team-only fouls',ast:'Assists',to:'Turnovers',stl:'Steals',blk:'Blocks',
 deflection:'Deflections',charge:'Charges taken',loose:'Loose balls',paint:'Paint touches',spot:'Shot locations',playClock:'Play clock (shot clock)',...tags
};
export const shared=rows=>Array.isArray(rows?.[0]?.stats);
export function split(rows){
 const assignments=[['fg','ft','sub'],['oreb','dreb','foul','teamFoul'],['ast','to','stl','blk'],['spot'],['deflection','charge','loose','paint',...Object.keys(tags)]];
 return rows.map((r,i)=>({...r,stats:assignments.slice(i,i===rows.length-1?undefined:i+1).flat()}));
}
export function grantMap(rows,version){
 const crew={version};
 for(const r of rows){
  if(r.role==='scorer')crew.period=r.user;
  if(isManager(r.user))(crew.managers??={})[r.user]=r.manager;
  for(const key of r.stats)crew[key]=r.user;
 }
 return crew;
}
export function contributor(p,id){
 return p.members.includes(id)&&(id===p.owner||['Assistant coach','Associate head coach','Manager','Statistician'].includes(p.staff?.[id]?.role));
}
export function splitIssue(rows,p){
 const keys=new Set(),users=new Set();
 for(const r of rows){
  if(!Array.isArray(r.stats))return 'Choose shared entry for all stations.';
  if(!r.stats.length&&r.role!=='scorer')continue;
  if(!isManager(r.user)&&!contributor(p,r.user))return 'Assign '+r.name+' to a staff account with an active role.';
  if(users.has(r.user))return 'Use a separate staff account for each input device.';
  users.add(r.user);
  for(const key of r.stats){
   if(!Object.hasOwn(categories,key)||keys.has(key))return 'Each stat can belong to only one iPad.';
   keys.add(key);
  }
 }
 if(!keys.has('fg')||!keys.has('ft'))return 'Assign field goals and free throws to track the full score.';
 return '';
}
export function describe(e){
 const who=e.player?'#'+e.player+' · ':'';
 if(e.kind.startsWith('goal'))return 'Objective '+(Number(e.kind.slice(4))+1)+' · '+e.answer;
 if(e.kind==='timeout')return 'Timeout · '+e.label;
 if(e.kind==='period')return e.action==='overtime'?'Overtime · '+duration(e.seconds*1000):'Period '+e.period;
 if(e.kind==='playClock')return 'Shot clock · '+e.action+(e.seconds!=null?' '+e.seconds+'s':'');
 if(e.kind==='clock')return 'Clock · '+e.action+(e.seconds!=null?' '+duration(e.seconds*1000):'');
 if(tags[e.kind])return (e.label||who+'vs #'+e.rival)+' · '+e.points+' pts · '+tags[e.kind];
 if(e.five)return 'Five · #'+e.five.join('  #');
 if(e.kind==='sub')return (e.out?'#'+e.out+' off · ':'')+who+'on';
 if(e.kind==='fg'||e.kind==='ft')return who+(e.made?'Made ':'Missed ')+e.value+' PT';
 return who+categories[e.kind];
}
export function counters(){
 return {pts:0,fg:0,fga:0,three:0,threes:0,ft:0,fta:0,oreb:0,dreb:0,foul:0,teamFoul:0,ast:0,to:0,stl:0,blk:0,deflection:0,charge:0,loose:0,paint:0};
}
export function summarize(events){
 const teams=[0,1].map(()=>({total:counters(),players:new Map(),five:new Set(),fouls:{},periods:{}}));
 const log=Object.values(events).sort((a,b)=>a.time-b.time||a.id.localeCompare(b.id));
 const spots=new Map();
 let period=1;
 for(const e of log){
  if(e.void||e.kind==='timeout'||e.kind==='playClock'||e.kind==='clock'||tags[e.kind]||e.kind.startsWith('goal'))continue;
  if(e.kind==='period'){period=e.period;continue;}
  if(e.kind==='spot'){spots.set(e.shot,e);continue;}
  const t=teams[e.side];
  if(e.kind==='sub'){
   t.five=substitute(t.five,e);continue;
  }
  const lines=[t.total];
  if(e.player){
   if(!t.players.has(e.player))t.players.set(e.player,counters());
   lines.push(t.players.get(e.player));
  }
  if(e.kind==='foul'||e.kind==='teamFoul')t.fouls[e.period]=(t.fouls[e.period]||0)+1;
  if(e.made)t.periods[e.period]=(t.periods[e.period]||0)+e.value;
  for(const c of lines){
   if(e.kind==='fg'||e.kind==='ft'){
    c[e.kind+'a']++;
    if(e.value===3)c.threes++;
    if(e.made){
     c.pts+=e.value;c[e.kind]++;
     if(e.value===3)c.three++;
    }
   }else c[e.kind]++;
  }
 }
 return {teams,period,log:log.reverse(),spots};
}
