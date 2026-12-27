import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {initializeTestEnvironment,assertFails,assertSucceeds} from '@firebase/rules-unit-testing';
import {doc,setDoc,getDoc,updateDoc,deleteDoc,getDocs,collection,query,where} from 'firebase/firestore';

test('verified staff, program isolation, restricted membership and revocation',async t=>{
 const env=await initializeTestEnvironment({projectId:'demo-coachiq',firestore:{rules:readFileSync('firestore.rules','utf8')}});
 t.after(()=>env.cleanup());
 const user=(id,verified=true)=>env.authenticatedContext(id,{email_verified:verified}).firestore();
 const program=db=>doc(db,'programs','one');
 const head=user('head'),assistant=user('assistant'),other=user('other');
 const p=program(head),data={name:'Varsity',owner:'head',members:['head']};
 await assertFails(setDoc(program(user('head',false)),data));
 await assertFails(setDoc(program(other),data));
 await assertFails(setDoc(p,{...data,members:['head','other']}));
 await assertSucceeds(setDoc(p,data));
 await assertFails(getDoc(program(env.unauthenticatedContext().firestore())));
 await assertFails(getDoc(program(other)));
 await assertFails(getDocs(collection(other,'programs')));
 await assertFails(updateDoc(p,{owner:'other',members:['other']}));
 await assertSucceeds(updateDoc(p,{members:['head','assistant']}));
 await assertSucceeds(getDoc(program(assistant)));
 await assertSucceeds(getDocs(query(collection(assistant,'programs'),where('members','array-contains','assistant'))));
 await assertFails(updateDoc(program(assistant),{members:['head','assistant','other']}));
 await assertFails(deleteDoc(program(assistant)));
 await assertSucceeds(updateDoc(p,{members:['head']}));
 await assertFails(getDoc(program(assistant)));
});
