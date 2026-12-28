// Only a live server read may verify a station. A listener can still be
// displaying yesterday's cached snapshot when Safari returns to the foreground.
export function stationStatus(source,online,plan,proof){
 if(source?.failed)return 'Review sync warnings';
 if(!online)return 'Offline';
 if(source?.pending.length||source?.busy)return 'Waiting for uploads';
 if(!source?.data||source.cached)return 'Waiting for live board';
 if(!proof)return 'Run a server check';
 if(proof.plan!==plan)return 'Assignments changed';
 if(proof.revision!==source.data.revision)return 'Board changed';
 return 'Server confirmed';
}

export function openStationCheck(panel,add,tap,game,read,verify){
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
 add(sheet,'p','Pause entry. Check each iPad and compare game, score, plan and revision. A server check covers only this iPad. Other tablets may still have unsent plays.');
 const details=add(sheet,'details');
 add(details,'summary','Two-iPad rehearsal');
 for(const line of [
  'Use a separate test program and a fresh 0–0 game. Assign the manager defensive rebounds and personal fouls. Pick your team on both screens.',
  'Lead · Make 2 PT. Manager · Personal fouls. Both should show 2–0 and one foul.',
  'Manager · Disconnect Wi-Fi and cellular. Record one defensive rebound. Check Review pending plays. Keep Safari open.',
  'Lead · Make FT while the manager is offline. Reconnect the manager and wait for both screens to show 3–0.',
  'Check both iPads again. Verify one rebound in Box score. Undo it once in Play log and verify it disappears from both totals.',
  'Confirm every iPad before the lead posts the test final. Manager access ends on posting.'
 ])add(details,'p',line);
 let proof,error='',running=false,expiry,deadline,epoch=0;
 const plan=game.crew.version;
 function render(){
  const {source,state}=read();
  const pending=source?.pending.length||0;
  const result=stationStatus(source,navigator.onLine,plan,proof);
  score.textContent=state?'P'+state.period+'  ·  '+state.teams.map(t=>t.total.pts).join(' – '):'Loading board';
  stamp.textContent='Plan '+plan+'  /  Revision '+(source?.data?.revision??'—')+'  /  '+pending+' pending';
  const ready=result==='Server confirmed';
  status.dataset.ready=String(ready);
  status.textContent=ready?result+' · '+proof.at:result==='Run a server check'?(running?'Checking server…':error||result):result;
  message.textContent=ready?'No pending plays here. Recheck after a change or interruption.':
   pending?'Keep this tab open. Review pending plays and reconnect before posting.':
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
  const current=epoch;
  const {source}=read();
  if(stationStatus(source,navigator.onLine,plan,null)!=='Run a server check'){render();return;}
  running=true;render();
  try{
   const result=await Promise.race([verify(),new Promise((_,reject)=>{deadline=setTimeout(()=>reject(Error('timeout')),8000);})]);
   if(epoch!==current)return;
   proof={...result,at:new Date().toLocaleTimeString()};
   expiry=setTimeout(()=>{reset();render();},30000);
  }catch{if(epoch===current)error='Server not verified';}
  finally{if(epoch===current){clearTimeout(deadline);running=false;render();}}
 }
 function invalidate(){reset();render();}
 function refresh(){
  if(proof&&stationStatus(read().source,navigator.onLine,plan,proof)!=='Server confirmed'){
   if(proof.revision!==read().source?.data?.revision||read().source?.pending.length)reset();
  }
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
