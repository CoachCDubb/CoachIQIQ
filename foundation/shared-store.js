import {evaluate} from './objectives.js';
import {doc,onSnapshot,increment,updateDoc,runTransaction,serverTimestamp} from 'firebase/firestore';
import {summarize} from './shared-data.js';

// Every action gets a permanent key. Independent writes touch one map field only.
// Keep the original key through network retries, even if the first ACK was lost.
export function connectBoard(db,program,game,uid,changed){
 const ref=doc(db,'programs',program,'statBoards',game.id);
 const fixture=doc(db,'programs',program,'games',game.id);
 const prefix='shared-stat:'+JSON.stringify([program,game.id,uid])+':';
 const queue=new Map(),sending=new Set();
 let data,cached=true,failed=false,disposed=false;
 try{
  for(const key of Object.keys(localStorage).filter(k=>k.startsWith(prefix))){
   const item=JSON.parse(localStorage.getItem(key));
   if(item?.entry?.by===uid&&key===prefix+item.id)queue.set(item.id,item);
  }
 }catch{failed=true;}
 function clear(id){
  queue.delete(id);
  try{localStorage.removeItem(prefix+id);}catch{}
 }
 function notify(){
  if(!disposed)changed({data,cached,failed,pending:[...queue.values()],busy:sending.size});
 }
 async function send(item){
  const {id,entry,version,undo}=item;
  if(sending.has(id)||disposed||!data||cached||!navigator.onLine||game.us!=null)return;
  if(version!==game.crew.version){failed=true;notify();return;}
  sending.add(id);
  try{
   await updateDoc(ref,{version,last:entry.id,revision:increment(1),
    ['events.'+entry.id+(undo?'.void':'')]:undo?true:entry});
   // Keep the optimistic overlay until the server snapshot includes this action.
   // Another pending write can delay that snapshot past the write response.
  }catch{
   failed=true;
  }finally{sending.delete(id);notify();}
 }
 function retry(){
  failed=false;
  for(const item of queue.values())send(item);
  notify();
 }
 const off=onSnapshot(ref,{includeMetadataChanges:true},snap=>{
  if(snap.metadata.hasPendingWrites)return;
  data=snap.data();cached=snap.metadata.fromCache;
  if(!cached&&data){
   for(const [id,item] of queue){
    const saved=data.events[item.entry.id];
    if(saved&&(!item.undo||saved.void))clear(id);
    else if(!failed)send(item);
   }
  }
  if(!queue.size)failed=false;
  notify();
 },()=>{failed=true;cached=true;notify();});
 window.addEventListener('online',retry);
 window.addEventListener('offline',notify);
 return {
  submit(entry,undo=false){
   const id=entry.id+(undo?'-undo':'');
   const item={id,entry,undo,version:game.crew.version};
   localStorage.setItem(prefix+id,JSON.stringify(item));
   queue.set(id,item);send(item);notify();
  },
  retry,
  discard(id){if(!sending.has(id))clear(id);if(!queue.size)failed=false;notify();},
  async finish(revision){
   if(queue.size||cached||!navigator.onLine)throw Error('Wait for sync.');
   await runTransaction(db,async tx=>{
    const g=(await tx.get(fixture)).data(),board=(await tx.get(ref)).data();
    if(g.us!=null||g.crew.version!==game.crew.version||revision!==board.revision)
     throw Error('Game changed');
    const stats=summarize(board.events);
    const [us,them]=stats.teams.map(t=>t.total.pts);
    const grades=evaluate(g.crew,stats).map(({met,value})=>({met,value}));
    tx.update(fixture,{us,them,revision,grades,by:uid,at:serverTimestamp()});
    if(g.crew.managers)tx.delete(doc(db,'programs',program,'managerAccess',game.id));
   });
  },
  close(){disposed=true;off();window.removeEventListener('online',retry);window.removeEventListener('offline',notify);}
 };
}
