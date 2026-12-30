import {doc,onSnapshot,runTransaction} from 'firebase/firestore';
import {preferences,clean} from '../offline-app/src/boards.js';
import {editBoard} from '../offline-app/src/board-ui.js';

// Only card ids, display choices and thresholds go into the program document.
const cache=new Map();
const key=(uid,program)=>'coach-board-program:'+JSON.stringify([uid,program]);
function remember(k,row){
 cache.set(k,row);
 try{localStorage.setItem(k,JSON.stringify(row));}catch{}
}
function cached(k){
 if(cache.has(k))return cache.get(k);
 try{return JSON.parse(localStorage.getItem(k));}catch{return null;}
}
export function watchBoard(ref,uid){
 const k=key(uid,ref.id);
 return onSnapshot(doc(ref,'settings','coachBoard'),snap=>{
  if(snap.metadata.hasPendingWrites||(!snap.exists()&&snap.metadata.fromCache))return;
  const row=snap.data();
  try{remember(k,{version:row?.version||0,value:clean(JSON.parse(row?.layout||'{}'))});}catch{}
 },()=>{});
}
export function boardDefaults(db,uid,program,owner){
 const k=key(uid,program);
 return {
  read:()=>cached(k)?.value,
  save:owner?async data=>{
   const path=doc(db,'programs',program,'settings','coachBoard');
   const value=clean(data),version=cached(k)?.version||0;
   await runTransaction(db,async tx=>{
    const snap=await tx.get(path);
    if((snap.data()?.version||0)!==version)throw Error('Refresh program settings.');
    tx.set(path,{version:version+1,layout:JSON.stringify(value)});
   });
   remember(k,{version:version+1,value});
  }:null
 };
}
export function programBoard(db,uid,program,saved){
 editBoard(preferences([uid,program],null,boardDefaults(db,uid,program,true)),{saved});
}
