import {browserLocalPersistence,setPersistence} from 'firebase/auth';
import {doc,runTransaction,serverTimestamp} from 'firebase/firestore';

const key=uid=>'hq-court-1:'+uid;
const name=value=>String(value||'').trim().replace(/\s+/g,' ').toLowerCase();
const ready='serviceWorker' in navigator?
 navigator.serviceWorker.register('/sw.js').then(()=>navigator.serviceWorker.ready).catch(()=>null):Promise.resolve(null);
export function savedCourt(uid){
 try{return JSON.parse(localStorage.getItem(key(uid)));}catch{return null;}
}
export function validateFinal(game,match){
 if(game.status!=='completed'||!game.transferLocked||game.practice||game.gameDate!==match.day||
    name(game.team)!==name(match.team)||name(game.opponent)!==name(match.opponent))
  throw Error('Game details differ from the schedule. Check the date and both teams.');
 const {our:us,opponent:them}=game.finalScore||{};
 if(![us,them].every(n=>Number.isInteger(n)&&n>=0&&n<=999))throw Error('Invalid final score.');
 return {us,them};
}
export function resultChange(existing,match,score){
 if(!existing||existing.team!==match.team||existing.opponent!==match.opponent||existing.day!==match.day)
  throw Error('The scheduled game changed or was removed.');
 if(existing.us===null&&existing.them===null)return score;
 if(existing.us===score.us&&existing.them===score.them)return null;
 throw Error('A different final is already saved. Review it in Game Day. Nothing was overwritten.');
}
export async function remember(auth,match){
 if(!(await Promise.race([ready,new Promise(resolve=>setTimeout(()=>resolve(null),8000))])))
  throw Error('Offline files unavailable. Stay online and reload before trying again.');
 const uid=auth.currentUser.uid;
 await setPersistence(auth,browserLocalPersistence);
 if(auth.currentUser?.uid!==uid)throw Error('Sign in again.');
 localStorage.setItem(key(uid),JSON.stringify(match));
}
export function openCourt(auth,db,match){
 const uid=auth.currentUser.uid;
 const panel=document.createElement('dialog');
 panel.className='court';
 panel.innerHTML='<div><button>Back to program</button><small role="status"></small></div>';
 const frame=document.createElement('iframe');
 frame.title='CoachIQ GameDay';
 const label=panel.querySelector('small');
 function status(){
  const saved=savedCourt(uid);
  const prepared=saved?.program===match.program&&saved?.id===match.id;
  label.textContent=(navigator.onLine?'':'Offline · ')+(prepared?'Saved on this device':'Keep this tab open')+' · Finish game, then Send final';
 }
 frame.coachDesk={
  scope:JSON.stringify([uid,match.program,match.id]),
  link:{format:'coachiq-team-link',schema:1,teams:[match.team],season:match.season},
  prep:{team:match.team,opponent:match.opponent,gameDate:match.day,season:match.season,objectives:[]},
  async send(game){
   const score=validateFinal(game,match);
   const ref=doc(db,'programs',match.program,'games',match.id);
   await runTransaction(db,async tx=>{
    if(auth.currentUser?.uid!==uid)throw Error('Sign in to the tracking account.');
    const change=resultChange((await tx.get(ref)).data(),match,score);
    if(change)tx.update(ref,{...change,by:uid,at:serverTimestamp()});
   });
   return 'Final score saved to your program. Detailed stats stay on this device.';
  }
 };
 panel.querySelector('button').onclick=()=>panel.close();
 panel.onclose=()=>{
  window.removeEventListener('online',status);
  window.removeEventListener('offline',status);
  panel.remove();
 };
 window.addEventListener('online',status);
 window.addEventListener('offline',status);
 document.body.append(panel);
 panel.showModal();
 status();
 frame.srcdoc=new TextDecoder().decode(Uint8Array.from(atob(GAME_DAY_HTML),c=>c.charCodeAt(0)));
 panel.append(frame);
}
