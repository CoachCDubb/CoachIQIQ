import {collection,doc,onSnapshot,runTransaction,serverTimestamp} from 'firebase/firestore';
import {validate} from './practice-data.js';

const group=kind=>['goal','evaluation','workout'].includes(kind)?'development':'practices';

export function subscribe(db,program,collectionName,update,fail){
 return onSnapshot(collection(db,'programs',program,collectionName),{includeMetadataChanges:true},snap=>{
  if(snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
  const rows=[];
  let invalid=0;
  for(const item of snap.docs){
   try{
    const {kind,version,by,data}=item.data();
    if(group(kind)!==collectionName)throw Error();
    validate(kind,data);
    rows.push({id:item.id,version,by,kind,data});
   }catch{invalid++;}
  }
  update(rows,invalid);
 },fail);
}

export async function persist(db,program,uid,kind,data,old){
 validate(kind,data);
 const list=collection(db,'programs',program,group(kind));
 const path=old?doc(list,old.id):doc(list);
 const version=(old?.version||0)+1;
 await runTransaction(db,async tx=>{
  const prior=(await tx.get(path)).data();
  if(old?prior?.version!==old.version||prior?.kind!==kind:!!prior)
   throw Error('Another coach changed this record. Copy any notes, then return to the latest version.');
  tx.set(path,{kind,version,by:uid,at:serverTimestamp(),data});
 });
 return {kind,version,by:uid,id:path.id,data};
}

// Use one transaction for the entire week. The same team, season and day
// map to one planner slot so two coaches cannot publish the same week twice.
export async function publishWeek(db,program,uid,plans){
 if(!plans.length||plans.length>7)throw Error('Choose at least one practice day.');
 const list=collection(db,'programs',program,'practices');
 const paths=plans.map(plan=>{
  validate('plan',plan);
  return doc(list,'week-'+encodeURIComponent(JSON.stringify([plan.team,plan.season,plan.day])));
 });
 await runTransaction(db,async tx=>{
  const previous=await Promise.all(paths.map(ref=>tx.get(ref)));
  for(const [i,snap] of previous.entries()){
   const old=snap.data();
   if(old&&old.data.state!=='Cancelled'&&old.data.day===plans[i].day)
    throw Error('A coach already scheduled this date. Reopen Plan week.');
   const path=old?doc(list):paths[i];
   tx.set(path,{kind:'plan',version:1,by:uid,at:serverTimestamp(),data:plans[i]});
  }
 });
}
