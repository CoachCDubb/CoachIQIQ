import {corrected} from './correction.js';
import {periodAllowed} from './court-status.js';
import {gameCheck} from './game-check.js';
import {localClear,restoreWrites,disposition,archiveDamaged} from './outbox.js';
import {evaluate} from './objectives.js';
import {doc,getDocFromServer,onSnapshot,increment,updateDoc,runTransaction,serverTimestamp} from 'firebase/firestore';
import {summarize} from './shared-data.js';

// Every action gets a permanent key. Independent writes touch one map field only.
// Keep the original key through network retries, even if the first ACK was lost.
export function connectBoard(db,program,game,uid,changed){
 const ref=doc(db,'programs',program,'statBoards',game.id);
 const fixture=doc(db,'programs',program,'games',game.id);
 const prefix='shared-stat:'+JSON.stringify([program,game.id,uid])+':';
 const sending=new Set(),rejected=new Set();
 let queue=new Map(),damaged=new Map(),unreadable=0;
 let data,cached=true,listenerFailed=false,disposed=false;
 try{({queue,damaged,unreadable}=restoreWrites(localStorage,prefix,uid));}
 catch{unreadable=1;}
 const failed=()=>listenerFailed||unreadable>0||rejected.size>0;
 function clear(id){
  queue.delete(id);rejected.delete(id);
  try{localStorage.removeItem(prefix+id);}catch{}
 }
 function notify(){
  if(!disposed)changed({data,cached,failed:failed(),unreadable,canArchive:damaged.size>0,listenerFailed,rejected:new Set(rejected),pending:[...queue.values()],busy:sending.size});
 }
 async function send(item){
  const {id,entry,version,undo}=item;
  if(sending.has(id)||disposed||!data||cached||!navigator.onLine||listenerFailed||rejected.has(id))return;
  const action=disposition(item,data.events,game);
  if(action==='confirmed'){clear(id);return;}
  if(action==='review'){rejected.add(id);return;}
  sending.add(id);
  try{
   if(undo){
    // Do not erase a correction made while the undo was waiting offline.
    await runTransaction(db,async tx=>{
     const board=(await tx.get(ref)).data();
     const action=disposition(item,board.events,game);
     if(action==='confirmed')return;
     if(action!=='send'||board.version>version)throw Error('Review undo');
     tx.update(ref,{version,last:entry.id,revision:increment(1),['events.'+entry.id+'.void']:true});
    });
   }else await updateDoc(ref,{version,last:entry.id,revision:increment(1),['events.'+entry.id]:entry});
   // Keep the optimistic overlay until the server snapshot includes this action.
   // Another pending write can delay that snapshot past the write response.
  }catch{
   if(queue.has(id))rejected.add(id);
  }finally{sending.delete(id);notify();}
 }
 function retry(){
  rejected.clear();
  for(const item of queue.values())send(item);
  notify();
 }
 const off=onSnapshot(ref,{includeMetadataChanges:true},snap=>{
  if(snap.metadata.hasPendingWrites)return;
  data=snap.data();cached=snap.metadata.fromCache;
  if(!cached&&data){
   for(const [id,item] of queue){
    if(disposition(item,data.events,game)==='confirmed')clear(id);
    else send(item);
   }
  }
  notify();
 },()=>{listenerFailed=true;cached=true;notify();});
 window.addEventListener('online',retry);
 window.addEventListener('offline',notify);
 return {
  submit(entry,undo=false){
   const id=entry.id+(undo?'-undo':'');
   const item={id,entry,undo,version:game.crew.version};
   localStorage.setItem(prefix+id,JSON.stringify(item));
   queue.set(id,item);send(item);notify();
  },
  async verify(){
   const [board,match]=await Promise.all([getDocFromServer(ref),getDocFromServer(fixture)]);
   if(disposed||[board,match].some(s=>s.metadata.fromCache||s.metadata.hasPendingWrites))throw Error('No server confirmation');
   return {revision:board.data().revision,plan:match.data().crew.version,final:match.data().us!=null,
    otherTab:!localClear(localStorage,prefix,uid,board.data().events,match.data())};
  },
  retry,
  archive(){
   try{archiveDamaged(localStorage,damaged);}
   finally{unreadable=damaged.size;notify();}
   return !unreadable;
  },
  discard(id){if(!sending.has(id))clear(id);notify();},
  async correct(id,patch,revision){
   const version=game.crew.version;
   await runTransaction(db,async tx=>{
    const g=(await tx.get(fixture)).data(),board=(await tx.get(ref)).data();
    if(disposed||queue.size||sending.size||failed()||cached||!navigator.onLine||
       g.us!=null||g.crew.period!==uid||g.crew.version!==version||board.revision!==revision)
     throw Error('Board changed');
    const entry=corrected(board.events[id],patch,uid);
    if(!entry)throw Error('Invalid correction');
    tx.update(ref,{version,last:id,revision:increment(1),['events.'+id]:entry});
   });
  },
  async period(entry,undo,revision){
   const version=game.crew.version;
   await runTransaction(db,async tx=>{
    const g=(await tx.get(fixture)).data(),board=(await tx.get(ref)).data();
    if(disposed||queue.size||sending.size||failed()||cached||!navigator.onLine||
       !periodAllowed(summarize(board.events),entry,undo,revision,board.revision,version,g))
     throw Error('Review period');
    tx.update(ref,{version,last:entry.id,revision:increment(1),
     ['events.'+entry.id+(undo?'.void':'')]:undo?true:entry});
   });
  },
  async finish(revision){
   if(queue.size||sending.size||failed()||cached||!navigator.onLine)throw Error('Wait for sync.');
   await runTransaction(db,async tx=>{
    const g=(await tx.get(fixture)).data(),board=(await tx.get(ref)).data();
    if(g.us!=null||g.crew.period!==uid||g.crew.version!==game.crew.version||revision!==board.revision)
     throw Error('Game changed');
    if(!localClear(localStorage,prefix,uid,board.events,g))throw Error('Other tab');
    const stats=summarize(board.events);
    const audit=gameCheck(stats,g.crew);
    if(disposed||cached||!navigator.onLine||audit.issues.length||audit.running||queue.size||sending.size||failed())throw Error('Review final before posting.');
    const [us,them]=audit.sides.map(s=>s.score);
    const grades=evaluate(g.crew,stats).map(({met,value})=>({met,value}));
    tx.update(fixture,{us,them,revision,grades,by:uid,at:serverTimestamp()});
    if(g.crew.managers)tx.delete(doc(db,'programs',program,'managerAccess',game.id));
   });
  },
  close(){disposed=true;off();window.removeEventListener('online',retry);window.removeEventListener('offline',notify);}
 };
}
