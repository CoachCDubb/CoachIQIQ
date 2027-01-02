import {schoolCopy,belongs,creditRoster,awaiting,schoolStatus} from './field-school.js';
import {fieldBrief} from './field-huddle.js';
import {fieldRooms,wire,linked,duties} from './field-rooms.js';
import {seats,operator} from './field-book.js';
import {localPlayers} from './field-roster.js';
import {retryApproved,fresh,age} from './link.js';
import {gridView} from '../../foundation/grid-view.js';
import {replay,period,spot,series} from '../../foundation/gridiron.js';
import {afterFills,createBook,update,follow,propose,readCopy,protocol} from './field-book.js';

const native=(op,value='')=>window.webkit.messageHandlers.court.postMessage({op,value});
const newId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
const root=document.querySelector('#field');
const esc=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
let faces={},copy,view,backup,blocked=true,single=false,chain=Promise.resolve(),message='',confirming=false;
let replacement=null,reviewGame='',exportedGame='';
let proof='',connected=false,paired=false,last=0,waiting=false;
const lead=()=>copy?.role==='lead';
let checking=false,verifiedCopy=null,rosterDraft=null;
const channel=(n,op,value='')=>window.webkit.messageHandlers.court.postMessage({op,value,seat:String(n)});
const rooms=fieldRooms({current:()=>copy,persist,channel,draw});
const mySeat=()=>copy?.seat||2;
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
 connected=paired=false;last=0;proof='';
}
async function stop(){
 reset();waiting=false;rooms.clear();
 await native('stop');
}
async function reconnect(){
 reset();
 waiting=await retryApproved(native);

 message=waiting?'Reconnecting to the approved iPad. Keep both apps open.':'No reply. Pair again from Devices.';
}
async function send(payload){
 if(!connected)return;
 try{await native('send',JSON.stringify({protocol:wire,...payload}));}
 catch{await reconnect();draw();}
}
// The lead sends full snapshots only while unacknowledged. Assistants send
// one durable request at a time, based on the last confirmed revision.
async function sync(){
 if(lead())return rooms.broadcast();
 if(connected)await send({type:'hello',seat:copy?mySeat():null,game:copy?.book.id,base:copy?.book.trail.at(-1),version:copy?.book.version??-1,request:copy?.pending||null});
}
async function packet(data){
 if(!connected||lead())return;
 if(data.protocol!==wire||data.type==='update'){await stop();throw Error('Update every iPad to the same version.');}
 if(data.type==='seat'||copy&&data.seat!==mySeat()){await stop();throw Error('Use the code for iPad '+mySeat()+'.');}
 if(!seats.includes(data.seat))return;
 if(data.type==='board'){
  const next={...follow(copy,data.book),seat:data.seat};
  const entering=!paired;
  if(!copy||copy.book.version!==next.book.version)await persist(next);
  last=Date.now();paired=true;waiting=checking=false;
  message='';
  if(!view&&entering)openGame();
  await sync();draw();
 }else if(data.type==='current'&&copy&&copy.book.id===data.game&&copy.book.version===data.version){
  last=Date.now();
  if(!paired||checking){const entering=!paired;paired=true;waiting=checking=false;message='';if(entering&&!view)openGame();draw();}
 }else if(data.type==='diverged'){await stop();throw Error('Copies disagree. Compare exported logs.');}
 else if(data.type==='wrong'){await stop();throw Error('Different game. Check the lead code.');}
}
function status(){
 if(!copy)return 'Local football';
 if(conflict())return 'Review play · Devices';
 if(copy.pending)return 'Waiting for lead';
 if(copy.published)return '✓ Saved to school';
 if(awaiting(copy))return 'School save pending';
 if(lead())return rooms.status();
 if(checking)return 'Checking both iPads…';
 if(!paired||!fresh(last,15000))return 'Lead disconnected';
 return 'iPad '+mySeat()+' · Synced with lead';
}
function note(){
 if(single)return 'Game saved. Open Devices to retry the recovery copy.';
 if(conflict())return 'Lead changed the game. Open Devices to compare your waiting play.';
 if(message.startsWith('Save failed'))return message;
 if(copy?.pending?.kind==='credit')return 'Player credit waiting for the lead. Check Devices if the game changed.';
 if(copy?.pending)return 'Play saved on this iPad. Wait for the lead before recording another.';
 if(lead()&&!rooms.ready()&&!message&&!copy.book.final)return verifiedCopy===copy.book?'Scorebook checked. You can finish on this iPad.':'Keep scoring here. Open Devices and reconnect before finishing.';
 if(copy&&!lead()&&(!paired||checking||!fresh(last,15000)))return 'Entry paused. The lead can score. Open Devices to reconnect.';
 if(copy?.binding&&!message)return schoolStatus(copy);
 if(copy&&!lead()&&!message)return 'iPad '+mySeat()+' · '+duties(copy.book,mySeat());
 return message;
}
function readiness(){
 if(!lead())return {title:status(),text:note(),warn:!paired||checking||!fresh(last,15000)||!!copy.pending||single};
 const unpaired=seats.filter(n=>[...copy.book.crew,copy.book.creditSeat].includes(operator(n))&&!linked(copy).includes(n));
 const missing=[...new Set([...rooms.missing(),...unpaired])];
 if(!copy.book.final&&missing.length)return {title:'Check iPad '+missing.join(', '),text:'Keep scoring on the lead. Open Devices to pair or reconnect, or change who records each unit.',warn:true};
 return {title:status(),text:note()||'Local game. Export the final in Devices. No school upload.',warn:single||awaiting(copy)||!!message};
}
function openGame(){
 if(view||!copy)return;
 const staff=Object.fromEntries(seats.map(n=>[operator(n),{name:'iPad '+n,role:'Assistant coach'}]));
 const p={owner:'lead',name:'Local football',members:['lead',...Object.keys(staff)],staff};
 const {team,opponent,day,id}=copy.book;
 view=gridView({library:copy.library??null,calls:copy.calls||{},roster:copy.players??(lead()?localPlayers(copy.directory||''):[]),uid:lead()?'lead':operator(mySeat()),game:{id,team,opponent,day},p,local:{photos:faces,paired:()=>linked(copy).length>0,status,note,readiness,brief:fieldBrief,school:!!copy.binding},program:'local-football',
  onClose(pair){view.close();view=null;draw();
   if(pair)root.querySelector('#pair45')?.scrollIntoView({block:'start'});
   else window.scrollTo(0,0);
  },
  save:change=>run(async()=>{
   message='';
   change=afterFills(copy.book,change);
   if(change.final&&verifiedCopy!==copy.book&&!rooms.ready())throw Error('Open Devices and check iPad '+rooms.missing().join(', ')+' before finishing.');
   if(lead()){
    if(copy.binding&&change.final)change={...change,log:creditRoster(change.log,copy.players)};
    const next={...copy,book:update(copy.book,change)};
    if(copy.binding){
     const calls={...copy.calls};
     if(change.link&&change.value)calls[change.link]=change.value;
     next.calls=Object.fromEntries(next.book.log.filter(e=>e.call).map(e=>[e.call,calls[e.call]]));
    }
    await persist(next);
    if(next.binding)view.setCalls(next.calls);
    if(awaiting(next))native('sync').catch(()=>{});
   }
   else{
    if(checking||!paired||!fresh(last,15000)||copy.pending)throw Error('Reconnect to the lead first.');
    await persist({...copy,pending:propose(copy.book,change,newId(),mySeat())});
   }
   await sync();draw();
  })});
 draw();
}

const btn=(action,text,kind='')=>'<button class="'+kind+'" data-do="'+action+'">'+text+'</button>';
const join='<form id="join"><label>Lead’s nine-digit code<input name="pin" required inputmode="numeric" maxlength="9" pattern="[0-9]{9}"></label><button>Join game</button></form>';
function draw(){
 if(view){view.refresh(copy.book,!lead()&&(checking||!paired||!fresh(last,15000)||!!copy.pending));return;}
 const b=copy?.book,s=b?.log.length?replay(b.log):null;
 const title=b?esc(b.team)+' '+(s?.scores[0]??0)+' – '+(s?.scores[1]??0)+' '+esc(b.opponent):'Friday night';
 let html='<header><small>COACHSENSE &nbsp; / &nbsp; FOOTBALL</small><h1>'+title+'</h1>'+
  (s?'<p>'+(b.final?'Final':period(s.q)+' · '+esc(s.side?b.opponent:b.team)+' · '+(s.phase==='Play'?series(s)+' · '+spot(s.ball):s.phase))+'</p>':'')+
  '<p>'+(copy?.binding?'School game · '+esc(b.day):!copy?'Choose how to score or join the lead iPad.':lead()?'Local game · No school upload':'Helper · The lead handles the final')+'</p></header>';
 if(blocked){
  html+='<section><h2>Check your saved game</h2>Unlock this iPad and try again. Your files have not been cleared.'+btn('retry','Try again');
  if(backup){
   const score=backup.book.log.length?replay(backup.book.log).scores.join(' – '):'Before kickoff';
   html+='<p>Recovery copy · '+esc(backup.book.team)+' '+score+' '+esc(backup.book.opponent)+'</p>'+btn('restore','Restore this copy');
  }
  root.innerHTML=html+'</section>';return;
 }
 html+='<section>'+(copy?'<b>'+status()+'</b>':'')+'<p role="status">'+esc(note())+'</p>';
 if(copy){
  const current=lead()?linked(copy).length>0:paired&&fresh(last,15000);
  const agreed=current&&(lead()?rooms.ready():!copy.pending);
  html+='<div class="link-state'+(agreed?' ok':lead()&&!copy.shared?' local':'')+'"><strong>'+(lead()?'Lead':'iPad '+mySeat()+' · '+duties(b,mySeat()))+' · '+b.log.length+' plays saved here</strong><small>'+(lead()?'Revision '+b.version:current?'Last reply · '+age(last):'Local save')+'</small></div>';
  if(current)html+=btn('check','Check sync');
 }
 if(replacement){
  const g=replacement.binding;
  html+='<aside class="school43"><b>Start '+esc(g.team)+' vs '+esc(g.opponent)+'?</b><p>'+esc(g.day)+' · This replaces the iPad copy above. Its final is saved at school. Check that every helper has the final before switching.</p>'+btn('nextGame','Start the new game')+btn('keepGame','Keep this game')+'</aside>';
 }
 if(copy?.binding)html+='<aside class="school43"><b>'+(copy.published?'School report ready':b.final?'Keep this copy until the school confirms':'Ready for offline scoring')+'</b><p>'+esc(b.team)+' · '+esc(b.day)+' · '+esc(copy.binding.site)+'</p>'+btn('program',copy.published?'Open Program for reports':'Open Program')+'</aside>';
 if(awaiting(copy))html+=btn('sendFinal','Retry school save','go');
 if(single&&copy)html+=btn('mirror','Retry recovery copy');
 if(copy)html+=btn('open',b.final?'Open final report':b.log.length?'Resume game':'Start game','go');
 const directory='<details class="fb41-list"><summary>Our roster · '+localPlayers(copy?.directory||'').length+' names</summary><label>Load a two-column roster<input type="file" accept=".csv,.txt,.tsv" data-roster41></label><small role="alert"></small><label>Review or paste jersey numbers and names<textarea name="directory" rows="5" maxlength="24000" placeholder="7 Jordan Lane&#10;12 Morgan Hale">'+esc(rosterDraft??copy?.directory??'')+'</textarea></label><p>One player per line. Names stay on this lead iPad. Credits follow the number, including earlier plays.</p></details>';
 if(lead()&&!copy.binding&&!b.final)html+='<form id="names">'+directory+'<button>Save roster</button></form>';
 if(!copy&&!waiting&&!connected){
  html+='<div class="school43"><b>School game</b><p>In Football → Schedule, tap Start on iPad. Your roster and playbook come with you. The final saves to school when online.</p>'+btn('program','Open Program')+'</div><h2>Local game only</h2><p>Keep the game on this iPad and export the final. No school upload.</p><form id="new"><label>Our team<input name="team" required maxlength="45" placeholder="Team name"></label><label>Opponent<input name="opponent" required maxlength="45" placeholder="Opponent name"></label>'+directory+'<button class="go">Start local game</button></form>';
 }
 if(conflict()){
  const e=copy.pending.play||{type:'Player credit · '+copy.pending.role+' #'+copy.pending.number+' · entry '+(copy.pending.index+1)};
  html+='<h2>Waiting play</h2><p>'+esc(e.type+' '+(e.yards!=null?e.yards+' yd':e.spot?spot(e.spot):'')+' '+(e.note||''))+'</p><p>Compare Drives on the lead. If missing, have the lead correct the log before dismissing this request.</p>'+btn('resolve','I checked with the lead');
 }
 html+='</section>';
 if(!b?.final||!lead()||rooms.active()||linked(copy).length){
 html+='<section id="pair45"><h2>'+(lead()?'Add iPads · Up to 8 total':'Assistant iPad')+'</h2><p>Turn on Wi-Fi and Bluetooth. Allow Local Network on both. No internet or hotspot required.</p>';
 if(lead()&&!b.final)html+='<p>On each helper, open Football → Assistant iPad. Enter its own code. Compare both screens before tapping Numbers match.</p>'+rooms.cards(btn,esc)+'<p>After pairing, open the game. Assign offense, defense and special teams under Staff. Other iPads can follow Coach.</p>'+btn('return45',b.log.length?'Return to game':'Continue to kickoff','go');
 else if(lead())html+=rooms.cards(btn,esc);
 else if(proof)html+='<h3>Compare on both screens</h3><output>'+esc(proof)+'</output>Wait for the lead to approve.'+btn('stop','Cancel');
 else if(paired)html+='<p>Keep the app open during play.</p>'+btn('stop','Disconnect');
 else if(waiting)html+='Looking for the lead…'+btn('stop','Cancel pairing');
 else html+=join;
 html+='</section>';
 }
 if(lead()&&!rooms.ready()&&!rooms.active()&&!copy.book.final&&copy.book.log.length&&verifiedCopy!==copy.book){
  html+='<section><details><summary>Assistant unavailable at the final whistle?</summary><p>Check Drives and the score against the official book. Enter any missing plays once. Unsent assistant plays will stay on that iPad.</p>'+btn('verified','I checked every play and the score')+'</details></section>';
 }
 if(copy){
  html+='<section><h2>Game file</h2>Export to approved storage before clearing. The file contains play details and notes.'+btn('export','Export game file');
  if(awaiting(copy)&&reviewGame===b.id){
   html+='<details><summary>School record conflict</summary><p>Check the school score and log. If you need to keep the other result, export this game first and verify the file in approved storage.</p>'+
    (exportedGame===b.id?btn('keepLocal','I verified my export · stop sending this final'):'')+'</details>';
  }
  if(!awaiting(copy)&&!copy.pending&&(!lead()||b.final||!b.log.length))html+=confirming?'<p>Delete this local copy? This cannot be undone.</p>'+btn('clear','Delete this copy')+btn('cancel','Cancel'):btn('remove','Clear local copy');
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
 if(copy){
  // An interrupted mirror write must never roll back a valid primary.
  try{if(await native('recovery')!==encode(copy))await persist(copy);}
  catch{single=true;}
 }
 blocked=false;await native('ready');
 if(copy)openGame();else draw();
}
root.oninput=e=>{if(e.target.name==='directory'&&lead())rosterDraft=e.target.value;};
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
  if(lead())rosterDraft=text.value;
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
   rosterDraft=null;message='Roster saved on this iPad.';draw();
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
  if(action==='keepGame')replacement=null;
  if(action==='nextGame'&&replacement&&copy?.published){
   await stop();
   await persist(replacement);
   replacement=null;rosterDraft=null;return openGame();
  }
  if(action==='keepLocal'&&awaiting(copy)&&reviewGame===copy.book.id&&exportedGame===reviewGame){
   // Explicit conflict resolution retains the final and never edits the school.
   const {binding,players,library,calls,published,...local}=copy;
   await persist(local);
   message='Kept on this iPad only. The school record was not changed.';
  }
  if(action==='program')await native('fieldHome');
  if(action==='sendFinal'&&awaiting(copy)){message='Checking school save. Open the same program online.';await native('sync');}
  if(action==='check'){checking=true;await checkLink(true);}
  if(action==='verified'&&lead()&&!rooms.active()&&!rooms.ready()){verifiedCopy=copy.book;return openGame();}
  if(action==='retry')return boot();
  if(action==='restore'&&backup){await persist(backup);return boot();}
  if(action==='mirror'&&copy&&single){
   await persist(copy);
   if(!single)message='Recovery copy saved.';
  }
  if(action==='open'||action==='return45')return openGame();
  const choice=/^(host|match|stop)([2-8]?)$/.exec(action);
  if(choice&&lead()){
   const n=Number(choice[2]||2);
   verifiedCopy=null;
   if(choice[1]==='host')await rooms.host(n);
   if(choice[1]==='match')await rooms.approve(n);
   if(choice[1]==='stop')await rooms.close(n);
  }
  if(action==='stop')await stop();
  if(action==='export'){const {directory,binding,players,library,calls,published,...file}=copy;await native('export',encode(file));exportedGame=copy.book.id;}
  if(action==='resolve'&&conflict())await persist({...copy,pending:null});
  if(action==='clear'&&!awaiting(copy)&&confirming&&!copy.pending&&(!lead()||copy.book.final||!copy.book.log.length)){await stop();await persist(null);rosterDraft=replacement=null;}
  confirming=action==='remove';
  draw();
 });
};
window.receive=(type,value)=>run(async()=>{
 if(blocked){
  if(type==='wake'&&!backup)await boot();
  return;
 }
 if(type==='fieldStart'){
  const packet=JSON.parse(value);
  if(copy?.published&&copy.binding?.uid===packet.binding.uid&&copy.binding.program===packet.binding.program&&!belongs(copy,packet.binding)){
   replacement=schoolCopy(packet,newId());faces=packet.photos||{};
   view?.close();view=null;message='';draw();return;
  }
  replacement=null;
  if(copy||waiting||connected){
   if(belongs(copy,packet.binding)){faces=packet.photos||{};message='';openGame();draw();return;}
   throw Error('Another game is on this iPad. Finish it and clear its copy in Devices before downloading a new game.');
  }
  await persist(schoolCopy(packet,newId()));faces=packet.photos||{};
  message='';return openGame();
 }
 if(type==='fieldReceipt'||type==='fieldNotice'){
  const result=JSON.parse(value);
  if(!awaiting(copy)||!belongs(copy,result)||copy.book.id!==result.game)return;
  if(type==='fieldReceipt'){await persist({...copy,published:true});message='';}
  else {reviewGame=result.review==='yes'?result.game:'';message=result.message;}
  draw();return;
 }
 if(lead()){
  if(type==='wake'){await checkLink(true);draw();return;}
  const seat=/^([2-8])\.(.+)$/.exec(type);
  if(seat)return rooms.receive(+seat[1],seat[2],value);
  return;
 }
 if(type==='compare')proof=value;
 if(type==='connected'){verifiedCopy=null;connected=true;proof='';last=Date.now();message='';await sync();}
 if(type==='data')return packet(JSON.parse(value));
 if(type==='lost'){reset();waiting=true;message='Reconnecting. Keep scoring on the lead only. To use a new code, cancel pairing.';}
 if(type==='failed'){await stop();message=value;}
 if(type==='wake'){if(!connected)return;checking=true;await checkLink(true);}
 draw();
});
async function checkLink(force=false){
 if(lead())return rooms.check(force);
 if(!connected)return;
 if(!fresh(last,15000)){await reconnect();draw();}
 else await sync();
}
setInterval(()=>{if(connected||rooms.active())run(()=>checkLink());},3000);
run(boot);
