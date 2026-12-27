import {doc,collection,getDocFromServer,getDocsFromServer,runTransaction,serverTimestamp} from 'firebase/firestore';
import {validateDirectory} from './roster-data.js';

const path=(db,program,kind,id)=>doc(db,'programs',program,kind,id);
const stale=()=>Error('Data changed on another device. Reopen Players and review again.');

export function planSeason(directory,teams,current,label,moves){
 const season=label.trim();
 if(!season||season.length>30||season===current)throw Error('Enter a different season label, up to 30 characters.');
 const players=directory.players.map(p=>{
  const move=moves.get(p.id);
  if(!move)return p;
  // When promoted to an existing secondary team, remove its duplicate slot.
  return {...p,team:move.team,jersey:move.jersey,status:move.status,
   extra:move.status==='Graduated'?[]:(p.extra||[]).filter(a=>a.team!==move.team)};
 });
 const next=validateDirectory({version:directory.version+1,players},teams);
 return {season,next};
}

export async function rollSeason(db,program,current,directory,plan){
 const root=doc(db,'programs',program);
 const roster=path(db,program,'directory','players');
 const archive=path(db,program,'rosterArchives',String(plan.next.version));
 await runTransaction(db,async tx=>{
  const now=(await tx.get(root)).data();
  const data=(await tx.get(roster)).data();
  if(!now||(now.season||'')!==(current||'')||!data||data.version!==directory.version)throw stale();
  validateDirectory(plan.next,now.teams);
  tx.set(archive,{season:current||'',next:plan.season,players:data.players,at:serverTimestamp()});
  tx.set(roster,plan.next);
  tx.update(root,{season:plan.season});
 });
}
export async function archives(db,program){
 const snaps=await getDocsFromServer(collection(db,'programs',program,'rosterArchives'));
 return snaps.docs.map(s=>s.data()).sort((a,b)=>b.at.toMillis()-a.at.toMillis());
}

// An override belongs to one final revision. A missing entry restores the
// original ID. An explicit null detaches an incorrect original association.
export function applyLinks(g,program,changes={}){
 if(g.rosterProgram&&g.rosterProgram!==program)throw Error('Different program.');
 const used=new Set(),numbers=new Set();
 const ourRoster=g.ourRoster.map(row=>{
  const key=String(row.jersey);
  if(numbers.has(key))throw Error('Ambiguous game jersey #'+key+'.');
  numbers.add(key);
  const id=Object.hasOwn(changes,key)?changes[key]:g.rosterProgram===program?row.playerId:null;
  if(id&&used.has(id))throw Error('One player cannot receive two jerseys in this game.');
  if(id)used.add(id);
  return {...row,playerId:id||null};
 });
 if(Object.keys(changes).some(k=>!numbers.has(k)))throw Error('Game roster changed.');
 return {...g,ourRoster,rosterProgram:program};
}

export async function readFinal(db,program,match){
 const saved=(await getDocFromServer(path(db,program,'recovery',match.id))).data();
 if(!saved)return;
 const links=(await getDocFromServer(path(db,program,'playerLinks',match.id))).data();
 if(links&&(links.source!==saved.source||links.revision!==saved.revision))throw Error('Stale player links.');
 return {...saved,links,scope:program};
}

export async function saveLinks(db,program,game,changes,directory){
 applyLinks(game,program,changes);
 const ref=path(db,program,'playerLinks',game.matchId);
 await runTransaction(db,async tx=>{
  const prior=(await tx.get(ref)).data();
  const saved=(await tx.get(path(db,program,'recovery',game.matchId))).data();
  const current=(await tx.get(path(db,program,'directory','players'))).data();
  if((prior?.version??0)!==game.linkVersion||saved?.source!==game.id||
    saved.revision!==game.revision||current?.version!==directory.version)throw stale();
  for(const id of Object.values(changes))if(id!==null&&!current.players.some(p=>p.id===id))throw stale();
  tx.set(ref,{source:game.id,revision:game.revision,version:game.linkVersion+1,changes,at:serverTimestamp()});
 });
}
