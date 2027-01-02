import {faceReader} from './faces.js';
import {allowed} from './pilot-data.js';
import {decode} from './play-design.js';
import {snapshot} from './grid-analysis.js';
import {collection,query,where,doc,getDocFromServer,onSnapshot,runTransaction,serverTimestamp} from 'firebase/firestore';
import {gridView} from './grid-view.js';
import {replay} from './gridiron.js';

export function openFootball({db,uid,ref,game,p,onHome}){
 const target=doc(ref,'footballLive',game.id),match=doc(ref,'games',game.id);
 let closed=false,stop,latest,cached=true;
 const privateCalls=doc(ref,'footballCalls',game.id);
 const access=allowed(p,uid,'viewPlan')&&allowed(p,uid,'viewRoster');
 const watches=[];
 const view=gridView({readFace:allowed(p,uid,'viewRoster')?faceReader(doc(ref,'footballRosters','team-'+encodeURIComponent(game.team)),'faces'):null,library:access?[]:null,uid,game,p,program:ref.id,save,onHome:()=>{close();onHome?.();},onClose:close});
 if(access){
  watches.push(onSnapshot(query(collection(ref,'footballPlays'),where('team','==',game.team)),{includeMetadataChanges:true},s=>{
   if(closed||s.metadata.hasPendingWrites||s.metadata.fromCache)return;
   const options=[];
   for(const item of s.docs){
    if(item.id.startsWith('formation-'))continue;
    try{const {payload,version}=item.data();options.push(snapshot(item.id,version,decode(payload)));}
    catch{/* Unreadable diagrams stay out of the picker. */}
   }
   view.setLibrary(options);
  },()=>view.setLibrary(null)));
  watches.push(onSnapshot(privateCalls,{includeMetadataChanges:true},s=>{
   if(!closed&&!s.metadata.hasPendingWrites&&!s.metadata.fromCache)view.setCalls(s.data()?.entries||{});
  },()=>view.setLibrary(null)));
 }
 const info=p.staff?.[uid];
 if(uid===p.owner||info?.viewRoster||info?.editRoster){
  const path=doc(ref,'footballRosters','team-'+encodeURIComponent(game.team));
  getDocFromServer(path).then(s=>{
   if(!closed)view.setRoster((s.data()?.players||[]).filter(x=>/^\d{1,3}$/.test(x.number)&&/^[a-f0-9-]{36}$/i.test(x.id)));
  }).catch(()=>{}); // Number entry stays available without directory access.
 }
 function close(){
  if(closed)return;
  closed=true;stop?.();watches.forEach(fn=>fn());window.removeEventListener('offline',pause);window.removeEventListener('online',listen);view.close();
 }
 function draw(){if(!closed&&latest)view.refresh(latest,cached||!navigator.onLine);}
 function pause(){
  cached=true;
  if(latest)draw();
  else view.fail('Connect to the internet to load football.');
 }
 window.addEventListener('offline',pause);
 window.addEventListener('online',listen);
 listen();
 function listen(){
  if(closed)return;
  stop?.();
  stop=onSnapshot(target,{includeMetadataChanges:true},receive,()=>{
   latest=null;view.fail('Game unavailable. Close and check your program access.');
  });
 }
 function receive(s){
  if(closed||s.metadata.hasPendingWrites)return;
  // Keep the last confirmed board even when the local cache is empty or stale.
  if(s.metadata.fromCache){
   if(latest||!navigator.onLine)pause();
   return;
  }
  cached=false;
  try{
   const d=s.data();
   latest=d?{...d,log:d.plays}:{version:0,log:[],crew:[p.owner,p.owner,p.owner]};
   if(d){
    const state=replay(latest.log);
    if(state.turn!==d.turn||state.scores[0]!==d.us||state.scores[1]!==d.them)throw Error();
   }
   draw();
  }catch{latest=null;view.fail('Play log needs review. Close football and contact the head coach.');}
 }
 async function save({log,crew,version,final,link,value}){
  const state=replay(log),plays=log;
  if(plays.length>1200)throw Error('Play log full. Review and finish the game.');
  const [us,them]=state.scores;
  const next=await runTransaction(db,async tx=>{
   const [board,g]=await Promise.all([tx.get(target),tx.get(match)]);
   const data=g.data();
   if(closed||!data||data.us!=null||data.team!==game.team||data.day!==game.day||data.opponent!==game.opponent||
     (board.data()?.version??0)!==version)throw Error('Game changed. Check the last play before trying again.');
   const stamp={by:uid,at:serverTimestamp()};
   const record={version:version+1,crew,plays,us,them,turn:state.turn,final,...stamp};
   if(value&&link)tx.set(privateCalls,{entries:{[link]:value},key:link,...stamp},{merge:true});
   tx.set(target,record);
   if(final)tx.update(match,{us,them,...stamp});
   return {...record,log};
  });
  if(!closed&&latest&&latest.version<next.version){latest=next;draw();}
 }
 return close;
}
