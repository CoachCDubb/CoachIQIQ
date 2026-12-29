export const tags={call:'Offensive plays',coverage:'Defensive coverages',matchup:'Matchups'};
export const duration=ms=>[Math.floor(ms/60000),Math.floor(ms/1000)%60].map(v=>String(v).padStart(2,'0')).join(':');
export const signed=n=>n>0?'+'+n:String(n);
export function gameRoster(players){
 return players.map(({jersey,name})=>{
  const parts=name.trim().split(/\s+/);
  const suffix=/^(jr|sr|ii|iii|iv)\.?$/i.test(parts.at(-1))&&parts.length>2;
  return {jersey,name:parts.length>1?Array.from(parts[0])[0]+'. '+parts.slice(suffix?-2:-1).join(' '):parts[0]};
 });
}
export function substitute(floor,e){
 if(e.five)return new Set(e.five);
 floor.delete(e.out);floor.add(e.player);return floor;
}
// Replay in the same order as the box score. Clock corrections never award minutes.
export function rotation(log,now=Date.now()){
 return rotationClock(log)(now);
}

// One replay per board snapshot. Live displays only need to advance the active
// five and clocks until the next edit. Keep future-dated plays from accruing
// time early when two stations disagree about wall time.
export function rotationClock(log){
 let length=480000,left=length,running=false,anchor=0,elapsed=0;
 let shotLength=30000,shotLeft=shotLength,held=false;
 const teams=[0,1].map(()=>({floor:new Set(),players:new Map(),units:new Map()}));
 const scouting={call:new Map(),coverage:new Map(),matchup:new Map()};
 function player(t,j){
  if(!t.players.has(j))t.players.set(j,{ms:0,net:0,since:null});
  return t.players.get(j);
 }
 function unit(t){
  const key=[...t.floor].sort().join(' · ');
  if(!t.units.has(key))t.units.set(key,{ms:0,for:0,against:0});
  return t.units.get(key);
 }
 function advance(time){
  const delta=running?Math.min(left,Math.max(0,time-anchor)):0;
  anchor=time;
  if(!delta)return;
  if(!held)shotLeft=Math.max(0,shotLeft-delta);
  elapsed+=delta;left-=delta;
  if(!left)running=false;
  for(const t of teams){
   for(const j of t.floor)player(t,j).ms+=delta;
   if(t.floor.size===5)unit(t).ms+=delta;
  }
 }
 for(let i=log.length-1;i>=0;i--){
  const e=log[i];
  if(e.void)continue;
  advance(e.time);
  if(e.kind==='period'){left=e.action==='overtime'?e.seconds*1000:length;running=false;shotLeft=shotLength;held=false;}
  if(e.kind==='playClock'){
   if(e.action==='length')shotLength=e.seconds*1000;
   if(['length','reset'].includes(e.action))shotLeft=e.seconds*1000;
   held=e.action==='hold';
  }
  if(e.kind==='clock'){
   if(e.action==='length')length=e.seconds*1000;
   if(['set','length'].includes(e.action))left=e.seconds*1000;
   running=e.action==='start'&&left>0;
  }
  if(e.kind==='sub'){
   const t=teams[e.side],next=substitute(new Set(t.floor),e);
   for(const j of t.floor)if(!next.has(j))player(t,j).since=elapsed;
   for(const j of next)player(t,j).since=null;
   t.floor=next;
   if(next.size===5)unit(t);
  }
  if(e.made)teams.forEach((t,s)=>{
   if(t.floor.size!==5)return;
   unit(t)[s===e.side?'for':'against']+=e.value;
   for(const j of t.floor)player(t,j).net+=s===e.side?e.value:-e.value;
  });
  if(Object.hasOwn(tags,e.kind)){
   const map=scouting[e.kind],key=e.kind==='matchup'?'#'+e.player+' vs #'+e.rival:e.label;
   const row=map.get(key)||{count:0,points:0,scores:0};
   row.count++;row.points+=e.points;if(e.points)row.scores++;
   map.set(key,row);
  }
 }
 return now=>{
  if(now>anchor)advance(now);
  return {teams,scouting,shotLength,shotLeft,held,left,length,running,elapsed};
 };
}
