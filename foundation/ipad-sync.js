import {doc,runTransaction,serverTimestamp} from 'firebase/firestore';
import {grantMap,summarize} from './shared-data.js';
import {validate,duties} from '../nearby/Web/game.js';

const conflict=()=>{throw Error('Review the school game. Another tracker, score or lineup changed.');};
const equal=(a,b)=>Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>JSON.stringify(a[k])===JSON.stringify(b[k]));
// Native event IDs are random 128-bit hex strings. Keep all bits in the
// shared board's UUID-shaped key. Sequence is assigned once by the lead.
export function schoolEvents(g,uid){
 validate(g);
 const result={};
 for(const e of g.events){
  if(!/^[0-9a-f]{32}$/.test(e.id))conflict();
  const id=e.id.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,'$1-$2-$3-$4-$5');
  if(result[id])conflict();
  const {time,period,side,player,kind,five,made,value}=e;
  result[id]={id,by:uid,time,period,side,player,kind,void:!!e.void,
    ...(kind==='sub'?{five}:{}),...(['fg','ft'].includes(kind)?{made,value}:{})};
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
 const rows=[{name:'Lead iPad',user:uid,role:'scorer',stats:[...Object.keys(duties),'sub']}];
 const check=()=>{if(!active())throw Error('Program closed');};
 for(let left=expected.length+3;left>0;left--){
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
    tx.update(match,{crew:{...grantMap(rows,1),ipad:g.id,roster:b.roster}});
    return false;
   }
   if(m.crew.ipad!==g.id||m.crew.period!==uid||m.crew.version!==1)conflict();
   const data=(await tx.get(board)).data();
   check();
   if(!data||data.version!==1)conflict();
   let change;
   for(const old of Object.values(data.events)){
    const target=events[old.id];
    if(!target||!equal({...old,void:target.void},target)||old.void&&!target.void)conflict();
    if(!old.void&&target.void)change=target;
   }
   // Skip plays removed before first upload. Never revive an undone play.
   change??=expected.find(e=>!e.void&&!data.events[e.id]);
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
   if(station&&!closed)await nativeProgram('notice',{id:station.game.id,value:e.message?.startsWith('Review')||e.code==='permission-denied'?'Check the school game and your access. This iPad kept your plays.':'School update waiting. Keep CoachIQ open.'}).catch(()=>{});
  }finally{busy=false;}
 }
 const timer=setInterval(tick,6000);
 window.addEventListener('online',tick);
 window.addEventListener('coachSync',tick);
 return ()=>{closed=true;clearInterval(timer);window.removeEventListener('online',tick);window.removeEventListener('coachSync',tick);};
}
