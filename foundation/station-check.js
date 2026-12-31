import {probeQueue,stationReport,comparisonTags} from './court-status.js';

// Only a live server read may verify a station. A listener can still be
// displaying a cached snapshot when Safari returns to the foreground.
export function stationStatus(source,online,plan,proof,local=true){
 if(source?.failed)return 'Review sync warnings';
 if(!online)return 'Offline';
 if(source?.pending.length||source?.busy)return 'Waiting for uploads';
 if(!source?.data||source.cached)return 'Waiting for live board';
 if(!local)return 'Check local saving';
 if(!proof)return 'Run a server check';
 if(proof.final)return 'Game already posted';
 if(proof.otherTab)return 'Check other tabs';
 if(proof.plan!==plan)return 'Assignments changed';
 if(proof.revision!==source.data.revision)return 'Board changed';
 return 'Server confirmed';
}

export function openStationCheck(panel,add,tap,program,game,read,verify,duties,confirmed){
 const sheet=add(panel,'dialog',null,'station-check');
 sheet.setAttribute('aria-label','Compare iPads');
 const head=add(sheet,'div',null,'station-head');
 add(head,'strong','Compare iPads');
 tap(head,'Done',()=>sheet.close());
 const card=add(sheet,'div',null,'station-card');
 add(card,'small','GAME  /  '+game.id.slice(-6));
 add(card,'h3',game.team+' vs '+game.opponent);
 const score=add(card,'strong');
 const stamp=add(card,'div',null,'station-stamp');
 const status=add(sheet,'strong',null,'station-result');
 status.setAttribute('role','status');
 const message=add(sheet,'p');
 const check=tap(sheet,'Check again',run,'primary');
 const release=document.querySelector('header small')?.textContent.match(/(?:LIVE|PILOT) [0-9]+[A-Z]*/)?.[0]||'Version unknown';
 const device=add(sheet,'div',null,'station-local');
 add(device,'strong',release);
 const storage=add(device,'span');
 const stats=add(sheet,'details');
 add(stats,'summary','This iPad · '+duties.length+' assignments');
 add(stats,'p',duties.join(' · ')||'View only');
 let local=false;
 const saveNote=add(stats,'p');
 saveNote.setAttribute('role','alert');
 tap(stats,'Save device check',async()=>{
  refresh();
  const current=proof;
  const {state}=read();
  let tags;
  try{tags=await comparisonTags(localStorage,program,game.id,state);}
  catch{saveNote.textContent='Could not prepare comparison. Check storage and wait for the live board.';return;}
  if(!sheet.open)return;
  refresh();
  if(current!==proof){saveNote.textContent='Board changed. Check again before saving.';return;}
  saveNote.textContent='';
  const {source}=read();
  const report=stationReport({release,plan,revision:source?.data?.revision,pending:source?.pending.length||0,
   status:status.textContent,local,online:navigator.onLine,tags,checkedAt:proof?.checkedAt});
  const a=add(stats,'a');
  const url=URL.createObjectURL(new Blob([report],{type:'text/plain'}));
  a.href=url;a.download='CoachSense-station-'+tags.browser.slice(0,6)+'.txt';a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
 });
 add(stats,'p','Includes sync, storage and game-specific comparison codes. Excludes names, game IDs, scores and play details.');
 add(sheet,'p','Pause entry. Check each iPad and compare game, score, plan and revision. A server check covers only this iPad. Other tablets may still have unsent plays.');
 const details=add(sheet,'details');
 add(details,'summary','Two-iPad rehearsal');
 for(const line of [
  'Use a separate test program and a fresh 0–0 game. Assign the manager defensive rebounds and personal fouls. Pick your team on both screens.',
  'Lead · Make 2 PT. Manager · Personal fouls. Both should show 2–0 and one foul.',
  'Manager · Disconnect Wi-Fi and cellular. Record one defensive rebound. Check Review pending plays. Keep Safari open.',
  'Lead · Record a made free throw while the manager is offline. Reconnect the manager and wait for both screens to show 3–0.',
  'Check both iPads again. Verify one rebound in Box score. Undo it once in Play log and verify it disappears from both totals.',
  'Confirm every iPad before the lead posts the test final. Manager access ends on posting.'
 ])add(details,'p',line);
 let proof,error='',running=false,expiry,deadline,epoch=0;
 const plan=game.crew.version;
 function render(){
  const {source,state}=read();
  const pending=source?.pending.length||0;
  const result=stationStatus(source,navigator.onLine,plan,proof,local);
  score.textContent=state?'P'+state.period+'  ·  '+state.teams.map(t=>t.total.pts).join(' – '):'Loading board';
  stamp.textContent='Plan '+plan+'  /  Revision '+(source?.data?.revision??'—')+'  /  '+pending+' pending';
  const ready=result==='Server confirmed';
  status.dataset.ready=String(ready);
  status.textContent=ready?result+' · '+proof.at:result==='Run a server check'?(running?'Checking server…':error||result):result;
  message.textContent=local===false?'Stop recording plays. This device can’t save them. Check available storage.':
   result==='Check other tabs'?'Another tab may have unsent plays for this account. Open the game there and wait for Synced.':
   ready?'All plays on this iPad have been sent. Make sure the score, period, plan number and revision number match on every iPad.':
   pending?'Keep this screen open. Reconnect and tap Review pending plays. Do not record them again on another iPad.':
   source?.failed?'Check the play log and sync warnings before posting.':
   'Wait for a connection and check again. If the plan differs, reopen the board online.';
  check.disabled=running||!navigator.onLine;
 }
 function reset(){
  epoch++;proof=null;error='';running=false;
  clearTimeout(expiry);clearTimeout(deadline);
 }
 async function run(){
  reset();
  try{local=probeQueue(localStorage,'station-probe:'+crypto.randomUUID());}catch{local=false;}
  storage.textContent=local?'Local saving passed':'Storage unavailable · Stop entry';
  storage.dataset.ready=String(local);
  if(!local){render();return;}
  const current=epoch;
  const {source}=read();
  if(stationStatus(source,navigator.onLine,plan,null)!=='Run a server check'){render();return;}
  running=true;render();
  try{
   const result=await Promise.race([verify(),new Promise((_,reject)=>{deadline=setTimeout(()=>reject(Error('timeout')),8000);})]);
   if(epoch!==current)return;
   if(stationStatus(read().source,navigator.onLine,plan,result,local)==='Server confirmed')confirmed?.();
   proof={...result,at:new Date().toLocaleTimeString(),checkedAt:Date.now()};
   expiry=setTimeout(()=>{reset();render();},30000);
  }catch{if(epoch===current)error='Server not verified';}
  finally{if(epoch===current){clearTimeout(deadline);running=false;render();}}
 }
 function invalidate(){reset();render();}
 function refresh(){
  const source=read().source;
  if((proof||running)&&stationStatus(source,navigator.onLine,plan,null)!=='Run a server check')reset();
  if(proof&&(proof.revision!==source?.data?.revision||Date.now()-proof.checkedAt>=30000||proof.checkedAt>Date.now()))reset();
  render();
 }
 document.addEventListener('visibilitychange',invalidate);
 window.addEventListener('offline',invalidate);
 function clean(){
  reset();document.removeEventListener('visibilitychange',invalidate);
  window.removeEventListener('offline',invalidate);
  panel.removeEventListener('close',clean);
  sheet.remove();
 }
 panel.addEventListener('close',clean);
 sheet.onclose=clean;
 sheet.refresh=refresh;
 sheet.showModal();run();
}

// Keep the touch layout fixed while Safari restores a suspended page.
// A late reply from a previous wake must never clear a newer warning.
export function watchWake(panel,read,verify,plan,display){
 let epoch=0,deadline;
 function reset(){epoch++;clearTimeout(deadline);}
 async function wake(){
  reset();
  if(document.hidden)return;
  const token=epoch;
  display('Checking…');
  try{
   if(!navigator.onLine)throw Error('Offline');
   const proof=await Promise.race([verify(),new Promise((_,reject)=>{
    deadline=setTimeout(()=>reject(Error('Timeout')),8000);
   })]);
   if(token!==epoch)return;
   const status=stationStatus(read(),navigator.onLine,plan,proof);
   display(status==='Server confirmed'?'':'Check sync');
  }catch{if(token===epoch)display('Check sync');}
  finally{if(token===epoch)clearTimeout(deadline);}
 }
 function restore(e){if(e.persisted)wake();}
 document.addEventListener('visibilitychange',wake);
 window.addEventListener('pageshow',restore);
 panel.addEventListener('close',()=>{
  reset();
  document.removeEventListener('visibilitychange',wake);
  window.removeEventListener('pageshow',restore);
 },{once:true});
}
