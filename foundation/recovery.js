import {doc,getDocFromServer,runTransaction,serverTimestamp} from 'firebase/firestore';
import {validateImportedGame,totals} from '../offline-app/dist/model.js';

export const sportOf=p=>p.sport??'basketball';
const refFor=(db,m)=>doc(db,'programs',m.program,'recovery',m.id);
const key=(uid,m)=>'hq-device:'+JSON.stringify([uid,m.program,m.id]);
export function deviceFor(uid,m){
 try{return JSON.parse(localStorage.getItem(key(uid,m)));}catch{return null;}
}
export function enable(uid,m){
 const token=deviceFor(uid,m)??{id:crypto.randomUUID(),epoch:1};
 localStorage.setItem(key(uid,m),JSON.stringify(token));
 return token;
}
export function scopeFor(uid,m,token){
 const parts=[uid,m.program,m.id];
 if(token?.epoch>1)parts.push(token.id);
 return JSON.stringify(parts);
}
function checkMatch(g,m){
 if(g.practice||g.team!==m.team||g.opponent!==m.opponent||g.gameDate!==m.day)
  throw Error('Check teams and date. Only the scheduled game can sync.');
}
export function checkWriter(old,token,uid,game){
 if(!old)return;
 if(old.writer!==uid||old.device!==token?.id||old.epoch!==token.epoch||old.source!==game.id)
  throw Error('Another device is recording this game. Stop here and open Cloud recovery.');
 if(old.revision>game.revision)throw Error('A newer save is available. Stop recording and open Cloud recovery.');
}
export function encode(game,match){
 checkMatch(game,match);
 const payload=JSON.stringify(game);
 if(new TextEncoder().encode(payload).length>850000)throw Error('This game is too large to send automatically. Download a game backup now.');
 const valid=validateImportedGame(JSON.parse(payload));
 if(valid.id!==game.id||!Number.isSafeInteger(game.revision)||game.revision<1)throw Error('Invalid game revision.');
 return payload;
}
export function decode(saved,match){
 const game=validateImportedGame(JSON.parse(saved.payload));
 checkMatch(game,match);
 if(game.id!==saved.source||game.revision!==saved.revision||saved.sport!=='basketball')
  throw Error('This copy does not match the game.');
 return game;
}
export function backupSession(db,match,uid,token,panel){
 const ref=refFor(db,match);
 const button=document.createElement('button');
 panel.querySelector('div').append(button);
 let latest,dirty=false,busy=false,timer,closed=false,blocked=false;
 function show(text){button.textContent=text;}
 show(token?'Backup ready':'Local only');
 button.disabled=!token;
 button.dataset.backup='true';
 button.setAttribute('aria-live','polite');
 function queue(delay=1200){
  if(!token||!dirty||blocked||busy||timer||closed)return;
  if(!navigator.onLine){show('Offline · saved here');return;}
  show('Backup pending');
  timer=setTimeout(save,delay);
 }
 async function save(){
  timer=null;
  if(!dirty||busy||blocked||!token)return;
  if(!navigator.onLine){show('Offline · saved here');return;}
  const game=latest;
  busy=true;dirty=false;
  show('Backing up…');
  try{
   const payload=encode(game,match);
   await runTransaction(db,async tx=>{
    const old=(await tx.get(ref)).data();
    checkWriter(old,token,uid,game);
    if(old?.revision===game.revision){
     if(old.payload!==payload&&token.epoch===1)throw Error('Two copies differ. Open Cloud recovery and check the score before continuing.');
     return;
    }
    if(old)tx.set(doc(ref,'history',String(old.revision%3)),old);
    tx.set(ref,{source:game.id,device:token.id,epoch:token.epoch,writer:uid,
     revision:game.revision,sport:'basketball',at:serverTimestamp(),payload});
   });
   if(latest)show('Synced · rev '+game.revision);
  }catch(err){
   if(!latest)return;
   dirty=true;
   if(['unavailable','deadline-exceeded','aborted','cancelled'].includes(err.code)){
    show('Pending · retrying');
   }else{
    blocked=true;
    show(err.code?'Cloud blocked · check access or handoff':err.message);
   }
  }finally{busy=false;if(dirty&&!closed)queue(game===latest?8000:500);}
 }
 function reconnect(){if(dirty&&token){clearTimeout(timer);timer=null;queue(0);}}
 function offline(){if(token&&dirty)show('Offline · saved here');}
 button.onclick=()=>{
  if(!token)return;
  if(busy)return;
  if(dirty){blocked=false;reconnect();}
  else alert('Wait for Synced on this device. Stop scoring here. On the next device, open Cloud recovery for this game.');
 };
 window.addEventListener('online',reconnect);
 window.addEventListener('offline',offline);
 function observe(game){
  if(!token||!game||closed||game.practice)return;
  // The locked final carries its own backup in the score transaction.
  // Don't flush the pre-lock revision alongside it on reconnect.
  if(game.transferLocked){
   if(latest?.id===game.id){
    clearTimeout(timer);timer=null;dirty=false;latest=null;
    show('Check final delivery');
   }
   return;
  }
  if(game.id===latest?.id&&game.revision===latest.revision)return;
  latest=game;dirty=true;queue();
 }
 return {
  observe,
  button,
  async final(tx,game){
   const old=(await tx.get(ref)).data();
   checkWriter(old,token,uid,game);
   return ()=>{
    if(!token)return;
    const payload=encode(game,match);
    if(old&&old.revision>=game.revision)throw Error('Check the latest cloud copy.');
    if(old)tx.set(doc(ref,'history',String(old.revision%3)),old);
    tx.set(ref,{source:game.id,device:token.id,epoch:token.epoch,writer:uid,
     revision:game.revision,sport:'basketball',at:serverTimestamp(),payload});
   };
  },
  close(){
   closed=true;
   window.removeEventListener('online',reconnect);
   window.removeEventListener('offline',offline);
   clearTimeout(timer);
   if(dirty&&!busy&&navigator.onLine)save();
  }
 };
}
async function stage(scope,game){
 // A separate namespace keeps previous unsent local possessions intact.
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('coachiq-desk-'+scope,1);
  req.onupgradeneeded=()=>req.result.createObjectStore('games',{keyPath:'id'});
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{
   const db=req.result,tx=db.transaction('games','readwrite');
   tx.oncomplete=()=>{db.close();resolve();};
   tx.onabort=()=>{db.close();reject(tx.error);};
   tx.objectStore('games').add(game);
  };
 });
}
function scoreReview(game,m){
 const score=game.finalScore||totals(game).score;
 const posted=m.us==null?'':score.our===m.us&&score.opponent===m.them?' · Matches posted score':' · Different from posted '+m.us+' – '+m.them;
 return game.team+' '+score.our+' – '+score.opponent+' '+game.opponent+' · Period '+game.period+' · Rev '+game.revision+posted;
}
export function checkFile(text,m){
 const game=validateImportedGame(JSON.parse(text));
 checkMatch(game,m);
 return 'Readable file · '+game.gameDate+' · '+scoreReview(game,m);
}
export async function recover(db,m,uid,open){
 const ref=refFor(db,m);
 const dlg=document.createElement('dialog');
 dlg.onBackdrop=()=>{if(!takingOver)dlg.close();};
 let takingOver=false;
 dlg.dataset.resultsProgram=m.program;
 dlg.dataset.game=m.id;
 document.body.append(dlg);
 dlg.onclose=()=>dlg.remove();
 dlg.innerHTML='<h2>Cloud recovery</h2><p role="status">Checking latest save…</p><div></div><button>Close</button>';
 dlg.querySelector('button').onclick=()=>dlg.close();
 const note=dlg.querySelector('p'),list=dlg.querySelector('div');
 dlg.showModal();
 try{
  function summary(copy,g,target=list){
   const row=document.createElement('p');
   row.textContent=(target===list?'Latest · ':'Earlier · ')+scoreReview(g,m)+' · '+copy.at.toDate().toLocaleString();
   target.append(row);
   const download=document.createElement('button');
   download.textContent='Download revision '+copy.revision;
   download.onclick=()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([copy.payload],{type:'application/json'}));
    a.download='CoachSense-'+m.id+'-'+copy.revision+'.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
   };
   target.append(download);
  }
  const history=document.createElement('button'),earlier=document.createElement('div');
  history.textContent='Previous cloud copies';
  history.onclick=async()=>{
   history.disabled=true;
   const snaps=await Promise.allSettled(['0','1','2'].map(slot=>getDocFromServer(doc(ref,'history',slot))));
   if(!dlg.open)return;
   const rows=[];
   let failed=0;
   for(const result of snaps){
    try{
     if(result.status==='rejected')throw result.reason;
     const copy=result.value.data();
     if(copy)rows.push({copy,game:decode(copy,m)});
    }catch{failed++;}
   }
   for(const entry of rows.sort((a,b)=>b.copy.revision-a.copy.revision)){
    try{summary(entry.copy,entry.game,earlier);}catch{failed++;}
   }
   history.textContent=failed?failed+' earlier slots unavailable or invalid':rows.length?'Earlier saves · download only':'No earlier copies yet';
  };
  list.after(history,earlier);
  const saved=(await getDocFromServer(ref)).data();
  if(!dlg.open)return;
  if(!saved){note.textContent='No current save online. Check earlier saves or open the game on the original device.';return;}
  const game=decode(saved,m);
  summary(saved,game);
  note.textContent='Stop the other tracker first. Confirm the score and last sync. Unsent plays stay on that device. Store downloads privately.';
  if(m.us==null){
   const take=document.createElement('button');
   take.className='primary';take.textContent='Take over on this device';
   list.append(take);
   take.onclick=async()=>{
    if(!confirm('Make this the active tracker using the displayed copy? Stop entering plays on the previous device.'))return;
    takingOver=take.disabled=true;
    try{
     const token={id:crypto.randomUUID(),epoch:saved.epoch+1};
     await stage(scopeFor(uid,m,token),game);
     await runTransaction(db,async tx=>{
      const scheduled=(await tx.get(doc(db,'programs',m.program,'games',m.id))).data();
      if(!scheduled||scheduled.us!=null||scheduled.crew||scheduled.team!==m.team||scheduled.opponent!==m.opponent||scheduled.day!==m.day)throw Error('Schedule changed.');
      const now=(await tx.get(ref)).data();
      if(!dlg.open||now?.payload!==saved.payload||now?.epoch!==saved.epoch||now?.revision!==saved.revision)throw Error('Newer save available.');
      const live=doc(db,'programs',m.program,'live',m.id);
      if((await tx.get(live)).exists())tx.delete(live);
      tx.set(ref,{...now,epoch:token.epoch,device:token.id,writer:uid,at:serverTimestamp()});
     });
     localStorage.setItem(key(uid,m),JSON.stringify(token));
     if(!dlg.open)return;
     dlg.close();
     open();
    }catch{takingOver=false;note.textContent='Could not open that revision. Check storage and connection, then reopen Cloud recovery for the latest save.';}
   };
  }
 }catch{note.textContent='Can’t open the latest save. Check Wi-Fi and the game date, then try again or review earlier saves.';}
}
