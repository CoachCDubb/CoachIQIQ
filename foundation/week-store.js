import {doc,onSnapshot,runTransaction,serverTimestamp} from 'firebase/firestore';
import {emptyWeek,validateWeek} from './week-data.js';
import {weekView} from './week-view.js';
import {today} from './practice-data.js';
import {byTip} from './tip.js';

export function watchWeek(db,uid,ref,team,school,rosterRef,context){
 const games=context.games.filter(g=>g.team===team).sort(byTip);
 const first=games.find(g=>g.us==null&&g.day>=today())||games.filter(g=>g.us==null).at(-1)||games.at(-1);
 const chartRef=doc(ref,'footballDepth',rosterRef.id);
 let root,roster,chart,record,selected,stop,closed=false;
 const view=weekView({team,school,games,editable:context.edit,save,openGame});
 function draw(){
  if(!root||closed)return;
  if(!games.length){
   root.innerHTML='<p>Choose a scheduled game to plan this week. Add one under Schedule first.</p><button data-act="fb-tab" data-id="Schedule">Open schedule</button>';return;
  }
  if(!record){root.textContent='Loading game plan…';return;}
  view.refresh(root,chart,roster,record,selected);
 }
 function openGame(id){
  stop?.();record=null;selected=games.find(g=>g.id===id);draw();
  stop=onSnapshot(doc(ref,'footballWeeks',id),{includeMetadataChanges:true},s=>{
   if(closed||selected.id!==id||s.metadata.hasPendingWrites)return;
   if(s.metadata.fromCache){if(record)fail();return;}
   try{
    const data=s.data();
    if(data&&data.team!==team)throw Error();
    record=data?{version:data.version,week:validateWeek(JSON.parse(data.payload))}:{version:0,week:emptyWeek()};
    draw();
   }catch{fail();}
  },fail);
 }
 function fail(){
  if(closed)return;
  close();if(root)root.textContent='Plan unavailable. Check your connection and access, then reopen Coordinator.';
 }
 function close(){closed=true;view.close();stop?.();}
 async function save(week,version,rv,cv,g){
  const target=doc(ref,'footballWeeks',g.id),payload=JSON.stringify(week);
  if(new TextEncoder().encode(payload).length>220000)throw Error('Shorten the call sheet or remove unused entries.');
  await runTransaction(db,async tx=>{
   const [previous,roster,depth,match]=await Promise.all([target,rosterRef,chartRef,doc(ref,'games',g.id)].map(r=>tx.get(r)));
   const current=match.data();
   if(closed||selected.id!==g.id||current?.team!==team||current.us!=null||current.opponent!==g.opponent||current.day!==g.day||
     (previous.data()?.version??0)!==version||(roster.data()?.version??0)!==rv||(depth.data()?.version??0)!==cv)
    throw Error('The game, plan or lineup changed. Reopen Coordinator and review the latest version.');
   tx.set(target,{team,version:version+1,payload,at:serverTimestamp(),by:uid});
  });
 }
 if(first)openGame(first.id);
 return {refresh(el,c,r){root=el;chart=c;roster=r;draw();},close};
}
