import {doc,deleteDoc,setDoc,serverTimestamp,runTransaction,onSnapshot} from 'firebase/firestore';
import {managerScreen} from './game-manager.js';

const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function pairingScreen(db,user,container){
 const key='bench-pair:'+user.uid;
 let done=false,off,close,ref;
 const title=document.createElement('h2'),info=document.createElement('p'),pin=document.createElement('code');
 const retry=document.createElement('button');
 const help=document.createElement('p');
 help.textContent='Leave this screen open and show the code to your coach. On the coach’s device, open Game Day → Assign stats. Publish the assignments, then enter this code on the manager’s card.';
 const remaining=document.createElement('strong');
 remaining.className='pair-time';
 let tick;
 function stopClock(){clearInterval(tick);remaining.textContent='';}
 title.textContent='Pair this iPad';retry.textContent='New code';
 function open(route){
  stopClock();off?.();
  if(done)return;
  try{sessionStorage.setItem(key,JSON.stringify(route));}catch{}
  close=managerScreen(db,route,container,true);
 }
 async function generate(){
  stopClock();off?.();
  if(ref)deleteDoc(ref).catch(()=>{});
  container.replaceChildren(title,info,pin,remaining,help,retry);
  retry.disabled=true;pin.textContent='';info.textContent='Connecting…';
  const code=Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>alphabet[v%32]).join('');
  ref=doc(db,'benchPairs',code);
  try{
   const expires=Date.now()+600000;
   await setDoc(ref,{uid:user.uid,at:serverTimestamp()});
   if(done)return;
   pin.textContent=code.match(/.{4}/g).join(' ');
   info.textContent='Show this one-time code only to your coach.';
   function countdown(){
    const seconds=Math.max(0,Math.ceil((expires-Date.now())/1000));
    remaining.textContent='Expires in '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
    if(!seconds){stopClock();pin.textContent='';info.textContent='Code expired. Request another.';}
   }
   tick=setInterval(countdown,1000);countdown();
   const current=ref;
   off=onSnapshot(current,snap=>{
    const data=snap.data();
    if(data?.operator&&!done&&current===ref){
     open([data.program,data.game,data.operator]);
     deleteDoc(current).catch(()=>{});
    }
   },()=>{
    if(done||current!==ref)return;
    stopClock();pin.textContent='';info.textContent='This iPad didn’t finish connecting. Get a new code and show it to your coach.';
   });
  }catch{info.textContent='Could not get a pairing code. Check your connection.';}
  finally{retry.disabled=false;}
 }
 retry.onclick=generate;
 let route;
 try{route=JSON.parse(sessionStorage.getItem(key));}catch{}
 if(Array.isArray(route)&&route.length===3&&route.every(v=>typeof v==='string'&&v&&!v.includes('/')))open(route);
 else generate();
 return ()=>{done=true;stopClock();off?.();close?.();if(ref)deleteDoc(ref).catch(()=>{});};
}

export function bindDevice(db,program,game,operator,version,code){
 const access=doc(db,'programs',program,'managerAccess',game);
 return runTransaction(db,async tx=>{
  const data=(await tx.get(access)).data();
  if(data?.version!==version)throw Error('Reopen assignments.');
  const devices={...data.devices};
  for(const [id,d] of Object.entries(devices))if(d.operator===operator)delete devices[id];
  if(code){
   const link=doc(db,'benchPairs',code);
   const ticket=(await tx.get(link)).data();
   if(!ticket||ticket.operator||devices[ticket.uid])throw Error('Invalid or used code.');
   devices[ticket.uid]={operator,at:serverTimestamp()};
   tx.update(link,{program,game,operator});
  }
  tx.update(access,{devices});
  // Wake matchup listeners so revoked operators close even before another play.
  tx.update(doc(db,'programs',program,'games',game),{pairChanged:serverTimestamp()});
  return devices;
 });
}
