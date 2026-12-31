export const desk=typeof COACHIQ_DESK!=='undefined'&&COACHIQ_DESK?window.frameElement.coachDesk:null;
export const practice=new URLSearchParams(globalThis.location?.search).get('practice')==='1';
const NAME=desk?'coachiq-desk-'+desk.scope:practice?'coachiq-training-v1':'coachiq-gameday-v1';
const slot=(id,revision)=>'SAVE-'+revision%3+'-'+id;
function clearHistory(store,id){
 store.delete('PREVIOUS-'+id);
 for(let i=0;i<3;i++)store.delete(slot(id,i));
}
let connection;
export function openDB(){if(connection)return connection;connection=new Promise((resolve,reject)=>{const req=indexedDB.open(NAME,1);req.onupgradeneeded=()=>req.result.createObjectStore('games',{keyPath:'id'});req.onsuccess=()=>{const db=req.result;db.onclose=()=>{connection=null;};db.onversionchange=()=>{db.close();connection=null;};resolve(db);};req.onerror=()=>{connection=null;reject(req.error);};req.onblocked=()=>{connection=null;reject(Error('Close the other CoachSense GameDay tab and reload.'));};});return connection;}
export async function listGames(){const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction('games','readonly'),req=tx.objectStore('games').getAll(IDBKeyRange.bound('OFFGAME-','OFFGAME-\uffff'));req.onsuccess=()=>resolve(req.result.filter(g=>g.format==='coachiq-offline-game').sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)));req.onerror=()=>reject(req.error);});}
export async function getGame(id){const db=await openDB();return new Promise((resolve,reject)=>{const req=db.transaction('games','readonly').objectStore('games').get(id);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
export function sameMatch(a,b){
 const normalize=s=>String(s||'').trim().replace(/\s+/g,' ').toLowerCase();
 return a.format==='coachiq-offline-game'&&a.gameDate===b.gameDate&&
  normalize(a.team)===normalize(b.team)&&normalize(a.opponent)===normalize(b.opponent);
}
export async function putGame(game,expectedRevision,board=false,knownMatches=null,queue=false){const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction('games','readwrite'),store=tx.objectStore('games'),req=store.get(game.id),value={...game,revision:expectedRevision+1,updatedAt:new Date().toISOString()};let reason;req.onsuccess=()=>{const current=req.result;if((current?current.revision:0)!==expectedRevision){reason=Error('This game changed in another tab. Reload before recording more plays.');tx.abort();return;}try{
 // Save the previous revision in the same transaction. A lock is final.
 if(current?.format==='coachiq-offline-game'){
  if(value.transferLocked){
   clearHistory(store,game.id);
   if(queue&&desk&&!current.transferLocked&&value.status==='completed'&&!value.practice)
    store.put({id:'DELIVERY-'+game.id,lock:value.exportedAt,state:'queued',revision:1});
  }
  else{
   if(current.transferLocked)throw Error('Locked results cannot be reopened for editing.');
   // Keep the real previous revision for recovery when an arrow
   // change carries a pending rebound across an extra save.
   store.put({id:slot(game.id,current.revision),previous:current,board:!!board,
    reboundBefore:board&&typeof board==='object'?board:undefined});
   store.delete('PREVIOUS-'+game.id);
  }
 }
 // Serialize matchup checks with creation, including starts from a second tab.
 if(knownMatches && expectedRevision===0){
  const scan=store.getAll(IDBKeyRange.bound('OFFGAME-','OFFGAME-\uffff'));
  scan.onsuccess=()=>{
   const matches=scan.result.filter(row=>sameMatch(row,game));
   if(matches.some(row=>!knownMatches.includes(row.id))){
    reason=Object.assign(Error('Game already saved'),{matches});
    tx.abort();return;
   }
   store.add(value);
  };
 }else store.put(value);
}catch(error){reason=error;tx.abort();}};tx.oncomplete=()=>resolve(value);tx.onabort=()=>reject(reason||tx.error||Error('The iPad could not save this change. Your previous saved game is intact.'));tx.onerror=()=>{};});}

export async function getTeamLink(){return (await getGame('TEAM-LINK'))||null;}
export async function putTeamLink(link){const previous=await getTeamLink();return putGame({...link,id:'TEAM-LINK'},previous?.revision||0);}

export async function deleteGame(id,expectedRevision){
  if(!/^OFFGAME-[a-f0-9-]{36}$/i.test(String(id))||!Number.isInteger(expectedRevision)||expectedRevision<1)throw Error('Choose a saved GameDay game to delete.');
  const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction('games','readwrite'),store=tx.objectStore('games'),req=store.get(id);let reason,deleted=false;
    req.onsuccess=()=>{const current=req.result;if(!current)return;if(current.format!=='coachiq-offline-game'){reason=Error('Only saved games can be deleted here.');tx.abort();return;}if(current.revision!==expectedRevision){reason=Error('This game changed in another tab. Reload the game list before deleting it.');tx.abort();return;}store.delete(id);
    clearHistory(store,id);
    for(const prefix of ['HUDDLE-','PRACTICE-','DELIVERY-'])store.delete(prefix+id);
    deleted=true;};
    tx.oncomplete=()=>resolve(deleted);tx.onabort=()=>reject(reason||tx.error||Error('The game could not be deleted.'));tx.onerror=()=>{};
  });
}

async function snapshot(game,offset){
 if(!game||game.transferLocked||game.revision<=offset)return null;
 const revision=game.revision-offset;
 const row=await getGame(slot(game.id,revision))||(offset===1?await getGame('PREVIOUS-'+game.id):null);
 const p=row?.previous;
 return p?.id===game.id&&p.revision===revision&&!p.transferLocked?row:null;
}
export async function previousGame(game){return (await snapshot(game,1))?.previous||null;}
export async function recoveryHistory(game){
 const rows=await Promise.all([1,2,3].map(n=>snapshot(game,n)));
 return rows.filter(Boolean).map(row=>row.previous);
}
export async function pendingRebound(game){
 if(game?.status!=='live'||game.pendingCredit||game.pendingShotCredit)return null;
 const shot=game.possessions.at(-1)?.playEvents?.at(-1);
 if(!/^miss[23]$/.test(shot?.type)||shot.rebound)return null;
 const row=await snapshot(game,1);
 if(row?.reboundBefore)return row.reboundBefore;
 return row?.board&&row.previous.possessions.length+1===game.possessions.length?row.previous:null;
}

// Call after validating the entire file. All existence checks and additions
// share a transaction, including when another tab is importing concurrently.
export async function restoreGames(games){
 if(!games.length||new Set(games.map(g=>g.id)).size!==games.length||
    games.some(g=>g.format!=='coachiq-offline-game'||!/^OFFGAME-[a-f0-9-]{36}$/i.test(g.id)))throw Error('Invalid or duplicate game in backup.');
 const db=await openDB();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('games','readwrite'),store=tx.objectStore('games'),added=[];
  let failure;
  tx.oncomplete=()=>resolve(added);
  tx.onabort=()=>reject(failure||tx.error||Error('Restore cancelled. No games were added.'));
  for(const game of games){
   const req=store.getKey(game.id);
   req.onsuccess=()=>{
    if(req.result!==undefined)return;
    try{
     const saved={...game,revision:1,updatedAt:new Date().toISOString()};
     store.add(saved);
     added.push(saved);
    }catch(e){failure=e;tx.abort();}
   };
  }
 });
}

export async function verifyStorage(){
 const db=await openDB();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('games','readwrite'),store=tx.objectStore('games');
  const id='CHECK-'+crypto.randomUUID();
  store.add({id});
  const read=store.get(id);
  read.onsuccess=()=>{if(read.result?.id!==id)tx.abort();else store.delete(id);};
  tx.oncomplete=()=>resolve(true);
  tx.onabort=()=>reject(tx.error||Error('Local storage write check failed.'));
 });
}
