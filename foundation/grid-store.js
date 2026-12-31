import {doc,getDocFromServer,onSnapshot,runTransaction,serverTimestamp} from 'firebase/firestore';
import {gridView} from './grid-view.js';
import {replay} from './gridiron.js';

export function openFootball({db,uid,ref,game,p}){
 const target=doc(ref,'footballLive',game.id),match=doc(ref,'games',game.id);
 let closed=false,stop,latest,cached=true;
 const view=gridView({uid,game,p,program:ref.id,save,onClose:close});
 const info=p.staff?.[uid];
 if(uid===p.owner||info?.viewRoster||info?.editRoster){
  const path=doc(ref,'footballRosters','team-'+encodeURIComponent(game.team));
  getDocFromServer(path).then(s=>{
   if(!closed)view.setRoster((s.data()?.players||[]).filter(x=>/^\d{1,3}$/.test(x.number)&&/^[a-f0-9-]{36}$/i.test(x.id)));
  }).catch(()=>{}); // Number entry stays available without directory access.
 }
 function close(){
  if(closed)return;
  closed=true;stop?.();window.removeEventListener('offline',draw);view.close();
 }
 function draw(){if(!closed&&latest)view.refresh(latest,cached||!navigator.onLine);}
 window.addEventListener('offline',draw);
 stop=onSnapshot(target,{includeMetadataChanges:true},s=>{
  if(closed||s.metadata.hasPendingWrites)return;
  cached=s.metadata.fromCache;
  if(cached&&!latest){if(!navigator.onLine)view.fail('Connect to the internet to load GameDay.');return;}
  try{
   const d=s.data();
   latest=d?{...d,log:d.plays}:{version:0,log:[],crew:[p.owner,p.owner,p.owner]};
   if(d){
    const state=replay(latest.log);
    if(state.turn!==d.turn||state.scores[0]!==d.us||state.scores[1]!==d.them)throw Error();
   }
   draw();
  }catch{latest=null;view.fail('Play log needs review. Close GameDay and contact the head coach.');}
 },()=>{latest=null;view.fail('Game unavailable. Close and check your program access.');});
 async function save({log,crew,version,final}){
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
   tx.set(target,record);
   if(final)tx.update(match,{us,them,...stamp});
   return {...record,log};
  });
  if(!closed&&latest&&latest.version<next.version){latest=next;draw();}
 }
 return close;
}
