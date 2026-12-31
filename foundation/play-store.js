import {collection,doc,onSnapshot,query,where,runTransaction,serverTimestamp} from 'firebase/firestore';
import {readBookItem,formationKey} from './play-design.js';
import {library} from './playbook.js';

export function watchBook(db,uid,ref,team,editable,head){
 const plays=collection(ref,'footballPlays');
 async function save(row,play){
  const key=play?.template?'formation-'+encodeURIComponent(JSON.stringify([team,formationKey(play.name)])):null;
  const target=row?doc(plays,row.id):key?doc(plays,key):doc(plays);
  const payload=play&&JSON.stringify(play);
  if(payload)readBookItem(payload);
  await runTransaction(db,async tx=>{
   const old=(await tx.get(target)).data();
   if(key&&!row&&old)throw Error('duplicate');
   if(row?(!old||old.team!==team||old.version!==row.version||
     (row.play.template&&old.payload!==JSON.stringify(row.play))):old)
    throw Error('changed');
   if(!play)tx.delete(target);
   else tx.set(target,{team,payload,version:(row?.version||0)+1,by:uid,at:serverTimestamp()});
  });
 }
 const book=library(team,editable,head,save);
 const stopRoster=onSnapshot(doc(ref,'footballRosters','team-'+encodeURIComponent(team)),{includeMetadataChanges:true},snap=>{
  const row=snap.data();
  if(snap.metadata.hasPendingWrites)return;
  book.roster(!snap.metadata.fromCache&&row?.team===team&&Array.isArray(row.players)?row.players:[]);
 },()=>book.roster([]));
 const stop=onSnapshot(query(plays,where('team','==',team)),{includeMetadataChanges:true},snap=>{
  if(snap.metadata.hasPendingWrites)return;
  if(snap.metadata.fromCache)return book.update([], 'Connect to load your team’s plays.');
  let errors=0;
  const rows=[];
  for(const item of snap.docs){
   try{
    const {payload,version}=item.data();
    rows.push({id:item.id,version,play:readBookItem(payload)});
   }catch{errors++;}
  }
  book.update(rows,errors?'Some plays couldn’t be read. Keep the originals and check with the head coach.':'',true);
 },()=>book.update([],'Playbook unavailable. Check staff access and your connection.'));
 return {render:book.render,close(){stopRoster();stop();book.close();}};
}
