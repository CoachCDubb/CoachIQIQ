import {activeTag} from '../nearby/Web/notes.js';
import {publicGoals,manual} from './objectives.js';
import {available} from '../nearby/Web/crew.js';
import {doc,runTransaction,serverTimestamp} from 'firebase/firestore';
import {grantMap,summarize} from './shared-data.js';
import {validate,duties} from '../nearby/Web/game.js';

const conflict=()=>{throw Error('Review the school game. Another tracker, score or lineup changed.');};
function equal(a,b){
 if(a===b)return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
 return Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
}
// Replay edits in order, one per authorized write. Never replace an
// intervening school correction or move a shot into another stint.
export function versionAt(target,index){
 const edits=target.edits||[];
 if(index>edits.length)conflict();
 const row=edits[index]||target;
 const result={...target,void:false,side:row.side,player:row.player};
 if(['fg','ft'].includes(target.kind)){result.made=row.made;result.value=row.value;}
 if(index)result.edits=edits.slice(0,index);
 else delete result.edits;
 return result;
}
export function pendingChange(old,target){
 if(!target)conflict();
 if(equal(old,target))return null;
 const n=old.edits?.length||0;
 if(!equal(old,versionAt(target,n)))conflict();
 if(n<(target.edits?.length||0))return versionAt(target,n+1);
 if(target.void)return target;
 conflict();
}
// Native event IDs are random 128-bit hex strings. Keep all bits in the
// shared board's UUID-shaped key. Sequence is assigned once by the lead.
export function schoolEvents(g,uid){
 validate(g);
 const result={};
 // Reserve a stable range between plays for the location and ordered coaching
 // entries. A streak must not depend on random UUID order after reconnect.
 const stride=g.coaching?5000:g.maps?2:1;
 for(const e of g.events){
  if(!/^[0-9a-f]{32}$/.test(e.id))conflict();
  const id=e.id.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,'$1-$2-$3-$4-$5');
  if(result[id])conflict();
  const {time,period,side,player,kind,five,made,value}=e;
  result[id]={id,by:uid,time:time*stride,period,side,player,kind,void:!!e.void,
    ...(e.edits?.length?{edits:e.edits.map(({side,player,made,value})=>({editor:uid,side,player,made,value}))}:{}),
    ...(kind==='sub'?{five}:{}),...(['fg','ft'].includes(kind)?{made,value}:{})};
  // A mapped shot and its location share a deterministic link. Keep
  // location metadata stable while correcting the shot credit or value.
  if(g.maps&&e.spot){
   const key='spot'+e.id;
   result[key]={id:key,by:uid,time:time*stride+1,period,side:e.edits?.[0]?.side??side,
    player:'',kind:'spot',shot:id,x:Math.round(e.spot.x/5),y:Math.round(e.spot.y/4.2),void:!!e.void};
  }
 }
 if(g.coaching)for(const [order,n] of (g.notes||[]).entries()){
  const id='note'+n.id;
  if(result[id])conflict();
  const base={id,by:uid,time:n.at*stride+2+order,period:n.period,side:0,player:'',void:!!n.void};
  if(n.kind==='tag'){
   const shot=g.events[n.at-1];
   if(shot?.id!==n.play)conflict();
   result[id]={...base,side:n.side,kind:n.side?'coverage':'call',label:n.label,points:n.points,void:!activeTag(n,shot)};
  }else if(n.kind==='grade')result[id]={...base,kind:'goal'+n.index,answer:n.answer};
  else result[id]={...base,kind:'timeout',label:'Other'};
 }
 return result;
}

// Each transaction commits one legal board change. A retry always reads
// server state first, including after a lost response or process restart.
export async function publishCourt(db,uid,program,station,active=()=>true){
 const {binding:b,game:g,role}=station;
 if(role!=='lead'||b.uid!==uid||b.program!==program||!b.fixture||b.fixture.includes('/'))conflict();
 const events=schoolEvents(g,uid),expected=Object.values(events);
 const ref=name=>doc(db,'programs',program,name,b.fixture);
 const match=ref('games'),board=ref('statBoards'),plan=ref('devicePlans');
 const rows=[{name:'Lead iPad',user:uid,role:'scorer',stats:[...Object.keys(duties).filter(k=>available(g,k)),'sub',...(g.maps?['spot']:[])]}];
 const goals=g.coaching?publicGoals(b.objectives):[];
 if(g.coaching){
  rows[0].stats.push('call','coverage');
  goals.forEach((goal,i)=>{if(manual(goal))rows[0].stats.push('goal'+i);});
  for(const n of g.notes||[])if(n.kind==='grade'&&(!goals[n.index]||!manual(goals[n.index])))conflict();
 }
 const check=()=>{if(!active())throw Error('Program closed');};
 for(let left=expected.reduce((n,e)=>n+1+(e.edits?.length||0),3);left>0;left--){
  check();
  const done=await runTransaction(db,async tx=>{
   const m=(await tx.get(match)).data();
   check();
   if(!m||m.team!==g.team||m.opponent!==g.opponent||m.day!==g.day||(m.time||'')!==(g.time||'')||m.site!==b.site)conflict();
   if(!m.crew){
    if(m.us!=null||(await tx.get(plan)).exists()||(await tx.get(board)).exists())conflict();
    check();
    tx.set(plan,{version:1,payload:JSON.stringify(rows),at:serverTimestamp()});
    tx.set(board,{revision:0,version:1,events:{}});
    tx.update(match,{crew:{...grantMap(rows,1),ipad:g.id,roster:b.roster,...(goals.length?{goals}:{})}});
    return false;
   }
   if(m.crew.ipad!==g.id||m.crew.period!==uid||m.crew.version!==1)conflict();
   const data=(await tx.get(board)).data();
   check();
   if(!data||data.version!==1)conflict();
   let change;
   for(const old of Object.values(data.events)){
    const target=events[old.id];
    const next=pendingChange(old,target);
    if(next)change=next;
   }
   // Skip plays removed before first upload. Never revive an undone play.
   if(!change){
    const missing=expected.find(e=>!e.void&&!data.events[e.id]);
    if(missing)change=versionAt(missing,0);
   }
   if(change){
    if(m.us!=null)conflict();
    tx.update(board,{last:change.id,version:1,revision:data.revision+1,['events.'+change.id]:change});
    return false;
   }
   if(!g.final){
    if(m.us!=null)conflict();
    return true;
   }
   const [us,them]=summarize(data.events).teams.map(t=>t.total.pts);
   if(m.us!=null){
    if(m.us!==us||m.them!==them||m.revision!==data.revision)conflict();
   }else tx.update(match,{us,them,by:uid,at:serverTimestamp(),revision:data.revision});
   return true;
  });
  if(done)return;
 }
 conflict();
}

export const inApp=()=>!!globalThis.webkit?.messageHandlers?.program;
export function nativeProgram(op,fields={}){
 return globalThis.webkit.messageHandlers.program.postMessage({op,...fields});
}
export function autoPublish(db,uid,current){
 if(!inApp())return ()=>{};
 let busy=false,closed=false;
 async function tick(){
  const program=current();
  if(!program||busy||closed||!navigator.onLine)return;
  busy=true;
  let station;
  try{
   const text=await nativeProgram('pull',{uid,program});
   if(!text)return;
   station=JSON.parse(text);
   await publishCourt(db,uid,program,station,()=>!closed&&current()===program);
   await nativeProgram('receipt',{id:station.game.id,rev:String(station.game.rev)});
  }catch(e){
   if(station&&!closed)await nativeProgram('notice',{id:station.game.id,value:e.message?.startsWith('Review')||e.code==='permission-denied'?'Check the school game and your access. This iPad kept your plays.':'School update waiting. Keep CoachSense open.'}).catch(()=>{});
  }finally{busy=false;}
 }
 const timer=setInterval(tick,6000);
 window.addEventListener('online',tick);
 window.addEventListener('coachSync',tick);
 return ()=>{closed=true;clearInterval(timer);window.removeEventListener('online',tick);window.removeEventListener('coachSync',tick);};
}
