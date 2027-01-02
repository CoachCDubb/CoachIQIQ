import {doc,getDocFromServer} from 'firebase/firestore';
import {trackedFinal} from './grid-analysis.js';
import {analysisView} from './grid-analysis-view.js';

// Fetch only confirmed finals on demand, with bounded concurrency. Never
// substitute zeros for a missing manual game or an incomplete server read.
export function finalsView(ref,team,finals,access,viewRoster){
 const host=document.createElement('div');
 const dashboard=analysisView({title:team+' · Play effectiveness',access,host});
 let generation=0;
 async function load(){
  const current=++generation;
  const read=(path,id)=>getDocFromServer(doc(ref,path,id)).then(s=>s.data());
  let manual=0,failed=0,missing=0;
  host.textContent='Checking '+finals.length+' finals…';
  const roster=viewRoster&&finals.length?read('footballRosters','team-'+encodeURIComponent(team)).catch(()=>null):null;
  const rows=[];
  for(let i=0;i<finals.length;i+=4){
   if(current!==generation)return;
   const batch=await Promise.all(finals.slice(i,i+4).map(async game=>{
    try{
     const board=await read('footballLive',game.id);
     if(!board){manual++;return [];}
     let entries;
     if(access&&board.plays.some(e=>e.call)){
      try{entries=(await read('footballCalls',game.id))?.entries;}
      catch{missing++;}
     }
     return trackedFinal(game,board,entries);
    }catch{failed++;return [];}
   }));
   for(const data of batch)rows.push(...data);
  }
  const directory=await roster;
  if(generation!==current)return;
  const players=directory?.team===team&&Array.isArray(directory.players)?directory.players.filter(p=>typeof p?.name==='string'&&typeof p.id==='string'):[];
  const notes=[!finals.length?'Finish a tracked football game to see your team report.':null,
   manual?manual+' score-only finals excluded.':null,
   failed?failed+' finals unavailable or inconsistent. Check the scores and refresh.':null,
   missing?'Some play links could not be loaded. Refresh to retry.':null];
  dashboard.update(rows,players,notes.filter(Boolean).join(' '));
 }
 host.addEventListener('reloadstats',load);
 load();
 return {render(root){root.replaceChildren(host);},close(){generation++;host.removeEventListener('reloadstats',load);host.remove();}};
}
