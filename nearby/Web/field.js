import {localPlayers} from './field-roster.js';
import {retryApproved,fresh,age} from './link.js';
import {gridView} from '../../foundation/grid-view.js';
import {replay,period,spot,series} from '../../foundation/gridiron.js';
import {createBook,update,accept,follow,propose,readCopy,protocol} from './field-book.js';

const native=(op,value='')=>window.webkit.messageHandlers.court.postMessage({op,value});
const newId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
const root=document.querySelector('#field');
const esc=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
let copy,view,backup,blocked=true,single=false,chain=Promise.resolve(),message='',confirming=false;
let code='',proof='',connected=false,paired=false,ack=-1,last=0,waiting=false;
const lead=()=>copy?.role==='lead';
let review=false,checking=false,verifiedCopy=null;
const conflict=()=>copy?.pending&&copy.book.version!==copy.pending.version;
const encode=c=>JSON.stringify({format:protocol,...c});
function run(fn){
 const task=chain.then(fn);
 chain=task.catch(e=>{message=e.message||'Check the connection and storage.';draw();});
 return task;
}
async function persist(next){
 let result;
 try{result=await native('save',next?encode(next):'');}
 catch{throw Error('Save failed. Check iPad storage and the last play before retrying.');}
 single=result==='single';
 copy=next;
}
function reset(){
 checking=false;verifiedCopy=null;
 connected=paired=review=false;ack=-1;last=0;proof='';
}
async function stop(){
 reset();waiting=false;code='';
 await native('stop');
}
async function reconnect(){
 reset();
 waiting=await retryApproved(native);
 if(!waiting)code='';
 message=waiting?'Reconnecting to the approved iPad. Keep both apps open.':'No reply. Pair again from Devices.';
}
async function send(payload){
 if(!connected)return;
 try{await native('send',JSON.stringify({protocol,...payload}));}
 catch{await reconnect();draw();}
}
// The lead sends full snapshots only while unacknowledged. Assistants send
// one durable request at a time, based on the last confirmed revision.
async function sync(){
 if(!connected)return;
 if(!lead()){
  await send({type:'hello',game:copy?.book.id,base:copy?.book.trail.at(-1),version:copy?.book.version??-1,request:copy?.pending||null});
 }else if(paired){
  const book=copy.book;
  await send(ack===book.version?{type:'current',game:book.id,version:ack}:{type:'board',book});
 }
}
async function packet(data){
 if(!connected||data.protocol!==protocol)return;
 if(lead()&&data.type==='hello'){
  const b=copy.book;
  if(data.game&&data.game!==b.id){await send({type:'wrong'});await stop();throw Error('Assistant has another game saved. Check both devices.');}
  if(data.game&&(data.version>b.version||data.base!==b.trail[data.version-1])){
   await send({type:'diverged'});await stop();throw Error('Copies disagree. Compare exported logs before continuing.');
  }
  if(!copy.shared)await persist({...copy,shared:true});
  const redraw=checking||!paired||ack!==data.version||review!==!!data.request;
  checking=false;
  review=!!data.request;
  paired=true;ack=data.game===b.id?data.version:-1;last=Date.now();
  if(data.request&&data.request.version===b.version){
   const next=accept(b,data.request);
   if(next!==b)await persist({...copy,book:next});
  }
  await sync();if(redraw)draw();
 }else if(!lead()&&data.type==='board'){
  const next=follow(copy,data.book);
  const entering=!paired;
  if(!copy||copy.book.version!==next.book.version)await persist(next);
  last=Date.now();paired=true;waiting=checking=false;
  message='';
  if(!view&&entering)openGame();
  await sync();draw();
 }else if(!lead()&&data.type==='current'&&copy&&copy.book.id===data.game&&copy.book.version===data.version){
  last=Date.now();
  if(!paired||checking){paired=true;waiting=checking=false;draw();}
 }else if(data.type==='diverged'){await stop();throw Error('Copies disagree. Compare exported logs.');}
 else if(data.type==='wrong'){await stop();throw Error('Different game. Check the lead code.');}
}
function status(){
 if(!copy)return 'Local football';
 if(conflict())return 'Review play · Devices';
 if(copy.pending)return 'Waiting for lead';
 if(lead()&&review)return 'Check assistant play';
 if(checking)return 'Checking both iPads…';
 if(!paired||!fresh(last,15000))return lead()&&!copy.shared?'Saved on lead':'iPads disconnected';
 return lead()&&ack!==copy.book.version?'Sending to assistant…':'Both iPads synced';
}
function note(){
 if(single)return 'Saved. Recovery copy unavailable. Check iPad storage.';
 if(conflict())return 'Lead changed the game. Open Devices to compare your waiting play.';
 if(message.startsWith('Save failed'))return message;
 if(copy?.pending)return 'Play saved on this iPad. Wait for the lead before recording another.';
 if(lead()&&copy.shared&&!paired&&!message&&!copy.book.final)return verifiedCopy===copy.book?'Scorebook checked. You can finish on this iPad.':'Keep scoring here. Open Devices and reconnect before finishing.';
 if(copy&&!lead()&&!paired)return 'Entry paused. The lead can score. Open Devices to reconnect.';
 return message;
}
function openGame(){
 if(view||!copy)return;
 const p={owner:'lead',name:'Local football',members:['lead','assistant'],staff:{assistant:{name:'Assistant iPad',role:'Assistant coach'}}};
 const {team,opponent,day,id}=copy.book;
 view=gridView({roster:lead()?localPlayers(copy.directory||''):[],uid:copy.role,game:{id,team,opponent,day},p,local:{status,note},program:'local-football',
  onClose(){view.close();view=null;draw();},
  save:change=>run(async()=>{
   message='';
   if(change.final&&copy.shared&&verifiedCopy!==copy.book&&(!paired||!fresh(last,15000)||checking))throw Error('Open Devices and reconnect or verify the scorebook before finishing.');
   if(change.final&&paired&&(review||ack!==copy.book.version))throw Error('Wait for both iPads to agree before finishing.');
   if(lead())await persist({...copy,book:update(copy.book,change)});
   else{
    if(!paired||copy.pending)throw Error('Reconnect to the lead first.');
    await persist({...copy,pending:propose(copy.book,change,newId())});
   }
   await sync();draw();
  })});
 draw();
}

const btn=(action,text,kind='')=>'<button class="'+kind+'" data-do="'+action+'">'+text+'</button>';
const join='<form id="join"><label>Lead’s nine-digit code<input name="pin" required inputmode="numeric" maxlength="9" pattern="[0-9]{9}"></label><button>Join game</button></form>';
function draw(){
 if(view){view.refresh(copy.book,!lead()&&(!paired||!!copy.pending));return;}
 const b=copy?.book,s=b?.log.length?replay(b.log):null;
 const title=b?esc(b.team)+' '+(s?.scores[0]??0)+' – '+(s?.scores[1]??0)+' '+esc(b.opponent):'Friday night';
 let html='<header><small>COACHSENSE &nbsp; / &nbsp; FOOTBALL</small><h1>'+title+'</h1>'+
  (s?'<p>'+(b.final?'Final':period(s.q)+' · '+esc(s.side?b.opponent:b.team)+' · '+(s.phase==='Play'?series(s)+' · '+spot(s.ball):s.phase))+'</p>':'')+
  '<p>Local game · No school upload</p></header>';
 if(blocked){
  html+='<section><h2>Check your saved game</h2>Unlock this iPad and try again. Your files have not been cleared.'+btn('retry','Try again');
  if(backup){
   const score=backup.book.log.length?replay(backup.book.log).scores.join(' – '):'Before kickoff';
   html+='<p>Recovery copy · '+esc(backup.book.team)+' '+score+' '+esc(backup.book.opponent)+'</p>'+btn('restore','Restore this copy');
  }
  root.innerHTML=html+'</section>';return;
 }
 html+='<section><b>'+status()+'</b><p role="status">'+esc(note())+'</p>';
 if(copy){
  const current=paired&&fresh(last,15000);
  const agreed=current&&!copy.pending&&!review&&(!lead()||ack===b.version);
  html+='<div class="link-state'+(agreed?' ok':lead()&&!copy.shared?' local':'')+'"><strong>'+(lead()?'Lead':'Assistant')+' · '+b.log.length+' plays saved here</strong><small>'+(current?'Last reply · '+age(last):'Local save')+'</small></div>';
  if(current)html+=btn('check','Check sync');
 }
 if(copy)html+=btn('open',b.final?'Open final report':b.log.length?'Resume game':'Start game','go');
 const directory='<details class="fb41-list"><summary>Our roster · '+localPlayers(copy?.directory||'').length+' names</summary><label>Load a two-column roster<input type="file" accept=".csv,.txt,.tsv" data-roster41></label><small role="alert"></small><label>Review or paste jersey numbers and names<textarea name="directory" rows="5" maxlength="24000" placeholder="7 Jordan Lane&#10;12 Morgan Hale">'+esc(copy?.directory||'')+'</textarea></label><p>One player per line. Names stay on this lead iPad. Credits follow the number, including earlier plays.</p></details>';
 if(lead()&&!b.final)html+='<form id="names">'+directory+'<button>Save roster</button></form>';
 if(!copy&&!waiting&&!connected){
  html+='<h2>Lead iPad</h2><form id="new"><label>Our team<input name="team" required maxlength="45" placeholder="Team name"></label><label>Opponent<input name="opponent" required maxlength="45" placeholder="Opponent name"></label>'+directory+'<button class="go">Start local game</button></form>';
 }
 if(conflict()){
  const e=copy.pending.play;
  html+='<h2>Waiting play</h2><p>'+esc(e.type+' '+(e.yards!=null?e.yards+' yd':e.spot?spot(e.spot):'')+' '+(e.note||''))+'</p><p>Compare Drives on the lead. If missing, have the lead correct the log before dismissing this request.</p>'+btn('resolve','I checked with the lead');
 }
 html+='</section><section><h2>'+(lead()?'Pair iPads':'Assistant iPad')+'</h2><p>Turn on Wi-Fi and Bluetooth. Allow Local Network on both. No internet or hotspot required.</p>';
 if(proof)html+='<h3>Compare on both screens</h3><output>'+esc(proof)+'</output>'+(lead()?btn('match','Numbers match','go'):'Wait for the lead to approve.')+btn('stop','Cancel');
 else if(paired)html+='<p>Use Staff in GameDay to assign plays. Keep both iPads in Football.</p>'+btn('stop','Disconnect');
 else if(code||waiting)html+=(lead()?'<p>Enter this code on the assistant iPad</p><output>'+esc(code)+'</output>':'Looking for the lead…')+btn('stop','Cancel pairing');
 else html+=lead()?btn('host','Pair iPads'):join;
 html+='</section>';
 if(lead()&&copy.shared&&!paired&&!connected&&!code&&!copy.book.final&&copy.book.log.length&&verifiedCopy!==copy.book){
  html+='<section><details><summary>Assistant unavailable at the final whistle?</summary><p>Check Drives and the score against the official book. Enter any missing plays once. Unsent assistant plays will stay on that iPad.</p>'+btn('verified','I checked every play and the score')+'</details></section>';
 }
 if(copy){
  html+='<section><h2>Game file</h2>Export to approved storage before clearing. The file contains play details and notes.'+btn('export','Export game file');
  if(!copy.pending&&(!lead()||b.final||!b.log.length))html+=confirming?'<p>Delete this local copy? This cannot be undone.</p>'+btn('clear','Delete this copy')+btn('cancel','Cancel'):btn('remove','Clear local copy');
  html+='</section>';
 }
 root.innerHTML=html;
}
async function boot(){
 blocked=true;backup=null;
 try{
  const text=await native('load');
  try{copy=text?readCopy(text):null;}
  catch{
   try{backup=readCopy(await native('recovery'));}catch{}
   draw();return;
  }
 }catch{draw();return;}
 blocked=false;await native('ready');
 if(copy)openGame();else draw();
}
root.onchange=async e=>{
 const field=e.target;
 if(!field.matches('[data-roster41]')||!field.files.length)return;
 const file=field.files[0],form=field.form,info=form.querySelector('[role=alert]'),text=form.elements.directory;
 const before=text.value;
 try{
  if(file.size>96000)throw Error('Choose one team under 96 KB.');
  const players=localPlayers(await file.text());
  if(!players.length)throw Error('No players found.');
  if(field.files[0]!==file||!form.isConnected)return;
  if(text.value!==before)throw Error('Your edits were kept. Choose the file again to replace them.');
  text.value=players.map(r=>r.number+' '+r.name).join('\n');
  info.textContent=players.length+' players found. Check the list below before saving.';
 }catch(err){info.textContent=err.message;}
};
root.onsubmit=e=>{
 e.preventDefault();
 const data=Object.fromEntries(new FormData(e.target));
 if(data.directory!==undefined){
  try{localPlayers(data.directory);}
  catch(err){
   const block=e.target.querySelector('.fb41-list');block.open=true;
   block.querySelector('[role=alert]').textContent=err.message;return;
  }
 }
 run(async()=>{
  message='';
  if(e.target.id==='names'&&lead()&&!copy.book.final){
   await persist({...copy,directory:data.directory});
   message='Roster saved on this iPad.';draw();
  }else if(e.target.id==='new'&&!copy&&!waiting){
   if(!data.team.trim()||!data.opponent.trim())throw Error('Enter both teams.');
   const now=new Date(),day=new Date(+now-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
   await persist({role:'lead',directory:data.directory,book:createBook(newId(),data.team.trim(),data.opponent.trim(),day)});
   openGame();
  }else if(e.target.id==='join'&&!lead()){
   await stop();await native('join',data.pin);waiting=true;draw();
  }
 });
};
root.onclick=e=>{
 const action=e.target.closest('[data-do]')?.dataset.do;
 if(!action)return;
 run(async()=>{
  message='';
  if(action==='check'){checking=true;await checkLink(true);}
  if(action==='verified'&&lead()&&!connected&&!code){verifiedCopy=copy.book;return openGame();}
  if(action==='retry')return boot();
  if(action==='restore'&&backup){await persist(backup);return boot();}
  if(action==='open')return openGame();
  if(action==='host'&&lead()){await stop();code=await native('host');}
  if(action==='match'&&proof)await native('approve',proof);
  if(action==='stop')await stop();
  if(action==='export'){const {directory,...file}=copy;await native('export',encode(file));}
  if(action==='resolve'&&conflict())await persist({...copy,pending:null});
  if(action==='clear'&&confirming&&!copy.pending&&(!lead()||copy.book.final||!copy.book.log.length)){await stop();await persist(null);}
  confirming=action==='remove';
  draw();
 });
};
window.receive=(type,value)=>run(async()=>{
 if(blocked){
  if(type==='wake'&&!backup)await boot();
  return;
 }
 if(type==='approve'||type==='compare')proof=value;
 if(type==='connected'){verifiedCopy=null;connected=true;proof='';last=Date.now();message='';await sync();}
 if(type==='data')return packet(JSON.parse(value));
 if(type==='lost'){reset();waiting=true;message='Reconnecting. Keep scoring on the lead only. To use a new code, cancel pairing.';}
 if(type==='failed'){await stop();message=value;}
 if(type==='wake'){if(!connected)return;await checkLink(true);}
 draw();
});
async function checkLink(force=false){
 if(!connected)return;
 if(!fresh(last,15000)){await reconnect();draw();}
 else if(force||!lead()||ack!==copy.book.version)await sync();
}
setInterval(()=>{if(connected)run(()=>checkLink());},3000);
run(boot);
