import {sharedFives,rankFives} from '../../offline-app/src/best-five.js';

// Use confirmed plays only. A period starts with the five already on court.
export function snapshot(g,periodOnly){
 const plays=[];
 let carry=[];
 for(const e of g.events){
  if(e.void)continue;
  if(periodOnly&&e.period!==g.period){
   if(e.kind==='sub')carry=e.five;
   continue;
  }
  plays.push(e);
 }
 const teams=[0,1].map(()=>({pts:0,shots:[],boards:0,offensive:0,turnovers:0,free:0,attempts:0,points:new Map()}));
 let streak=0,side=null;
 for(const e of plays){
  if(e.kind==='period'){side=null;streak=0;continue;}
  if(!['fg','ft','oreb','dreb','to'].includes(e.kind))continue;
  const t=teams[e.side];
  if(e.kind==='fg')t.shots.push(e);
  if(e.kind==='ft'){t.attempts++;if(e.made)t.free++;}
  if(e.kind==='to')t.turnovers++;
  if(e.kind==='oreb')t.offensive++;
  if(e.kind==='oreb'||e.kind==='dreb')t.boards++;
  if(e.made&&(e.kind==='fg'||e.kind==='ft')){
   t.pts+=e.value;
   if(e.player)t.points.set(e.player,(t.points.get(e.player)||0)+e.value);
   if(side!==e.side)streak=0;
   side=e.side;streak+=e.value;
  }
 }
 const rows=sharedFives([...plays].reverse().concat(carry.length?[{kind:'sub',side:0,five:carry}]:[]));
 return {teams,streak,side,rows};
}
const number=n=>'#'+n;

export function timeoutView(root,g,state,scope,metric,{add,playerName}){
 const names=[g.team,g.opponent];
 const {teams,streak,side,rows}=snapshot(g,scope);
 const title=add(root,'div',null,'breakScore');
 for(const [i,t] of teams.entries()){
  const block=add(title,'div');
  add(block,'span',names[i]);add(block,'strong',t.pts+'');
 }
 if(streak>=4)add(root,'p',names[side]+' scored the last '+streak+' points of period '+g.period+'.','streak40');
 const table=add(root,'div',null,'compare40');
 function compare(label,read){
  const line=add(table,'div');
  add(line,'b',read(teams[0],0));add(line,'span',label);add(line,'b',read(teams[1],1));
 }
 const fg=shots=>shots.length?shots.filter(s=>s.made).length+' of '+shots.length:'—';
 compare('Recent shots (up to 5)',t=>fg(t.shots.slice(-5)));
 compare('Field goals',t=>fg(t.shots));
 compare('3-pointers',t=>fg(t.shots.filter(s=>s.value===3)));
 compare('Free throws',t=>t.attempts?t.free+' of '+t.attempts:'—');
 compare('Turnovers',t=>String(t.turnovers));
 compare('Rebounds',t=>String(t.boards));
 compare('Offensive rebounds',t=>String(t.offensive));
 compare('Top scorer',(t,i)=>{
  const leaders=[...t.points].sort((a,b)=>b[1]-a[1]);
  if(!leaders.length)return '—';
  const [n,pts]=leaders[0],tied=leaders.filter(x=>x[1]===pts).length;
  return (tied>1?tied+' tied':number(n)+' '+playerName(i,n))+' · '+pts+' pts'+(tied>1?' each':'');
 });
 const floor=[...state.teams[0].five];
 if(!g.final){
  const trouble=floor.map(n=>[n,state.teams[0].players.get(n)?.foul||0]).filter(([,n])=>n>=3);
  if(trouble.length)add(root,'p','On court · 3+ fouls this game — '+trouble.map(([n,f])=>number(n)+' '+playerName(0,n)+' ('+f+')').join(', '),'notice');
 }
 const lineup=add(root,'div',null,'group40');
 const ranked=rankFives(rows,metric).filter(x=>x.n>=5);
 const current=rows.find(r=>r.players.every(n=>floor.includes(n)));
 const summary=r=>r.points[0]+' scored · '+r.points[1]+' allowed · '+r.boards[0]+' rebounds';
 if(current&&!g.final)add(lineup,'p','Current five together · '+summary(current));
 if(!ranked.length){
  add(lineup,'small',metric==='rebounds'?'A group needs 5 recorded rebounds by either team.':'A group needs 5 field goal attempts '+(metric==='margin'?'by each team.':metric==='offense'?'by us.':'by the opponent.'));
  return;
 }
 const {r,score}=ranked[0],i=metric==='defense'?1:0;
 const tied=ranked.filter(x=>x.score===score).length;
 const detail=metric==='rebounds'?r.boards[0]+' of '+(r.boards[0]+r.boards[1])+' rebounds':
  metric==='margin'?summary(r):r.production[i]+' points from '+r.samples[i]+' field goal attempts '+(i?'by the opponent':'by us');
 const identify=n=>[number(n),playerName(0,n)].filter(Boolean).join(' ');
 add(lineup,'strong',(tied>1?'Tied for first · ':'')+r.players.map(identify).join(' · '));
 add(lineup,'p',detail);
 if(!g.final&&floor.length===5){
  const incoming=r.players.filter(n=>!floor.includes(n));

  add(lineup,'small',incoming.length?'To match this group · In '+incoming.map(identify).join(', ')+' · Out '+floor.filter(n=>!r.players.includes(n)).map(identify).join(', '):'This group is on the court.');
 }
}
