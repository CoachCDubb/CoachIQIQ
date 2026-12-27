import {collection,doc,onSnapshot,runTransaction,serverTimestamp} from 'firebase/firestore';
import {validate} from './practice-data.js';

const group=kind=>['goal','evaluation'].includes(kind)?'development':'practices';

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
