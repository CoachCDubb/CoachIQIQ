import {doc,collection,query,where,getDocsFromServer,getDocFromServer,serverTimestamp,runTransaction} from 'firebase/firestore';
import {replay} from './gridiron.js';
import {callValid,snapshot} from './grid-analysis.js';
import {decode} from './play-design.js';

const check=(ok,message='Check the football game on the lead iPad.')=>{if(!ok)throw Error(message);};
const same=(a,b)=>a===b||!!a&&!!b&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)&&
 Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]));
const fields=['team','opponent','day','site','time'];
const matches=(g,b)=>g&&fields.every(k=>(g[k]??'')===(b[k]??''));
const change='The matchup changed. Check the date, teams, site and time on the schedule.';
const conflict='This game already has a score or play log. Compare both games. Nothing was replaced.';
export async function prepareField(ref,uid,game){
 const [school,match,live,roster,plays]=await Promise.all([
  getDocFromServer(ref),getDocFromServer(doc(ref,'games',game.id)),getDocFromServer(doc(ref,'footballLive',game.id)),
  getDocFromServer(doc(ref,'footballRosters','team-'+encodeURIComponent(game.team))),
  getDocsFromServer(query(collection(ref,'footballPlays'),where('team','==',game.team)))
 ]);
 check(school.data()?.sport==='football'&&school.data().owner===uid,'Open the football program as its head coach.');
 check(matches(match.data(),game),change);
 check(!live.exists()&&match.data().us===null,conflict);
 const binding={program:ref.id,uid,fixture:game.id,team:game.team,opponent:game.opponent,day:game.day,site:game.site,time:game.time||''};
 const players=(roster.data()?.players||[]).filter(p=>/^\d{1,3}$/.test(p.number)&&/^[a-f0-9-]{36}$/i.test(p.id)).map(({number,name,id,offense,defense})=>({number,name,id,offense:offense||'',defense:defense||''}));
 const library=[];
 for(const item of plays.docs){
  if(item.id.startsWith('formation-'))continue;
  const {version,payload}=item.data();
  library.push(snapshot(item.id,version,decode(payload)));
 }
 return {binding,players,library};
}

// Publish only locked lead books. Read the fixture, board and private calls
// together so an online scorer winning the race cannot be overwritten.
export async function publishField(ref,uid,{binding:b,book,calls={}},current=()=>true){
 check(current()&&b.uid===uid&&b.program===ref.id&&b.fixture&&!b.fixture.includes('/')&&book.final===true);
 check(['team','opponent','day'].every(k=>b[k]===book[k]),change);
 const plays=book.log;
 check(plays.length<=1200);
 const state=replay(plays),[us,them]=state.scores,entries={};
 check(state.phase!=='Try');
 for(const [i,e] of plays.entries()){
  if(!e.call)continue;
  check(/^[a-f0-9-]{36}$/.test(e.call)&&callValid(calls[e.call],state.history[i].before.side),'Review the linked playbook calls.');
  entries[e.call]=calls[e.call];
 }
 const target=doc(ref,'footballLive',b.fixture),match=doc(ref,'games',b.fixture),privateCalls=doc(ref,'footballCalls',b.fixture);
 await runTransaction(ref.firestore,async tx=>{
  const [school,g,board,linked]=await Promise.all([ref,match,target,privateCalls].map(r=>tx.get(r)));
  check(current()&&school.data()?.sport==='football'&&school.data().owner===uid,'Reopen the correct football program as head coach.');
  check(matches(g.data(),b),change);
  const prior=board.data();
  if(prior?.final&&prior.us===us&&prior.them===them&&g.data().us===us&&g.data().them===them&&
   same(prior.plays,plays)&&same(linked.data()?.entries||{},entries))return;
  check(!prior&&!linked.exists()&&g.data().us===null&&g.data().them===null,conflict);
  const stamp={at:serverTimestamp(),by:uid};
  tx.set(target,{...stamp,plays,version:1,crew:[uid,uid,uid],turn:state.turn,us,them,final:true});
  const key=Object.keys(entries)[0];
  if(key)tx.set(privateCalls,{...stamp,key,entries});
  tx.update(match,{...stamp,us,them});
 });
}

export function fieldPublisher(uid,active,bridge){
 let busy=false,closed=false;
 async function tick(){
  const ref=active();
  if(!ref||closed||busy||!navigator.onLine)return;
  busy=true;
  try{
   const raw=await bridge('fieldFinal',{uid,program:ref.id});
   if(!raw||closed)return;
   const payload=JSON.parse(raw),{binding,book}=payload;
   const receipt={game:book.id,fixture:binding.fixture,program:ref.id,uid};
   try{
    await publishField(ref,uid,payload,()=>!closed&&active()?.id===ref.id);
   }catch(e){
    if(!closed)await bridge('fieldNotice',{...receipt,review:[change,conflict].includes(e.message)?'yes':'no',message:e.code?'Check your connection, school access and published rules.':e.message});
    return;
   }
   if(!closed)await bridge('fieldReceipt',receipt);
  }catch{/* A closed or locked iPad can retry the same final. */}
  finally{busy=false;}
 }
 const timer=setInterval(tick,30000);
 window.addEventListener('online',tick);window.addEventListener('coachSync',tick);
 return ()=>{closed=true;clearInterval(timer);window.removeEventListener('online',tick);window.removeEventListener('coachSync',tick);};
}

// Optional, bounded preview images for the lead's current session only.
// The bridge caps the entire JSON packet at 700 KB. Never delay scoring for media.
export async function fieldPhotos(ref,packet){
 const {faceReader}=await import('./faces.js');
 const read=faceReader(doc(ref,'footballRosters','team-'+encodeURIComponent(packet.binding.team)),'faces');
 let budget=690000-new TextEncoder().encode(JSON.stringify(packet)).length;
 const photos={},queue=packet.players.slice();
 let done=false;
 async function worker(){
  while(!done&&budget>6000&&queue.length){
   const {id}=queue.shift();
   try{
    const src=await read(id);
    if(!src||done)continue;
    const image=new Image();image.src=src;await image.decode();
    const frame=document.createElement('canvas');frame.width=frame.height=88;
    frame.getContext('2d').drawImage(image,0,0,88,88);
    const jpeg=frame.toDataURL('image/jpeg',.72);
    if(!done&&jpeg.length+48<=budget){photos[id]=jpeg;budget-=jpeg.length+48;}
   }catch{/* A missing portrait never blocks the roster. */}
  }
 }
 await Promise.race([Promise.all(Array.from({length:6},worker)),new Promise(resolve=>setTimeout(resolve,3500))]);
 done=true;
 return photos;
}
