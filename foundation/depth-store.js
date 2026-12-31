import {watchWeek} from './week-store.js';
import {doc,onSnapshot,runTransaction,serverTimestamp} from 'firebase/firestore';
import {defaults,validate} from './depth-data.js';
import {depthBoard} from './depth-view.js';

export function watchDepth(db,uid,ref,team,school,editable,rosterRef,context){
 const target=doc(ref,'footballDepth',rosterRef.id);
 let root,roster,plan,closed=false,error='';
 const board=context?watchWeek(db,uid,ref,team,school,rosterRef,context):depthBoard({team,school,editable,save});
 async function save(packages,version,rosterVersion){
  const payload=JSON.stringify(packages);
  if(new TextEncoder().encode(payload).length>300000)throw Error('This team has reached the chart size limit.');
  await runTransaction(db,async tx=>{
   const [chart,list]=await Promise.all([tx.get(target),tx.get(rosterRef)]);
   if(closed||!editable||(chart.data()?.version??0)!==version||(list.data()?.version??0)!==rosterVersion)
    throw Error('The roster or chart changed. Review the latest lineup before saving.');
   tx.set(target,{team,version:version+1,rosterVersion,payload,by:uid,at:serverTimestamp()});
  });
 }
 function draw(){
  if(!root||closed)return;
  if(error||roster?.error||!roster||!plan){
   root.textContent=error||roster?.error||'Loading depth chart…';return;
  }
  board.refresh(root,plan,roster);
 }
 function fail(){
  error='Could not load this chart. Check your access and reconnect, then reopen Depth chart.';
  board.close();draw();
 }
 const stop=onSnapshot(target,{includeMetadataChanges:true},snap=>{
  if(closed||snap.metadata.hasPendingWrites)return;
  if(snap.metadata.fromCache){if(plan)fail();return;}
  try{
   const data=snap.data();
   if(data&&data.team!==team)throw Error();
   plan=data?{version:data.version,packages:validate(JSON.parse(data.payload))}:{version:0,packages:defaults()};
   draw();
  }catch{fail();}
 },fail);
 return {
  render(el,list){root=el;roster=list;if(list?.error&&plan&&!navigator.onLine)fail();else draw();},
  close(){closed=true;stop();board.close();}
 };
}
