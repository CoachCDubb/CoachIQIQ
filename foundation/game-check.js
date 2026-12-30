import {needsLocation} from './bench.js';
import {rotation} from './rotation.js';
import {describe} from './shared-data.js';

// Independently replay the credit ledger, including team-only plays. Check
// both directions so a missing row cannot hide behind a balanced team total.
const counts=['oreb','dreb','ast','to','foul','teamFoul','stl','blk','deflection','charge','loose','paint'];
const fields=[...counts,'pts','fg','fga','three','threes','ft','fta'];
function reconcile(plays,team,side,issues){
 const ledger=new Map();
 const name=side?'Opponent':'Our team';
 function add(key,field,n=1){
  if(!ledger.has(key))ledger.set(key,{});
  const row=ledger.get(key);
  row[field]=(row[field]||0)+n;
 }
 for(const e of plays){
  if(!counts.includes(e.kind)&&e.kind!=='fg'&&e.kind!=='ft')continue;
  for(const key of e.player?['',e.player]:['']){
   if(counts.includes(e.kind)){add(key,e.kind);continue;}
   const free=e.kind==='ft';
   if(typeof e.made!=='boolean'||!(free?[1]:[2,3]).includes(e.value))issues.push(name+' · invalid shot value');
   add(key,free?'fta':'fga');
   if(e.value===3)add(key,'threes');
   if(e.made){
    add(key,'pts',e.value);add(key,free?'ft':'fg');
    if(e.value===3)add(key,'three');
   }
  }
 }
 for(const key of new Set(['',...ledger.keys(),...team.players.keys()])){
  const actual=key?team.players.get(key):team.total;
  const wrong=fields.filter(k=>actual?.[k] !== (ledger.get(key)?.[k]??0));
  if(wrong.length)issues.push(name+(key?' #'+key:'')+' · check '+wrong.join(', ').toUpperCase());
 }
}

// Count each live scoring event directly, without using the box-score counters.
// Team-only baskets are legitimate and stay visible as a separate subtotal.
export function gameCheck(state,crew){
 const issues=[],notes=[];
 const active=state.log.filter(e=>!e.void);
 const sides=state.teams.map((t,side)=>{
  const plays=active.filter(e=>e.side===side);
  reconcile(plays,t,side,issues);
  const baskets=plays.filter(e=>e.made&&(e.kind==='fg'||e.kind==='ft'));
  const points=list=>list.reduce((sum,e)=>sum+e.value,0);
  const score=points(baskets),teamOnly=points(baskets.filter(e=>!e.player));
  const periods=Array.from({length:state.period},(_,i)=>points(baskets.filter(e=>e.period===i+1)));
  const credited=[...t.players.values()].reduce((sum,p)=>sum+p.pts,0);
  const v=t.total;
  if(score!==v.pts||score!==v.fg*2+v.three+v.ft||score!==credited+teamOnly||
     periods.some((n,i)=>n!==(t.periods[i+1]||0)))issues.push('Scoring totals disagree');
  if(plays.some(e=>e.period>state.period))issues.push('Plays beyond the current period');
  if(v.fg>v.fga||v.ft>v.fta||v.three>v.threes||v.threes>v.fga)issues.push('Invalid attempt counts');
  if(v.foul+v.teamFoul!==Object.values(t.fouls).reduce((n,m)=>n+m,0))issues.push('Foul totals disagree');
  if(teamOnly)notes.push((side?'Opponent':'Our team')+' · '+teamOnly+(teamOnly===1?' point':' points')+' without a jersey');
  const fouled=[...t.players].filter(([,p])=>p.foul>=5).map(([n,p])=>'#'+n+' ('+p.foul+')');
  if(fouled.length)notes.push((side?'Opponent':'Our team')+' · check foul limit for '+fouled.join(', '));
  if(v.ast>v.fg)notes.push((side?'Opponent':'Our team')+' · more assists than baskets');
  if(t.five.size>5)notes.push((side?'Opponent':'Our team')+' · check lineup changes');
  return {score,teamOnly,credited,periods};
 });
 // Cross-team plausibility checks flag entries to review. Incomplete
 // opponent tracking is legitimate, so these never change a score.
 for(const [i,t] of state.teams.entries()){
  const label=i?'Opponent':'Our team',other=state.teams[1-i].total;
  if(t.total.stl>other.to)notes.push(label+' · more steals than turnovers recorded for the other team');
  if(t.total.blk>other.fga-other.fg)notes.push(label+' · more blocks than missed shots recorded for the other team');
  const unassigned=active.filter(e=>e.side===i&&!e.player&&['oreb','dreb','ast','to','foul','stl','blk'].includes(e.kind));
  if(unassigned.length)notes.push(label+' · '+unassigned.length+(unassigned.length===1?' other stat':' other stats')+' without a jersey');
 }
 const missing=needsLocation(state).length;
 if(crew.spot&&missing)notes.push(missing+' shots awaiting locations');
 return {sides,issues:[...new Set(issues)],notes,running:rotation(state.log).running};
}

export function checkPanel(parent,add){
 const box=add(parent,'div',null,'game-check');
 const title=add(box,'strong');
 const status=add(box,'small');
 const lines=add(box,'div',null,'check-periods');
 const review=add(box,'div',null,'check-notes');
 add(box,'small','Compare with the official scorebook. Confirm every iPad shows Synced before posting.');
 return (audit,names,source)=>{
  const {sides,issues,notes,running}=audit;
  title.textContent='Score check · '+sides.map(s=>s.score).join(' – ');
  status.textContent=source.failed?'Review sync on this device':source.pending.length?source.pending.length+' pending on this device':
   source.cached||!navigator.onLine?'Offline on this device':source.busy?'Confirming uploads':issues.length?'Review totals':'Totals agree · check the official book';
  lines.replaceChildren();review.replaceChildren();
  for(const [i,s] of sides.entries()){
   const row=add(lines,'div');
   add(row,'b',names[i]);add(row,'span',s.periods.map((v,j)=>'P'+(j+1)+'  '+v).join('   /   '));
  }
  for(const text of [...issues,...notes,...(running?['Pause the game clock before posting.']:[])])add(review,'div',text);
 };
}

export function pendingSummary(game,items){
 const name=[game.team,game.opponent];
 return ['GameDay · Pending on this device · '+game.day, name.join(' vs '),
  'Compare with the live play log before making corrections. These entries may already have arrived.',
  ...items.map(({entry:e,undo,version})=>[
   'Setup '+version,'P'+e.period,name[e.side],undo?'Undo':'Entry',describe(e),
   e.kind==='spot'?'Shot '+e.shot+' · '+e.x+', '+e.y:'',new Date(e.time).toLocaleTimeString(),'ID '+e.id
  ].filter(Boolean).join(' · '))].join('\n');
}
