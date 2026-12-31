import {bestFivePanel,trackerFives} from './best-five.js';
import {preferences as boardPreferences,delivery} from './boards.js';
import {editBoard,tools as boardTools,grid as boardGrid} from './board-ui.js';
import {facts as boardFacts,highlightCards} from './board-data.js';
import {singleData} from './recap.js';
import {mountRecap} from './recap-view.js';
import {bindSeason} from './season-intel.js';
import {mountAnalytics} from './analytics.js';
import * as S from './season.js';
import * as B from './basketball.js';
import {listDrillRecords} from './drill-db.js';
import * as A from './alerts.js';
import * as P from './program.js';
const court=shots=>drawCourt(shots,current?.program?.line);
import {court as drawCourt,shotPoint,shotValue,shotConflicts,teamJerseys,shootingRows,shootingAttempts,shootingSplits,plottedShots,courtFouls} from './court.js';
import {helpCenter} from './help-ui.js';
import * as C from './credit.js';
import * as O from './objectives.js';
import {objectiveCards,objectiveBuilder,bindBuilder} from './objective-ui.js';
import * as M from './model.js';
import {drillWorkspace} from './drill-ui.js';
import {sameMatch,desk,restoreGames,verifyStorage,recoveryHistory,pendingRebound,practice,listGames,getGame,putGame,openDB,getTeamLink,putTeamLink,deleteGame} from './db.js';
import {prepareOffline} from './prepare.js';
import {prepareReportPrint,clearReportPrint} from './print.js';
let workspace='games';
let teamLink=null,current=null,games=[],work=Promise.resolve(),busy=false,ready=false,editor=null,toastTimer,logPage=0,logSide='all';
const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),button=(label,action,cls='',extra='')=>`<button type="button" class="${cls}" data-action="${action}" ${extra}>${label}</button>`;
const field=(label,id,value='',type='text',extra='')=>`<label>${label}<input id="${id}" type="${type}" value="${esc(value)}" ${extra}></label>`;
if(desk?.largeControls)document.body.classList.add('coach-large');
const lastPeriod=g=>g.period>=(g.gameFormat==='Halves'?2:4);
const periodName=g=>g.gameFormat==='Halves'?(g.period<=2?'Half '+g.period:'OT '+(g.period-2)):(g.period<=4?'Quarter '+g.period:'OT '+(g.period-4));
function toast(message,duration=6500){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,duration);}
function error(e){
 const banner=$('storageError'),message=e.message||String(e);
 banner.hidden=false;
 banner.textContent='Change not saved. '+message;
 if(current&&message.includes('another tab')){
  if($('modal').open)close();
  banner.innerHTML+=' '+button('Open latest save','latest-game','','data-id="'+esc(current.id)+'"');
  banner.scrollIntoView({block:'nearest'});
 }else if(e.name==='QuotaExceededError'){
  banner.textContent='Storage full. The last change was not saved. Back up your games before freeing space. Do not clear Safari data.';
 }
 toast(banner.textContent);
}
import {installOutsideTap,resetEdits,canLeave,cancelPanel} from './outside.js';
installOutsideTap(panel=>{
 if(panel.id==='helpDialog')return cancelPanel(panel);
 if(panel!==$('modal')||busy||current?.pendingCredit||current?.pendingShotCredit)return;
 // Leave shot placement and rebound decisions open until the scorer chooses.
 if(panel.querySelector('#reboundChoice,.shot-check,.shot-board,[data-action="skip-two"],[data-action="no-shot"],[aria-busy="true"]'))return;
 if($('subs'))return $('subs').backToGame?.();
 if(!canLeave(panel))return;
 if(panel.returnToBoard&&panel.querySelector('.quick-tabs,#gameAnalytics,.huddle-report-heading'))return panel.returnToBoard();
 const back=panel.querySelector('[data-action="back-report"]');
 if(back)return back.click();
 close();
});
function modal(title,html,kicker='CoachSense GameDay'){
 const panel=$('modal');
 if(!panel.open||!panel.querySelector('.pulse,.quick-tabs,#gameAnalytics,.huddle-report-heading'))panel.returnToBoard=null;
 resetEdits(panel); $('coachFlash')?.remove();$('modalTitle').textContent=title;$('modalKicker').textContent=kicker;$('modalBody').innerHTML=html;if(!$('modal').open)$('modal').showModal();}
function close(){if($('modal').open)$('modal').close();editor=null;}
function status(){
 if(desk){
  let notice=$('deskNotice');
  if(!notice){
   notice=document.createElement('aside');
   notice.id='deskNotice';
   notice.className='note-box';
   notice.setAttribute('role','status');
   $('main').before(notice);
  }
  notice.hidden=navigator.onLine;
  notice.innerHTML=notice.hidden?'':'Offline · Keep CoachSense open. Plays save in this browser. Reconnect to reopen or send the final. '+(current?button('Save backup','backup'):'');
 }
 $('connectionStatus').textContent=busy?'Saving on this iPad…':!$('storageError').hidden?'Check save warning':!navigator.onLine?'Offline · Saved on this device':'Online · device saved';
 if(!desk&&current?.status==='live'&&!busy&&$('storageError').hidden){
  $('connectionStatus').textContent+=ready?' · Offline files verified':' · Offline access not checked';
 }
}
async function refresh(){games=await listGames();render();}
let pendingBoard=null;
// Keep the original touch target attached until the browser delivers its click.
// Never synthesize a second click. Scrolling and cancelled gestures do nothing.
let press;
function endPress(){
 if(!press)return;
 clearTimeout(press.timer);
 press.release();
 press=null;
}
$('main').addEventListener('pointerdown',e=>{
 if(!e.isPrimary||!e.target.closest('.tracker button, .scoreboard button'))return;
 endPress();
 let release;
 const done=new Promise(resolve=>{release=resolve;});
 press={id:e.pointerId,done,release,timer:setTimeout(endPress,1200)};
},true);
window.addEventListener('pointerup',e=>{
 if(press?.id!==e.pointerId)return;
 clearTimeout(press.timer);
 press.timer=setTimeout(endPress,100);
},true);
window.addEventListener('pointercancel',e=>{if(press?.id===e.pointerId)endPress();},true);
window.addEventListener('blur',endPress);
// Let the delegated click handler capture the old draft before releasing render.
window.addEventListener('click',endPress);
function mutate(command,offerBoard=false,quickLabel='',queue=false,preservePlay=false){const gameId=current?.id;work=work.then(async()=>{if(!current||current.id!==gameId)throw Error('Open a game first.');busy=true;status();const previous=current,next=M.clone(previous);if(command(next)===false)return null;A.sync(next);// Reading alerts or moving the arrow should not take away Quick Undo.
 const carry=preservePlay&&liveBoard(previous)?{...pendingBoard,revision:previous.revision,arrow:next.arrow}:null;
 const saved=await putGame(next,previous.revision,carry||offerBoard,null,queue);
 if(press)await press.done;
 if(preservePlay&&quickUndo?.after===previous){
  quickUndo={...quickUndo,before:{...quickUndo.before,arrow:saved.arrow},after:saved};
 }else quickUndo=quickLabel&&!liveBoard(previous)?{before:previous,after:saved,label:quickLabel}:null;
 pendingBoard=carry||(offerBoard&&!saved.pendingCredit&&saved.possessions.length===previous.possessions.length+1?previous:null);
 current=saved;$('storageError').hidden=true;
 games=[saved,...games.filter(g=>g.id!==saved.id)];
 try{render();}catch(e){
  $('storageError').hidden=false;
  $('storageError').textContent='Saved on this iPad, but the screen failed to update. Reload before recording another play.';
  console.error('GameDay render failed',e.name);
 }
 return saved;}).catch(e=>{error(e);return null;}).finally(()=>{busy=false;status();});return work;}
async function saveGameCopy(trigger){
 if(!current||trigger.disabled)return;
 let note=trigger.parentNode.querySelector('.copy-status');
 if(!note){
  note=document.createElement('small');
  note.className='copy-status';
  note.setAttribute('role','status');
  trigger.parentNode.appendChild(note);
 }
 if(busy){note.textContent='Finishing a save. Tap Back up again in a moment.';return;}
 const g=current;
 const name='CoachSense-'+g.id+'-P'+g.period+'-R'+g.revision+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
 trigger.disabled=true;
 try{
  const file=new File([JSON.stringify(g)],name,{type:'application/json'});
  if(file.size>M.backupLimit){note.textContent='This game exceeds the 8 MB restore limit. Keep the original on this device.';return;}
  const data={files:[file]};
  if(navigator.share&&navigator.canShare?.(data)){
   try{
    await navigator.share(data);
    note.textContent='Check the saved file in your chosen location before switching devices.';
    return;
   }catch(err){
    if(err.name==='AbortError'){note.textContent='Sharing canceled. Your game is still here.';return;}
   }
  }
  download(g,name);
  note.textContent='Check Downloads. Move the file to private school storage and verify it in Backups & device check.';
 }catch{note.textContent='Could not share. Use Game options → Download game backup.';}
 finally{trigger.disabled=false;}
}
function download(value,name){const url=URL.createObjectURL(new Blob([JSON.stringify(value)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);toast('Check Files → Downloads to make sure the backup is there.');}
async function staffRequest(payload){
 let timer;
 const timeout=new Promise((_,reject)=>{
  timer=setTimeout(()=>reject(Error('Connection timed out. Check Wi-Fi and try again.')),20000);
 });
 try{return await Promise.race([desk.board(payload),timeout]);}
 finally{clearTimeout(timer);}
}
let feed=null;
function boardStatus(){
 const el=$('feedLabel');
 if(el)el.textContent=feed?feed.label:'Share live';
}
function stopFeed(){
 const old=feed;
 feed=null;
 boardStatus();
 if(old?.code)desk.board({action:'stop',code:old.code,token:old.token}).catch(()=>{});
}
async function broadcast(f){
 if(feed!==f||f.pending)return;
 if(current?.id!==f.id||current.status!=='live'||current.team!==f.team){stopFeed();return;}
 if(!navigator.onLine){f.label='Offline · sharing paused';boardStatus();return;}
 f.pending=true;
 try{
  const {analytics:a,score}=M.totals(current);
  const side=x=>[x.possessions,x.points,x.turnovers,x.offensiveRebounds,x.paintTouches];
  const k=a.intelligence.kills;
  const stats={opponent:current.opponent,period:periodName(current),values:[
   score.our,score.opponent,...side(a.offense),...side(a.defense),k.currentStops,k.total]};
  const r=await staffRequest({action:f.code?'update':'start',team:f.team,code:f.code,token:f.token,seq:++f.seq,stats});
  Object.assign(f,r,{error:''});
  if(feed!==f){desk.board({action:'stop',code:r.code,token:r.token}).catch(()=>{});return;}
  f.label='Sharing · '+r.code;
 }catch(err){
  f.label='Sharing paused · details';
  f.error=(err.message||'Connection lost.')+' If the code expired, stop sharing and start again.';
 }finally{f.pending=false;boardStatus();}
}
function shareBoard(){
 modal('Live staff view',`<p>Share team totals with signed-in staff who have access to this team. Keep this game open and online. Sharing stops when you leave the game. Cached stats expire after two minutes.</p>
 <p id="feedInfo" role="status"></p>
 <div class="actions">${button(feed?'Stop sharing':'Start sharing','toggle-feed','primary')}${button('Close','close')}</div>`);
 $('feedInfo').textContent=feed?[feed.label,feed.error].filter(Boolean).join(' · '):'Requires staff setup and a configured team. Only share the code with your staff.';
}
function watchBoard(){
 modal('Watch live',`<form id="watchForm"><label>Code from the tracking iPad<input required id="feedCode" autocomplete="off" autocapitalize="characters" maxlength="12"></label><button class="primary">Watch game</button></form>
 <p id="freshness" role="status"></p><div id="boardStats"></div>${button('Close','close')}`);
 const form=$('watchForm'),note=$('freshness'),panel=$('boardStats');
 let session=0;
 form.onsubmit=e=>{
  e.preventDefault();
  const code=$('feedCode').value.replace(/\s/g,'').toUpperCase(),id=++session;
  panel.innerHTML='';
  note.textContent='Connecting…';
  let stamp=0,pending=false,next=0;
  const active=()=>form.isConnected&&$('modal').open&&id===session;
  const timer=setInterval(tick,1000);
  async function tick(){
   if(!active()){clearInterval(timer);return;}
   const now=Date.now(),age=Math.ceil((now-stamp)/1000);
   if(stamp&&age>=120){
    panel.innerHTML='';
    form.hidden=false;
    note.textContent='Feed expired. Ask the tracker for the current code.';
    clearInterval(timer);
    session++;
    return;
   }
   if(stamp)note.textContent=(!navigator.onLine||age>30?'Updates delayed':'Staff view · read only')+' · '+age+'s since update';
   if(!navigator.onLine){if(!stamp)note.textContent='Offline · reconnect to watch';return;}
   if(pending||now<next||document.hidden)return;
   pending=true;
   try{
    const r=await staffRequest({action:'watch',code});
    if(!active())return;
    stamp=now-r.age;
    const v=r.stats.values;
    const row=(name,a,b)=>`<tr><th>${name}</th><td>${a}</td><td>${b}</td></tr>`;
    const rate=i=>v[i]?(v[i+1]/v[i]).toFixed(2):'—';
    panel.innerHTML=`<h3>${esc(r.stats.period)} · Completed possessions</h3>
     <table class="staff-score"><thead><tr><th></th><th>${esc(r.team)}</th><th>${esc(r.stats.opponent)}</th></tr></thead>
     <tbody>${row('Score',v[0],v[1])}${row('Possessions',v[2],v[7])}${row('Points per possession',rate(2),rate(7))}${row('Turnovers',v[4],v[9])}${row('Offensive rebounds',v[5],v[10])}${row('Paint touches',v[6],v[11])}</tbody></table>
     <h3>Our defense · ${v[12]} straight stops · ${v[13]} kills</h3><small>Recorded stats only. Untracked events may show zero.</small>`;
    form.hidden=true;
   }catch(err){
    if(!active())return;
    stamp=0;
    panel.innerHTML='';
    form.hidden=false;
    note.textContent=err.message||'Feed unavailable. Check your code.';
    clearInterval(timer);
   }finally{pending=false;next=Date.now()+10000;}
  }
  tick();
 };
}
if(desk?.board&&!practice){
 setInterval(()=>{if(feed)broadcast(feed);},12000);
 window.addEventListener('online',()=>{if(feed)broadcast(feed);});
 window.addEventListener('offline',()=>{if(feed){feed.label='Offline · sharing paused';boardStatus();}});
}
let displayedGameId;
function render(){status();
 if(timerGame!==current?.id||current?.period!==timerPeriod||current?.status!=='live'||!current.showPlayClock)resetTimer();
 const enteringGame=current&&displayedGameId!==current.id;
 displayedGameId=current?.id;
 if(!current||current.id!==keysFor||current.status!=='live')keysFor=null;
 if(feed&&(current?.id!==feed.id||current.status!=='live'||current.team!==feed.team))stopFeed();
 if(!current)$('storageError').hidden=true;
 $('workspaceNav').hidden=!!current;document.querySelectorAll('#workspaceNav button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.action===workspace)));if(current){
  renderLive();paintTimer();
  // A scrolled game list or setup dialog should never push the first play off screen.
  if(enteringGame)window.scrollTo({top:0,left:0,behavior:'instant'});
 }else if(workspace==='season')seasonScreen();else if(workspace==='drills'){drillUI.open();}else renderHome();const chips=document.querySelector("#currentPossessionBar .possession-chips");if(chips)chips.scrollTop=chips.scrollHeight;announceAlert();}
async function deviceHealth(){
 await work;
 const records=await listGames();
 let writable=false,estimate={},persistent;
 try{writable=await verifyStorage();}catch{}
 try{estimate=await navigator.storage?.estimate()||{};}catch{}
 try{persistent=await navigator.storage?.persisted();}catch{}
 const free=estimate.quota-estimate.usage;
 const space=Number.isFinite(free)?Math.floor(free/1048576)+' MB estimated browser space remaining':'Can’t check the space left on this device';
 const parts=M.gameBackups(records);
 modal('Backups & device check',`
 <h3>${writable?'Storage write verified':'Storage write failed · back up before tracking'}</h3>
 <p>${space}. ${persistent?'Persistent storage granted.':'This browser may remove saved games. Download a backup before leaving.'}</p>
 <p>Build ${esc(M.VERSION)} · ${desk?'Open Track online. Keep it open while offline.':ready?'Offline files verified':'Prepare for offline before relying on this iPad'}</p>
 <h3>Back up all games · ${records.length}</h3>
 <p>Save every part to a private location outside this browser. Each includes game data, player names, rosters and unfinished possessions. Photos, settings, practice plans, huddle notes and drill records stay on this iPad.</p>
 <div class="actions">${parts.map((part,i)=>`<button class="primary" data-part="${i}">Download ${parts.length===1?'all games':'part '+(i+1)+' of '+parts.length} (${part.games.length})</button>`).join('')}</div>
 <label>Verify a backup without importing it<input id="checkBackup" type="file" accept=".json,application/json"></label><div id="backupStatus" role="status"></div>
 <p>Look in Files → Downloads. Open each backup file here to check for missing games. Games already on this device stay unchanged.</p>
 ${button('Close','close')}`);
 $('checkBackup').onchange=checkBackup;
 for(const b of $('modalBody').querySelectorAll('[data-part]'))b.onclick=()=>{
  const i=Number(b.dataset.part);
  download(parts[i],'CoachSense-games-'+new Date().toISOString().slice(0,10)+'-'+(i+1)+'-of-'+parts.length+'.json');
 };
}
async function recovery(){
 await work;
 const game=current,history=await recoveryHistory(game);
 let prior=history[0];
 if(!prior)return toast('No previous save is available for this game.');
 const describe=g=>{
  const score=g.finalScore||M.totals(g).score;
  return esc(new Date(g.updatedAt).toLocaleString())+' · '+esc(g.status)+' · '+score.our+'–'+score.opponent+' · '+M.activeLog(g).length+' trips · '+g.draft.playEvents.length+' draft events';
 };
 modal('Recover previous save',`<h3>${esc(game.team)} vs. ${esc(game.opponent)}</h3>
 <p>Current · ${describe(game)}</p><label>Choose a previous save<select id="priorList">${history.map((v,i)=>'<option value="'+i+'">Save '+v.revision+' · '+describe(v)+'</option>').join('')}</select></label>
 <p>Restoring replaces the game and unfinished play with the selected version. The three most recent previous saves rotate as you track. Download a backup first to keep it longer.</p>
 <div class="actions">${button('Back up current','backup')}<button id="savePrior">Download previous</button>
 <button class="danger" id="restorePrior">Restore previous save</button>${button('Cancel','close')}</div>`);
 $('priorList').onchange=e=>{prior=history[e.target.value];};
 $('savePrior').onclick=()=>download(prior,'CoachSense-previous-'+prior.id+'.json');
 $('restorePrior').onclick=async e=>{
  e.target.disabled=true;$('priorList').disabled=true;
  const restored=await mutate(g=>{
   if(g.id!==game.id||g.revision!==game.revision||g.transferLocked)throw Error('Reopen this game to recover it.');
   const valid=M.validateImportedGame(M.clone(prior));
   for(const k of Object.keys(g))delete g[k];
   Object.assign(g,valid);
  });
  if(!restored){e.target.disabled=false;$('priorList').disabled=false;return;}
  close();toast('Previous game save restored.');
  if(current.pendingCredit)showCredit();else if(current.pendingShotCredit)showShotCredit();
 };
}
async function checkOfflineVersion(){
 if(desk||!navigator.serviceWorker)return;
 const registration=await navigator.serviceWorker.getRegistration();
 if(!registration?.active)return;
 const c=new MessageChannel();
 const timer=setTimeout(()=>c.port1.close(),10000);
 c.port1.onmessage=e=>{
  clearTimeout(timer);c.port1.close();
  if(preparing)return;
  ready=e.data?.ready===true&&e.data.version===M.VERSION;
  // Background verification must not replace a coach's active search or lose focus.
  const panel=$('main').querySelector('.readiness');
  if(!current&&workspace==='games'&&panel)panel.outerHTML=readinessPanel();
  status();
  if(e.data?.version&&e.data.version!==M.VERSION)toast('GameDay updated. Finish tracking, then reopen online and prepare for offline.');
 };
 registration.active.postMessage({type:'VERIFY_CACHE'},[c.port2]);
}
let preferences={},gameLabels={};
const seasonState={tab:'Trends',team:null,season:null};
const accents={Ocean:'#185490',Forest:'#11604f',Crimson:'#962744',Violet:'#584199',Orange:'#984100'};
function options(label,id,values,value,placeholder){
 return '<label>'+esc(label)+'<select id="'+id+'">'+(placeholder?'<option value="">'+esc(placeholder)+'</option>':'')+values.map(v=>'<option value="'+esc(v)+'" '+(v===value?'selected':'')+'>'+esc(v||'Unlabeled')+'</option>').join('')+'</select></label>';
}
function seasonFields(g){
 return field('Season','seasonName',g.season||'','text','maxlength="60" placeholder="2026–27"')+options('Location','gameVenue',S.venues,g.venue,'Unspecified')+options('Competition','gameLeague',S.leagues,g.league,'Unspecified');
}
async function readLogo(file){
 if(file.size>15000000)throw Error('Choose an image under 15 MB.');
 if(!/^image\/(png|jpeg|webp|heic|heif|avif)$/i.test(file.type))throw Error('Choose a PNG or JPEG. An iPad screenshot works too.');
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();img.src=url;await img.decode();
  const canvas=document.createElement('canvas'),scale=Math.min(1,320/Math.max(img.naturalWidth,img.naturalHeight));
  canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
  canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
  canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
  const png=canvas.toDataURL('image/png');
  if(!png.startsWith('data:image/png;base64,'))throw Error();
  return png;
 }catch{throw Error('Could not open this image. Try a PNG, JPEG or iPad screenshot.');}
 finally{URL.revokeObjectURL(url);}
}
function reportBrand(team,season){
 const name=preferences.school||teamLink?.schoolName||team;
 const mark=String(name).trim().split(/\s+/).map(w=>w[0]).join('').slice(0,3).toUpperCase();
 return `<div class="report-brand">${preferences.logo?'<img alt="" src="'+esc(preferences.logo)+'">':'<b>'+esc(mark)+'</b>'}<div><strong>${esc(name)}</strong><small>${esc([team,season,practice?'Practice data':''].filter(Boolean).join(' · '))}</small></div></div>`;
}
function scoutSummary(list){
 if(!list.length)return '';
 const {attempts,spots,unassigned,players,actions}=S.scout(list);
 const a=S.aggregate(list),opp=list[0].opponent;
 const zones=B.zones(spots);
 return `<section class="opponent-book"><h3>${esc(opp)} · ${list.length} meeting${list.length===1?'':'s'}</h3>
 <p>Our record ${a.record} · We scored ${a.attack} per trip · They scored ${a.defense} per trip</p>
 ${a.gaps?'<p>Incomplete tracking in '+a.gaps+' games. Rates reflect recorded plays only.</p>':''}
 ${statsTable(['Date','Us','Them'],list.map(g=>[g.gameDate,g.finalScore.our,g.finalScore.opponent]))}
 ${players.length?'<h3>Opponent scoring</h3>'+statsTable(['Player','Games credited','Points','FG','3FG'],players):''}
 <p class="field-note">Recorded shots only. ${unassigned} points without a jersey. Unnamed jerseys may change players between games.</p>
 ${actions.length?'<h3>Recorded actions</h3>'+statsTable(['Action','Possessions','Points','Points per possession'],actions)+'<small>One possession can appear in more than one group. Only possessions with a label count here.</small>':''}
 ${spots.length?'<h3>Opponent shot locations · '+spots.length+' of '+attempts+'</h3>'+statsTable(['Zone','FG','Share','Pts / shot'],zones.map(z=>[z.label,z.made+'/'+z.n,z.share,z.pps])):''}
 </section>`;
}
function priorMeetings(g){
 const season=gameLabels.rows?.[g.id]?.season??g.season;
 return S.meetings(S.library(games,gameLabels.rows),{...g,season});
}
function seasonReport(list,state){
 const group=list.filter(g=>g.trackingProgram===list[0]?.trackingProgram);
 if(!group.length)return;
 const a=S.aggregate(group),changes=S.formChange(group);
 const title=state.opponent?'Opponent scout':'Season report';
 const edges=S.recurringEdges(group);
 modal(title,reportBrand(state.team,state.season)+
  (group.length!==list.length?'<p>Only games matching the most recent program are included.</p>':'')+
  '<p>'+esc([state.opponent,state.venue,state.league,state.result].filter(Boolean).join(' · '))+'</p>'+
  (state.opponent?scoutSummary(group):
   '<h3>'+group.length+' games · '+a.record+'</h3>'+
   statsTable(['Points scored per possession','Points allowed per possession','Turnover %','Defensive rebound %'],[[a.attack,a.defense,a.lossRate,a.boards]])+
   '<p>'+a.gaps+' games with gaps · '+a.off+' offensive and '+a.def+' defensive possessions.</p>'+
   (changes.length?'<h3>Last six games with complete tracking</h3>'+statsTable(['Measure','Previous 3','Latest 3'],changes):'')+
   edges.map(x=>'<p>'+esc(x.label)+' · '+x.key+' in '+x.count+' of '+x.total+' comparable games</p>').join('')+
   statsTable(['Date','Opponent','Us','Them'],group.map(g=>[g.gameDate,g.opponent,g.finalScore.our,g.finalScore.opponent])))+
  button('Print / Save PDF','print','primary'));
}

function seasonScreen(){
 const all=S.library(games,gameLabels.rows),s=seasonState;
 const title='<div class="page-heading"><div><span class="eyebrow">Completed games on this device</span><h1>Season dashboard</h1></div>'+button('Organize games','season-labels')+'</div>';
 if(!all.length){$('main').innerHTML='<section class="surface empty"><h1>Season dashboard</h1><p>Finish your first game or restore a backup to see trends here.</p>'+button('Go to games','games','primary')+'</section>';return;}
 const teams=[...new Set(all.map(g=>g.team))];
 if(!teams.includes(s.team))s.team=teams[0];
 const team=all.filter(g=>g.team===s.team);
 const seasons=[...new Set(team.map(g=>g.season))];
 if(!seasons.includes(s.season))s.season=seasons[0];
 const cohort=team.filter(g=>g.season===s.season);
 const programs=[...new Set(cohort.map(g=>g.trackingProgram||''))];
 if(!programs.includes(s.program))s.program=programs[0];
 const pool=cohort.filter(g=>(g.trackingProgram||'')===s.program);
 const opponents=[...new Set(pool.map(g=>g.opponent))].sort();
 if(!opponents.includes(s.opponent))s.opponent='';
 const filters=options('Team','team',teams,s.team)+options('Season','season',seasons,s.season)+(programs.length>1?options('Program','program',programs,s.program):'')+options('Opponent','opponent',opponents,s.opponent,'All opponents')+options('Last games','limit',['3','5','10'],s.limit,'Entire season')+options('Location','venue',S.venues,s.venue,'All locations')+options('Competition','league',S.leagues,s.league,'All games')+options('Result','result',['Win','Loss','Tie'],s.result,'All results');
 const chosen=S.selectGames(pool,s);
 const change=S.formChange(chosen.games);
 const links=chosen.games.length?'<div class="actions"><button class="primary" id="seasonPrint">'+(s.opponent?'Opponent scout':'Season report')+' · PDF</button>'+button('Report branding','appearance')+'</div>':'';
 const analysis=s.opponent&&chosen.games.length?'<details class="surface"><summary>Scouting · '+esc(s.opponent)+'</summary>'+scoutSummary(chosen.games)+'</details>':
  change.length?'<section class="surface"><h3>Last six games with complete tracking</h3>'+statsTable(['Measure','Previous 3','Latest 3'],change)+'</section>':'';
 const report=links+analysis+S.dashboard(chosen.games,chosen.previous,s,{esc,table:statsTable,select:options});
 $('main').innerHTML=title+'<div id="seasonPanel"><div class="season-filters">'+filters+button('Clear','clear-season')+'</div>'+(!s.season?'<p class="field-note">Unlabeled games may span multiple seasons. Use Organize games to separate them.</p>':'')+report+'</div>';
 bindSeason($('seasonPanel').querySelector('[data-intelligence]'),chosen.games,s.program);
 if($('seasonPrint'))$('seasonPrint').onclick=()=>seasonReport(chosen.games,s);
 $('seasonPanel').onchange=e=>{
  const {id,value}=e.target;
  if(['team','season'].includes(id))Object.assign(s,{season:null,player:'',opponent:''});
  s[id]=value;seasonScreen();$(id)?.focus({preventScroll:true});
 };
 for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>{s.tab=b.dataset.view;seasonScreen();document.querySelector('[data-view][aria-pressed=true]')?.focus({preventScroll:true});};
}
function organizeGames(){
 const list=S.library(games,gameLabels.rows);
 if(!list.length)return;
 modal('Organize games','<form id="labelsForm"><p>These labels and exclusions stay on this device. They leave game files and locked results unchanged.</p><label>Game<select id="labelGame">'+list.map((g,i)=>'<option value="'+i+'">'+esc(g.gameDate+' · '+g.team+' vs '+g.opponent+' · '+g.finalScore.our+'–'+g.finalScore.opponent+(g.excluded?' · excluded':''))+'</option>').join('')+'</select></label><div id="labelFields" class="form-grid"></div><button class="primary">Save labels</button></form>');
 const draw=()=>{
  const g=list[$('labelGame').value];
  $('labelFields').innerHTML=seasonFields(g)+'<label class="keep-shot"><input type="checkbox" id="excludeGame" '+(g.excluded?'checked':'')+'>Exclude practice or duplicate game</label>';
 };
 draw();$('labelGame').onchange=draw;
 $('labelsForm').onsubmit=async e=>{
  e.preventDefault();
  const g=list[$('labelGame').value],row={season:$('seasonName').value.trim(),venue:$('gameVenue').value,league:$('gameLeague').value,excluded:$('excludeGame').checked};
  try{
   gameLabels=await putGame({id:'SEASON-LABELS',rows:{...gameLabels.rows,[g.id]:row}},gameLabels.revision||0);
   Object.assign(seasonState,{team:g.team,season:row.season});close();seasonScreen();
  }catch(err){error(err);}
 };
}
const defaultMark=document.querySelector(".brand-mark svg").cloneNode(true);
function applyLook(){
 const name=preferences.school||teamLink?.schoolName||'';
 document.documentElement.dataset.theme=preferences.theme==='Dark'?'dark':'light';
 document.documentElement.style.setProperty('--accent',accents[preferences.accent]||accents.Ocean);
 document.querySelector('.brand-mark').textContent=name?name.trim().split(/\s+/).map(x=>x[0]).join('').slice(0,3).toUpperCase():'CS';
 if(!name)document.querySelector('.brand-mark').replaceChildren(defaultMark);
 if(preferences.logo){
  const img=new Image();img.alt='School logo';img.src=preferences.logo;
  document.querySelector('.brand-mark').replaceChildren(img);
 }
 document.querySelector('.brand small').textContent=name;
}
function appearance(){
 modal('Workspace style','<form id="lookForm"><p>School branding and display preferences for this device</p>'+field('School or program','brandName',preferences.school||teamLink?.schoolName||'','text','maxlength="42"')+field('Default season for new games','brandSeason',preferences.season||'','text','maxlength="60"')+options('School color','accent',Object.keys(accents),preferences.accent)+options('Appearance','theme',['Light','Dark'],preferences.theme)+'<label>School logo · up to 15 MB<input type="file" id="reportLogo" accept="image/*"></label><img id="logoPreview" alt="School logo preview" hidden><p role="status" id="logoStatus"></p><label class="keep-shot"><input type="checkbox" id="removeLogo">Remove logo</label><div class="form-footer"><button class="primary">Save appearance</button></div></form>');
 const form=$('lookForm'),input=$('reportLogo'),preview=$('logoPreview'),status=$('logoStatus'),remove=$('removeLogo'),save=form.querySelector('.primary');
 let logo=preferences.logo||'';
 function showLogo(message){
  preview.hidden=!logo;
  if(logo)preview.src=logo;
  status.textContent=message;
 }
 showLogo('Your logo appears in the header and on reports on this device.');
 input.onchange=async()=>{
  const file=input.files[0];
  if(!file)return;
  input.disabled=remove.disabled=save.disabled=true;
  status.textContent='Preparing logo…';
  try{
   logo=await readLogo(file);
   remove.checked=false;
   showLogo('Preview ready. Tap Save appearance to use this logo.');
  }catch(err){input.value='';showLogo(err.message);}
  finally{input.disabled=remove.disabled=save.disabled=false;}
 };
 remove.onchange=()=>{
  input.value='';
  logo=remove.checked?'':preferences.logo||'';
  showLogo(remove.checked?'Tap Save appearance to remove the logo.':'Saved appearance restored.');
 };
 form.onsubmit=async e=>{
  e.preventDefault();
  if(save.disabled)return;
  input.disabled=remove.disabled=save.disabled=true;
  status.textContent='Saving…';
  try{
   preferences=await putGame({id:'WORKSPACE-STYLE',logo,school:$('brandName').value.trim(),season:$('brandSeason').value.trim(),theme:$('theme').value,accent:$('accent').value},preferences.revision||0);
   applyLook();
   if($('lookForm')===form){close();render();}
  }catch(err){
   input.disabled=remove.disabled=save.disabled=false;
   status.textContent='Appearance was not saved. '+err.message;
  }
 };
}
function tour(step=0){
 const steps=[['Set up your program','Choose your rules, tracking goals and vocabulary. Defaults apply to new games.', 'Program setup','program-setup'],['Prepare for game day','Save the app while connected. Test reopening in airplane mode and keep a backup in Files.','Prepare for offline','prepare'],['Track the game','Choose five to track lineups. Use Quick Entry when you need one-tap scoring.','New game','new'],['Review your season','Finish games to compare trends. Label games by season, location and competition.','Season dashboard','season']];
 const [title,copy,label,action]=steps[step];
 modal(title,'<p>'+copy+'</p><div class="form-footer">'+(step?button('Back','tour','','data-step="'+(step-1)+'"'):'')+button(label,action,'','data-tour="yes"')+(step<3?button('Next','tour','primary','data-step="'+(step+1)+'"'):button('Done','close','primary'))+'</div>','Getting started · '+(step+1)+' of 4');
}
async function initializePractice(){
 if(!practice)return;
 document.body.classList.add('practice-mode');
 document.querySelector('.app-header').insertAdjacentHTML('beforebegin','<div class="training-bar"><strong>Practice mode · separate data</strong>'+button('Exit practice','toggle-practice')+'</div>');
 if(!await getGame('TRAINING-INITIALIZED')){
  await restoreGames(M.trainingGames());
  const marker=await getGame('TRAINING-INITIALIZED');
  if(!marker)await putGame({id:'TRAINING-INITIALIZED'},0);
 }
}
function practiceIntro(){
 if(desk)return '';
 if(!practice)return button('Try practice mode','toggle-practice');
 return '<p>Use fictional teams here. Resume a game to practice tracking, open a final to review a report, or tap Season for sample trends.</p>';
}
function readinessPanel(){return `<section class="surface readiness ${ready?'ready':''}"><div><span class="eyebrow">${ready?'App saved for offline opening':'First-time setup'}</span><h3>${ready?'This browser has the offline app files.':'Prepare this iPad before game day.'}</h3><p>${ready?'Add to Home Screen, then complete the airplane-mode close/reopen test on this iPad. A browser check is not a hardware certification.':'Connect to the internet, prepare the offline files, then install to your Home Screen. Your game data stays on this device.'}</p></div>${button(ready?'Check again':'Prepare for offline','prepare',ready?'':'primary')}</section>`;}
function renderHome(){
 if(desk)document.documentElement.classList.add('integrated');
 quickEntryId=null;keysFor=null;
 const recent=games.find(g=>g.status==='live');
 const resume=recent?button('Resume · '+esc(recent.team)+' vs. '+esc(recent.opponent),'open','mint','data-id="'+esc(recent.id)+'"'):'';
  $('main').innerHTML=`<section class="home-hero"><div><span class="eyebrow">GameDay · ${esc(preferences.school||teamLink?.schoolName||'Courtside')}</span><h1>Game center</h1><p>${games.filter(g=>g.status==='live').length} live · ${games.filter(g=>g.status==='completed').length} completed · Saved on this device</p></div><div class="actions">${desk?.board&&!practice?button('Watch live','watch-feed'):''}${resume}${button('+ New game','new',recent?'':'mint')}</div></section><div class="home-tools actions">${practiceIntro()}${button('Quick tour','tour')}${button('Import file','import')}</div><details class="team-info"><summary>Linked teams · ${esc(teamLink?.schoolName||'Optional setup')}</summary><section class="surface" style="margin-bottom:18px"><span class="eyebrow">CoachSense team names</span><h3>${teamLink?esc(teamLink.schoolName||'Teams linked on this iPad'):'Link your CoachSense teams'}</h3><p class="field-note">${teamLink?teamLink.teams.map(esc).join(' · ')+' · Season '+esc(teamLink.season||'unspecified'):'Import a team-link file from CoachSense to choose the exact team name and avoid result-import mismatches.'}</p><small>Saved copy of your team settings; refresh the link file when CoachSense teams or the season change.</small></section></details>${readinessPanel()}<div class="section-heading"><h2>Saved games</h2><span id="gameCount" role="status" class="muted">${games.length} game${games.length===1?'':'s'}</span></div>${games.length>1?`<div class="library-search"><label>Find a game<input type="search" id="findGame" placeholder="Team, opponent or date"></label>
 <label>Show<select id="gameStatus"><option value="">All games</option><option value="live">In progress</option><option value="completed">Finals</option></select></label>
 <button id="clearGames">Clear filters</button></div>`:''}
 ${games.length?'<div class="game-grid">' +games.map(g=>`<article class="surface game-card"><div><div><h3>${esc(g.team)} vs. ${esc(g.opponent)}</h3><small>${esc(g.gameDate)} · ${esc(g.status==='completed'?'Final '+g.finalScore.our+'–'+g.finalScore.opponent:periodName(g))}</small></div><span class="pill ${g.status==='completed'?'completed':''}">${g.transferLocked?(desk?'LOCKED':'EXPORTED'):g.status==='live'?'LIVE':'FINAL'}</span></div><div class="actions">${desk&&g.transferLocked?'<small id="delivery-'+esc(g.id)+'">'+deliveryLabel(g)+'</small>':''}${button(g.status==='live'?'Resume game':'Open report','open','primary',`data-id="${esc(g.id)}"`)}${button('Delete','delete-game','danger',`data-id="${esc(g.id)}" aria-label="Delete ${esc(g.team)} vs. ${esc(g.opponent)} from this iPad"`)}</div></article>`).join('')+'</div>':`<section class="surface empty"><span class="eyebrow">A clean start</span><h2>Bring your next matchup here.</h2><p>Create a game with rosters, or import a preparation file from CoachSense. ${desk?'Open Track online and keep it open during play.':'Prepare for offline and test reopening in airplane mode.'}</p>${button('Create your first game','new','primary')}</section>`}<details class="surface" style="margin-top:24px"><summary>Game day checklist</summary>${desk?'<p>Open Track online. If Wi-Fi drops, keep this window open. Download a backup each period. After Lock and send, look for Saved to CoachSense.</p>':`<div class="step-grid"><article><b>01 · PREPARE</b><p>Prepare the offline app and add it to your iPad Home Screen while online.</p></article><article><b>02 · TEST</b><p>Create a practice game. In airplane mode, record plays, close and reopen, and check every saved play.</p></article><article><b>03 · KEEP A COPY</b><p>Export a backup each period. After the game, export the locked result and import it into CoachSense.</p></article></div>`}</details><p class="footer-note">GameDay ${M.VERSION} · ${desk?'Live games stay on this device. Only confirmed finals are queued for CoachSense.':'Standalone app. Export the final file and import it into CoachSense.'} Private browsing, clearing website data or deleting the app can remove local records. Keep backups in Files.</p>`;
 if(desk)$('main').querySelector('.team-info')?.remove();
 if(!$('findGame'))return;
 const cards=[...$('main').querySelectorAll('.game-grid .game-card')];
 function filter(){
  const query=$('findGame').value.toLowerCase().trim(),state=$('gameStatus').value;
  let count=0;
  cards.forEach((card,i)=>{
   const g=games[i];
   const match=(!state||state===g.status)&&[g.team,g.opponent,g.gameDate].some(x=>String(x).toLowerCase().includes(query));
   card.hidden=!match;
   if(match)count++;
  });
  $('gameCount').textContent=count?count+' of '+games.length+' games':'No games match';
 }
 $('findGame').oninput=$('gameStatus').onchange=filter;
 $('clearGames').onclick=()=>{$('findGame').value=$('gameStatus').value='';filter();};
}

function eventLabel(event){const names={...Object.fromEntries(M.TAGS),foulRetained:'Foul · keeps ball',foulFreeThrows:'Foul → FTs',freeThrows:'Free throws',ftMade:'FT made',ftMiss:'FT missed',made1:'Scored 1',made2:'Made 2',made3:'Made 3',turnoverCommitted:'Lost ball',turnoverForced:'Forced turnover',andOne:'And-one',miss2:'Missed 2',miss3:'Missed 3'};return(event.type==='defenseBreakdown'?'Defense: '+event.label:event.type==='customTag'?event.label:names[event.type]||event.type)+(event.jersey?' '+C.playerLabel(current,event.playerSide||'us',event.jersey):'');}
function draftDescription(d){return(d.playEvents||[]).map(eventLabel).concat(d.transition?['Transition']:[],d.rightHandDrive?['Right-hand drive']:[]).join(' → ')||'No tags yet · half court';}
function possessionBar(g){const d=g.draft,hasEvents=d.playEvents.length||d.situations?.length||d.transition||d.rightHandDrive,last=M.activeLog(g).at(-1),showLast=!hasEvents&&last,item=showLast?last:d,ft=M.freeThrowSummary(item),side=item.teamSide==='offense'?'Offense':'Defense',chips=(item.playEvents||[]).map(e=>`<span class="possession-chip ${e.type==='ftMade'?'made':e.type==='ftMiss'?'missed':''}">${esc(eventLabel(e))}</span>`).concat(item.transition?['<span class="possession-chip">Transition</span>']:[],item.rightHandDrive?['<span class="possession-chip">Right-hand drive</span>']:[]);return `<section id="currentPossessionBar" class="possession-bar" role="status" aria-live="polite"><div><strong>${showLast?esc(possessionOutcome(item)):'Current possession · '+side}</strong><b>${showLast?item.points+' point'+(item.points===1?'':'s'):M.hasFreeThrows(d)?ft.points+' point'+(ft.points===1?'':'s')+' pending':'In progress'}</b></div><div class="possession-chips">${chips.concat((item.situations||[]).map(t=>'<span class="possession-chip">'+esc(t)+'</span>')).join('')||'<small>No tags yet. Tap what mattered, then the outcome.</small>'}</div><small>${showLast?'Now tracking '+(d.teamSide==='offense'?'our offense':'our defense')+'.':ft.attempted?ft.made+'/'+ft.attempted+' free throws made. Finish only when the possession is over.':'Each tap stays with this possession. Undo tag removes the last selection.'}</small></section>`;}
function freeThrowControls(g){const d=g.draft,ft=M.freeThrowSummary(d),repeat=M.previousFTShooter(g),attrs=repeat?'data-repeat="'+esc(repeat)+'"':'',bonusPending=!ft.attempted&&d.playEvents.some(e=>e.type==='andOne');if(!M.hasFreeThrows(d))return `<div class="free-throw-entry">${d.teamSide==='defense'&&!liveBoard(g)?button('Steal + turnover','our-steal','mint'):''}${[2,3].map(n=>button('AND 1 · Made '+n,'and-one','mint','data-points="'+n+'"')).join('')}${button('Foul → keeps ball','foul-retained')}${button('Foul → FTs','foul-fts')}${button('Free throws','ft-start')}${button('Technical foul','technical')}</div>`;return `<section class="free-throw-panel"><div class="section-heading"><h3>Free throws · ${ft.made}/${ft.attempted}</h3><strong>${ft.points} points pending</strong></div>${bonusPending?'<p class="bonus-step">And-one · Basket recorded. Tap FT made or FT missed, then end the possession.</p>':''}<div class="free-throw-buttons">${button((repeat?'#'+esc(repeat)+' · ':'')+'FT made','ft-made','mint',attrs)}${button((repeat?'#'+esc(repeat)+' · ':'')+'FT missed','ft-missed','',attrs)}${repeat?button('Different shooter','ft-change'):''}</div>${ftBoard(g)?'<p class="field-note">Another shot? Tap FT made or FT missed above. Last shot? Choose who got the ball.</p>'+boardBar(g,true):''}<div class="actions">${button('Foul → keeps ball','foul-retained')}${button('Another foul → FTs','foul-fts')}${button('Technical foul','technical')}</div><details ${d.playEvents.at(-1)?.type==='offensiveRebound'||d.playEvents.at(-1)?.rebound==='dead'?'open':''} ${bonusPending?'hidden':''}><summary>Basket / putback or missed shot</summary><div class="actions">${button('Missed shot','ft-miss')}${button('+ Made 2','ft-basket','', 'data-points="2"')}${button('+ Made 3','ft-basket','', 'data-points="3"')}</div><small>Add the basket for an and-one, or a putback after a missed FT. Use Undo tag for an accidental tap.</small></details><div class="outcomes ft-outcomes">${button((ftBoard(g)?'End without rebound · ':'End possession · ')+ft.points+' point'+(ft.points===1?'':'s'),'ft-finish','primary',!ft.attempted?'disabled':'')}${button(d.teamSide==='offense'?'Turnover':'Forced turnover','turnover','danger',ft.points?'disabled':'')}</div></section>`;}

function alertTone(h){
 return h.rank>=80?'Critical':h.rank>=70||h.rank===64?'Watch':h.rank>=55&&h.rank!==58&&h.rank!==59?'Opportunity':'Positive';
}
function alertText(h){
 const kind=h.key.split(':')[0];
 const title=h.title.replace(/\btrips\b/g,'possessions').replace(/\bPPP\b/g,'points per possession');
 if(kind==='kill')return title.split(' · ').at(-1);
 if(kind==='ftMiss')return 'We missed '+title.split(' ')[0]+' free throws in a row';
 if(kind==='periodLoss')return 'We had '+title.replace(/^1 turnovers/,'1 turnover');
 if(kind==='boards')return 'Opponent grabbed '+title.replace(' allowed in 5 possessions',' in their last 5 possessions').replace(/^1 offensive rebounds/,'1 offensive rebound');
 if(kind==='losses')return (/^\d+ turnovers/.test(title)?'We had ':'Our ')+title.replace(/in 5 (team )?possessions/,'in our last 5 possessions').replace('1 turnovers','1 turnover');
 if(kind==='dry')return 'We had '+title.replace('empty offensive possessions','straight possessions without scoring');
 if(kind==='efficiency'&&h.evidence)return h.evidence.replace('in that stretch','in their last 10 possessions');
 if(kind==='run')return title.replace(/ · (\d+)–0 run$/, ' scored $1 straight points');
 return title;
}
function coachingCard(h,controls=false){
 const tone=alertTone(h),id='data-id="'+esc(h.id)+'"';
 const kind=h.key.split(':')[0];
 const label=kind==='foul'?'Foul trouble':kind==='check'?'Follow-up':tone==='Positive'?'Keep doing':tone==='Opportunity'?'Opportunity':'Watch now';
 const evidence=A.mode(current)!=='facts'&&kind!=='efficiency'&&h.evidence;
 const tip=A.mode(current)==='suggestions'&&h.tip;
 return `<article class="coach-card tone-${tone}"><small>${label}</small><strong>${esc(alertText(h))}</strong>
 ${controls&&tip?'<p>'+esc(tip)+'</p>':''}
 ${controls&&evidence?'<details><summary>Why this alert?</summary><p>'+esc(evidence)+'</p></details>':''}
 ${controls?'<div class="actions">'+(kind==='check'?'':button('Addressed','alert-address','',id))+button('Dismiss','alert-dismiss','quiet',id)+'</div>':''}</article>`;
}
function courtsideCards(g){
 const {edges,players,swing,stretch,support=[]}=B.courtside(g);
 const cards=[];
 const card=(title,body,tone='')=>cards.push(`<div class="${tone}"><small>${esc(title)}</small><b>${esc(body)}</b></div>`);
 const names=(side,js)=>js.slice(0,2).map(j=>C.playerLabel(g,side==='offense'?'us':'opponent',j)).join(' & ')+(js.length>2?' + '+(js.length-2)+' more':'');
 for(const x of edges)card((x.diff>0?'Our edge':'Their edge')+' · '+signedMargin(x.diff)+' pts',x.label+' · Us '+x.us+' – '+x.them+' them',x.diff>0?'gain':'loss');
 if(swing){
  const {side,recent:r,prior:p,impact}=swing,off=side==='offense';
  const metric=off?'losses':'empty';
  card('What changed · previous 5 → last 5', (off?'Scored ':'Allowed ')+p.points+' → '+r.points+' pts · '+(off?'Turnovers ':'Stops ')+p[metric]+' → '+r[metric],impact>0?'gain':'loss');
 }
 for(const {side,top,unknown,n} of players){
  const note=top.length===1&&n===5?' · '+top[0].last+' in last 5 trips':'';
  card((side==='offense'?g.team:g.opponent)+' · credited scoring'+(unknown?' · '+unknown+' pts unassigned':''),names(side,top.map(r=>r.jersey))+' · '+top[0].points+' pts'+(top.length>1?' each':'')+note);
 }
 if(stretch){
  const {unit,off,def,points,allowed,stops,losses}=stretch;
  card('Last '+(off+def)+' trips · '+unit.map(j=>'#'+j).join(' '),'Us '+points+' – '+allowed+' them · '+stops+'/'+def+' stops · '+losses+' TO');
 }
 for(const {leaders,key,value} of support)card('Our credited '+({boards:'rebounds',assist:'assists',steal:'steals',block:'blocks'})[key],names('offense',leaders)+' · '+value+(leaders.length>1?' each':''));
 return cards.length?'<div class="court-cards">'+cards.join('')+'</div>':'';
}
function benchDashboard(g,half=false,checkpointId=null){
 const {total,baseline,gap,games:count,periods,flow,shifts}=B.benchRead(g,games,half);
 const since=checkpointId?B.sinceTimeout(g,checkpointId):null;
 const rate=(n,d)=>d?(n/d).toFixed(2):'—';
 const cards=[['Scored / trip','points','off'],['Allowed / trip','allowed','def'],['Turnover %','losses','off'],['Stop %','stops','def']];
 const metrics=cards.map(([label,key,den])=>{
  const value=t=>label.endsWith('%')?(t[den]?Math.round(100*t[key]/t[den])+'%':'—'):rate(t[key],t[den]);
  const compare=baseline&&total[den]>=5;
  return `<div><small>${label}</small><strong>${value(total)}</strong>
   <small>${compare?'Season '+value(baseline):total[den]+' trips'}</small></div>`;
 }).join('');
 const rows=flow.filter(x=>x.recent.n).map(({side,recent:r,prior})=>{
  const us=side==='offense';
  const change=prior?(r.points-prior.points)*(us?1:-1):0;
  return `<div class="bench-row"><b>${us?'Scored':'Allowed'}</b>
   <strong class="${change>0?'better':change<0?'worse':''}">${prior?prior.points+' → ':''}${r.points} pts</strong>
   <span>${r.n} trips · ${us?r.losses+' TO':r.empty+' stops'}</span></div>`;
 }).join('');
 const live=A.snapshot(g).live;
 const highlights=A.priorities(live).filter(h=>!h.key.startsWith('swing:')).slice(0,2);
 const foul=live.find(h=>h.key.startsWith('foul:offense:'));
 if(foul&&!highlights.includes(foul))highlights.unshift(foul);
 highlights.length=Math.min(2,highlights.length);
 const focus=highlights.filter(h=>!h.key.startsWith('swing:')).map(h=>`<div class="bench-note"><b>${alertTone(h)}</b> ${esc(alertText(h))}</div>`).join('');
 const change=periods.map(t=>`<div class="bench-row"><b>${t.label}</b><strong>${t.points} – ${t.allowed}</strong><span>${t.losses} TO${t.def?' · '+t.stops+'/'+t.def+' stops':''}</span></div>`).join('');
 return `<section class="bench-read" aria-label="Courtside snapshot">
  ${focus?'<h3>Watch for</h3>'+focus:''}
  ${courtsideCards(g)}
  <div class="bench-metrics">${metrics}</div>
  ${baseline&&Math.max(total.off,total.def)>=5?`<small>Season · ${count} completed games · ${baseline.off} offensive and ${baseline.def} defensive possessions</small>`:''}
  ${since&&!since.gap?`<p><b>Since last timeout report</b> · Us ${since.us} – ${since.them} them · ${since.losses} TO${since.theirs?' · '+since.stops+'/'+since.theirs+' stops':''}</p>`:''}
  ${gap?'<small>Some plays are missing. Recent stats start when tracking resumed. Season comparisons are paused.</small>':''}
  ${change?'<h3>First half · us vs them</h3>'+change:''}
  ${rows?'<h3>'+(shifts.length?'Previous 5 possessions compared with the last 5':'Recent possessions')+(gap?' since gap':'')+'</h3>'+rows:''}
  <small>Scoring categories can overlap. Rates use completed possessions. Score corrections are excluded. Timeout scoring includes technical free throws.</small>
 </section>`;
}
function showAlerts(){
 const {live,history}=A.snapshot(current);
 // One scoring run can trigger several rules. Give a different issue
 // the other visible slot and keep every occurrence available below.
 const top=A.alertHighlights(live),others=live.filter(h=>!top.includes(h));
 const past=history.filter(h=>!h.open||h.addressed||h.dismissed).reverse();
 const list=past.map(h=>{
  const c=h.addressed&&A.comparison(current,h);
  const status=h.addressed?'Addressed':h.dismissed?'Dismissed':'Ended';
  const progress=c?`<p>${esc(c.label)} · ${c.a} in the previous 5 possessions. ${c.n===5?c.b+' in the next 5.':'Tracking the next 5 ('+c.n+' of 5).'}</p>`:'';
  return `<li><small>${esc(periodName({...current,period:h.period}))} · ${status}</small><br>${esc(alertText(h))}${progress}</li>`;
 }).join('');
 modal('Alerts',`<div class="alert-inbox">
 ${live.length?top.map(h=>coachingCard(h,true)).join(''):'<p>No active alerts. Keep tracking.</p>'}
 ${others.length?'<details class="coach-fold"><summary>More alerts ('+others.length+')</summary>'+others.map(h=>coachingCard(h,true)).join('')+'</details>':''}
 ${list?'<details class="coach-fold"><summary>History ('+past.length+')</summary><ol class="coach-history">'+list+'</ol></details>':''}
 <div class="actions">${button('Alert settings','alert-settings')}${button('Back to game','close','primary')}</div>
 </div>`,periodName(current));
 $('modal').scrollTop=0;
}
function boardStore(g){
 return boardPreferences(desk?.boardScope||[practice?'practice':'local',g?.trackingProgram||programKey()],g?.id,desk?.boardDefaults);
}
A.boardReader(g=>boardStore(g).read());
function customize(view='live',saved=()=>{}){
 editBoard(boardStore(current),{view,legacy:current?.alertSettings,saved:()=>{
  if(current)renderLive();
  saved();
  toast('Coach Board saved');
 }});
}
let alertTimer;
const announced=new Set();
function announceAlert(){
 const unread=current?.status==='live'&&!liveBoard(current)&&Array.isArray(current.alertHistory)?
  current.alertHistory.filter(a=>a?.open&&!a.read&&!a.dismissed&&!a.addressed).sort((a,b)=>b.rank-a.rank||b.created-a.created):[];
 const old=$('coachFlash');
 const updated=unread.find(a=>a.id===old?.dataset.alertId&&delivery(boardStore(current).read(),a,current)==='popup');
 if(updated&&old)old.innerHTML=coachingCard(updated);
 if(old&&!unread.some(a=>a.id===old.dataset.alertId))old.remove();
 if($('modal').open||current?.pendingCredit||current?.pendingShotCredit)return;
 const config=boardStore(current).read();
 const h=unread.find(a=>!announced.has(a.id)&&delivery(config,a,current)==='popup');
 if(!h)return;
 for(const item of unread)announced.add(item.id);
 clearTimeout(alertTimer);
 $('coachFlash')?.remove();
 const flash=document.createElement('aside');
 flash.id='coachFlash';
 flash.dataset.alertId=h.id;
 flash.setAttribute('role','status');
 flash.innerHTML=coachingCard(h);
 document.body.append(flash);
 alertTimer=setTimeout(()=>flash.remove(),6500);
}
$('modal').addEventListener('close',()=>{if(current)announceAlert();});

function stopProgress(g,a){
 const stops=a.intelligence.kills.currentStops;
 if(liveBoard(g)&&g.possessions.at(-1)?.teamSide==='defense')return '<small>Rebound pending</small>';
 const goal=A.settings(g).kill||3,remaining=goal-stops%goal;
 const text=stops&&remaining===goal?'Kill · '+stops+' stops':remaining===1?'1 stop to a kill':stops===1?'1 stop':stops+' straight stops';
 return '<small>'+esc(g.program?.kill?text.replace(/kill/i,()=>g.program.kill):text)+'</small>';
}
let quickEntryId=null,quickUndo=null;
function keyControl(g){
 const enabled=keysFor===g.id;
 const undo=quickUndo?.after===g?button('Undo '+esc(quickUndo.label),'undo-quick','mint'):'';
 return `<div class="key-control">${button(enabled?'Keys on':'Enable keys','enable-keys',enabled?'active':'','aria-pressed="'+enabled+'"')}
 <span>${enabled?'2 / 3 make · J / K miss 2 / 3 · T turnover':g.lineup?.length===5?'No shot chart · Tap a jersey after our shot or turnover.':'Tap Choose five to credit our players. Quick Entry skips the shot chart.'}</span>${undo}</div>`;
}
function lastPlayerRow(g){
 if(liveBoard(g))return '';
 const slot=M.quickPlayerSlot(g);
 if(!slot)return '';
 const picks=[...slot.five].sort(jerseyOrder).map(j=>button('#'+esc(j),'quick-player','',
  'data-pid="'+esc(slot.id)+'" data-rev="'+g.revision+'" data-j="'+esc(j)+'"')).join('');
 return '<div class="quick-player"><strong>'+slot.label+' · Who?</strong>'+picks+'</div>';
}
function quickButtons(g){
 const labels={made2:'Made 2',made3:'Made 3',miss2:'Miss 2',miss3:'Miss 3',turnover:g.draft.teamSide==='defense'?'Forced TO':'Turnover'};
 return '<div class="outcomes fast-entry">'+Object.entries(labels).map(([key,label])=>
  button(label,'quick-outcome',key==='turnover'?'danger':'','data-result="'+key+'" data-draft="'+esc(g.draft.id)+'"')).join('')+'</div>';
}
function flowRead(g,compact=false){
 const pending=liveBoard(g)&&g.possessions.at(-1)?.possessionId===current?.possessions.at(-1)?.possessionId;
 const rows=B.gameFlow(pending?{...g,possessions:g.possessions.slice(0,-1)}:g);
 if(!rows.some(x=>x.recent.n))return '';
 if(compact){
  const lanes=rows.map(({side,series,recent})=>{
   const us=side==='offense';
   const cells=series.map(points=>`<b class="${(points>0)===us?'won':'lost'}">${esc(points)}</b>`).join('');
   return `<span class="trip-lane"><span>${us?'Us':'Them'}</span>${'<b>–</b>'.repeat(5-series.length)}${cells}<span>${series.length?recent.points+' pts':'—'}</span></span>`;
  });
  return button('<span class="trip-title">Last 5 trips <br>per side</span><span>'+lanes.join('')+'</span><span>Details ›</span>','flow','flow-link trip-grid','title="Points per possession, newest on the right"');
 }
 const lines=[];
 for(const {side,recent,prior} of rows){
  if(!recent.n)continue;
  const name=side==='offense'?g.team:g.opponent;
  for(const [label,r] of [['Last '+recent.n,recent],['Prior 5',prior]])if(r)
   lines.push([name,label,r.points,r.empty,r.losses,r.second]);
 }
 const reads=rows.filter(r=>r.prior).map(r=>'<p><strong>'+esc(r.side==='offense'?g.team:g.opponent)+'</strong> · '+esc(B.flowChange(r))+'</p>').join('');
 return '<h3>What changed?</h3>'+reads+statsTable(['Team','Trips','Pts','Empty','TO','2nd chance pts'],lines)+
 '<p class="field-note">Completed possessions only. Each side compares its last five trips with the five before them. Counts restart after an open tracking gap. Second chances use recorded offensive rebounds.</p>';
}
let keysFor=null;
document.addEventListener('keydown',event=>{
 const g=current;
 if(!g||keysFor!==g.id||quickEntryId!==g.id||g.status!=='live'||g.transferLocked||busy||
    press||document.hidden||document.querySelector('dialog[open]')||liveBoard(g)||ftBoard(g)||M.hasFreeThrows(g.draft)||
    g.pendingCredit||g.pendingShotCredit||!$('storageError').hidden||
    event.target.closest?.('input,textarea,select,[contenteditable]'))return;
 const result=B.quickKey(event);
 if(!result)return;
 const target=[...document.querySelectorAll('.fast-entry button')].find(b=>b.dataset.result===result&&b.dataset.draft===g.draft.id);
 if(!target||target.disabled)return;
 event.preventDefault();
 target.click();
});

function cardsFor(g,view,pending,checkpoint){
 const config=boardStore(current).read();
 const active=pending||view==='half'?[]:A.snapshot(g).live;
 const data=boardFacts(g,view,pending,checkpoint);
 const flags=highlightCards(data,active,alertText);
 const half=g.gameFormat==='Halves'?1:2;
 const label=view==='half'?'First half'+(g.period<=half?' so far':''):view==='timeout'?'Timeout view · game to date':'Game to date';
 return '<small class="cb-period">'+label+' · Tap a card for details</small>'+
  (pending?'<p>Rebound pending. Showing completed plays.</p>':'')+
  (g.trackingGaps?.some(x=>!x.resolved)?'<p>Some plays are missing. These totals include recorded plays only.</p>':'')+
  boardGrid(config[view],data,flags);
}
function bindBoard(view,draw){
 const root=$('modalBody');
 for(const b of root.querySelectorAll('[data-board-view]'))b.onclick=()=>draw(b.dataset.boardView);
 const edit=root.querySelector('[data-board-edit]');
 if(edit)edit.onclick=()=>customize(view,()=>draw(view));
}
function showPulse(scope='recent',side='offense',expanded=false,view='live'){
 const g=current,pending=liveBoard(g);
 const {trips,teams,afterGap}=B.pulseWindow(g,scope,pending);
 const names=[g.team,g.opponent].map(esc);
 const choices=(key,options,value)=>'<div class="pulse-options">'+options.map(([id,label])=>
  '<button type="button" data-'+key+'="'+id+'" aria-pressed="'+(id===value)+'">'+label+'</button>').join('')+'</div>';
 const events=shootingAttempts(trips,side),shots=plottedShots(events);
 const [fg,two,three,ft]=shootingSplits(events);
 const counts=teams.map((t,i)=>`<article><b>${names[i]}</b><div>${t.points} points</div>
 <small>${t.n} possessions · ${t.turnovers} turnovers</small></article>`).join('');
 const since=!pending&&scope==='recent'?B.sinceTimeout(g):null;
 modal('Coach Board',`<div class="pulse">
 ${boardTools(view)}<div id="compareFive"></div>${cardsFor(g,view,pending)}
 <div class="coach-tools">${button('Quick Stats','quick')}${button('Timeout report','report','primary')}${button('Analytics','analytics')}</div>
 <details class="coach-fold play-detail" ${expanded?'open':''}><summary>Recent plays &amp; shot chart</summary>
 ${choices('window',[['recent','Last 10'],['period',esc(periodName(g))],['all',afterGap?'Since gap':'All plays']],scope)}
 ${since&&!since.gap?'<p>Since timeout · '+names[0]+' '+since.us+' – '+since.them+' '+names[1]+'</p>':''}
 <p class="field-note">Completed possessions from both teams. Excludes technical free throws and score corrections.${afterGap?' Starts after the latest gap.':''}</p>
 ${trips.length?`<div class="pulse-grid"><div>
 <div class="pulse-comparison">${counts}</div>
 <h3>Latest plays</h3>${trips.slice(-5).reverse().map(t=>`<div class="pulse-play"><small>${esc(periodName({...g,period:t.period}))}</small><span>${names[t.teamSide==='offense'?0:1]}</span><b>${t.turnover||t.forcedTurnover?'TO':t.points+' pts'}</b></div>`).join('')}</div>
 <div>${choices('shooting',[['offense',names[0]],['defense',names[1]]],side)}
 <div class="pulse-splits">${[fg,two,three,ft].map(s=>`<div>${s.label}<b>${s.made}/${s.total}</b>${s.pct}</div>`).join('')}</div>
 ${court(shots)}
 <p class="field-note">● Make &nbsp; × Miss · ${shots.length} of ${fg.total} field goal attempts located.</p></div></div>`:'<p>No completed trips in this window.</p>'}
 </details><button type="button" class="primary" data-close>Back to game</button></div>`,'CoachSense · Courtside');
 const body=$('modalBody');
 const log=M.activeLog(g);
 bestFivePanel($('compareFive'),trackerFives(pending?log.slice(0,-1):log),{tracker:true,five:g.lineup||[],roster:g.ourRoster||[]});
 $('modal').returnToBoard=()=>showPulse(scope,side,expanded,view);
 bindBoard(view,next=>showPulse(scope,side,false,next));
 if(!expanded)$('modal').scrollTop=0;
 // Keep keyboard focus and the scroll position when switching teams on a phone.
 for(const btn of body.querySelectorAll('[data-window],[data-shooting]'))btn.onclick=()=>{
  const filter=btn.dataset.window?'window':'shooting';
  showPulse(btn.dataset.window||scope,btn.dataset.shooting||side,true,view);
  body.querySelector('[data-'+filter+'][aria-pressed=true]').focus({preventScroll:true});
 };
}
// A local display aid only. Never derive possession stats from the timer.
let timerGame,timerPeriod,timerLeft=0,timerEnd=0,timerTick;
function resetTimer(){
 clearInterval(timerTick);timerEnd=0;
 timerGame=current?.id;timerPeriod=current?.period;
 timerLeft=(P.clean(current?.program).clock||30)*1000;
 paintTimer();
}
function paintTimer(){
 if(timerEnd){
  timerLeft=Math.max(0,timerEnd-performance.now());
  if(!timerLeft){timerEnd=0;clearInterval(timerTick);}
 }
 if(!$('timerCount'))return;
 $('timerCount').textContent=timerLeft?String(Math.ceil(timerLeft/1000)):'Expired';
 $('timerCount').classList.toggle('urgent',timerLeft<=5000);
 $('timerStart').textContent=timerEnd?'Pause':'Start';
 $('timerStart').disabled=!timerLeft;
}
function clockBar(g){
 return '<div class="timer-bar"><b>Play clock <output id="timerCount"></output></b>'+button('Start','timer-start','','id="timerStart"')+button('Reset '+(P.clean(g.program).clock||30),'timer-reset')+'</div>';
}
function arrowControls(g){
 const arrow=(side,name,path)=>button(
  '<svg aria-hidden="true" viewBox="0 0 40 24"><path d="'+path+'"/></svg>',
  'live-arrow','','data-side="'+side+'" aria-label="Possession arrow for '+esc(name)+'" aria-pressed="'+(g.arrow===side)+'"');
 return `<div class="jump-arrow" role="group" aria-label="Alternating possession">
  <span>Possession arrow</span>
  ${arrow('our',g.team,'M1 12 16 0v7h23v10H16v7Z')}
  ${arrow('opponent',g.opponent,'M39 12 24 0v7H1v10h23v7Z')}</div>`;
}
function teamRole(g){
 if(liveBoard(g))return '<b>Waiting for rebound</b>';
 const attack=g.draft.teamSide==='offense';
 const icon=attack
  ? '<circle cx="20" cy="20" r="17"/><path d="M3 20h34M20 3v34M8 8q15 12 0 24M32 8q-15 12 0 24"/>'
  : '<path d="M20 3Q28 8 35 8v10q0 12-15 19Q5 30 5 18V8Q12 8 20 3Z"/><path d="M13 20l5 5 10-11"/>';
 return `<div class="team-role" role="status" aria-atomic="true">
  <svg aria-hidden="true" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round">${icon}</svg>
  <span class="role-team">${esc(g.team)}</span>
  <b class="ball-role">${attack?'Offense':'Defense'}</b>
 </div>`;
}
function scoreboard(g,a,score,live){
 const totals=g.finalScore||score;
 function team(name,stats,points){
  return `<div class="score-team"><small>${esc(name)}</small><strong>${points}</strong>
   <p>${stats.possessions} possessions · ${stats.ppp==null?'—':stats.ppp.toFixed(2)} points per possession</p></div>`;
 }
 return `<section class="scoreboard" aria-label="Scoreboard">
  ${team(g.team,a.offense,totals.our)}
  <div class="period">${g.status==='completed'?'FINAL':esc(periodName(g))}${live?arrowControls(g)+stopProgress(g,a)+foulStatus(g):''}</div>
  ${team(g.opponent,a.defense,totals.opponent)}</section>`;
}
function renderLive(){const g=current,alertState=A.snapshot(g),{analytics:a,score}=M.totals(g),review=g.status==='live'&&!g.transferLocked?null:M.gameReport(g,{context:false}).review,d=g.draft,live=g.status==='live'&&!g.transferLocked,roster=d.teamSide==='offense'?g.ourRoster:g.opponentRoster; $('main').innerHTML=`<div class="live-heading ${live?'courtside':''}"><div><span class="eyebrow">${g.status==='live'?'Live game':'Game complete'} · ${esc(g.gameDate)}</span><h1>${esc(g.team)} vs. ${esc(g.opponent)}</h1><span class="save-status"><i class="save-dot"></i>Saved on this device${g.transferLocked?' · result exported and locked':''}</span></div><div class="actions">${desk?.board&&!practice&&live?button(feed?.label||'Share live','share-feed','','id="feedLabel"'):''}${live?button('Coach','pulse','pulse-button')+(lastPeriod(g)?button('Finish game','finish-now','mint'):'')+button('Game settings','game-more'):button('Analytics','analytics','pulse-button')+button('Quick Stats','quick')+button('Game report','report','primary')}</div></div>${!ready&&!desk?'<aside class="note-box">Offline opening unverified · Go to Games → Prepare for offline before disconnecting.</aside>':''}
 ${scoreboard(g,a,score,live)}${live&&g.showPlayClock?clockBar(g):''}
 ${live?`<section class="surface tracker" data-ball="${d.teamSide}">
 ${boardBar(g)}
 <div class="tracker-heading">
  <div class="role-strip" data-role="${liveBoard(g)?'pending':d.teamSide}">
   ${teamRole(g)}
   ${liveBoard(g)?'':button('Switch sides','side','','data-side="'+(d.teamSide==='offense'?'defense':'offense')+'"')}
  </div>
  <div class="side-switch" role="group" aria-label="Tracker tools">
   ${button('Quick Entry'+(quickEntryId===g.id?' ON':''),'quick-entry',quickEntryId===g.id?'active':'','aria-pressed="'+(quickEntryId===g.id)+'"')}${button('Alerts'+(!liveBoard(g)&&alertState.unread?' · '+alertState.unread:''),'alerts')}
   <button type="button" data-help-topic="tracking">Help</button>
  </div>
 </div>
 ${quickEntryId===g.id?'':reviewLink(g)+liveExtra(g)}
 ${!M.hasFreeThrows(d)?quickEntryId===g.id?quickButtons(g):`<div class="outcomes ${B.config(g).chart&&B.config(g).fast?'auto-value':''}">${B.config(g).chart&&B.config(g).fast?button('Make','make')+button('Miss','points','','data-points="0"')+button('1 pt','points','','data-points="1"'):[0,1,2,3].map(n=>button(n===1?'1 pt':n?String(n):simpleZero(g)?'No score':'0 / Miss','points','',`data-points="${n}"`)).join('')}${button(d.teamSide==='offense'?'Turnover':'Forced turnover','turnover','danger')}</div>`: ''}${quickEntryId===g.id?(!M.hasFreeThrows(d)?lastPlayerRow(g):'')+liveExtra(g)+reviewLink(g):''}
 ${freeThrowControls(g)}
 ${quickEntryId===g.id?keyControl(g):''}
 ${unitBar(g)}
 <div class="tracking-tags">${liveTags(g).map((t,i)=>{if(t.type==='rightHandDrive'&&d.teamSide!=='defense')return '';const count=t.type==='paintTouch'?d.playEvents.filter(e=>e.type==='paintTouch').length:t.type==='offensiveRebound'?d.offensiveRebounds:0,active=count>0||d[t.type]===true||d.playEvents.some(e=>e.type===t.type&&(t.type!=='customTag'||e.label===t.label));return button(esc(t.label)+(count?' ×'+count:active?' ✓':''),'tag',active?'active':'',`data-index="${i}" data-tag-key="${esc(t.type+':'+t.label)}" data-tone="${t.color||''}" aria-pressed="${active}"`);}).join('')||'<p class="muted">Points-only tracking. Choose an outcome below.</p>'}</div>
 ${liveBoard(g)?"":flowRead(g,true)}${possessionBar(g)}${B.config(g).situations?'<div class="actions">'+B.contexts.map(label=>button(label,'situation',d.situations?.includes(label)?'active':'','data-label="'+label+'"')).join('')+'</div>':''}<div class="live-bottom"><div class="actions">${button('Missed something?','missed','recovery-button')}${button('Undo tag','undo-tag')}${quickUndo?.after===g&&quickEntryId===g.id?'':quickUndo?.after===g?button('Undo '+esc(quickUndo.label),'undo-quick','mint'):button('Undo possession','undo-possession')}</div></div></section>`:`<section class="surface"><h3>${g.transferLocked?'Exported result · locked copy':'The game is saved.'}</h3><p class="field-note">${g.transferLocked?'Import the exported result in CoachSense. Make later corrections there. You can still view reports and export backups here.':'Open the report to review strengths and concerns, or correct a saved possession before exporting.'}</p><div class="actions">${button('Open game report','report','primary')}${desk?'<span id="finalControl">'+finalControl(g)+'</span>':''}${!g.transferLocked?button('Export final result & lock','export-result','mint'):button('Download result again','export-result')}${button('Backup game','backup')}</div></section>`}${qualityNotice(M.trackingQuality(g),!g.transferLocked)}${live&&!g.objectives?.length&&!g.objectiveEvents?.length?button('+ Add game objectives','objectives','compact-goals'):`<section class="surface game-plan-panel"><div class="section-heading"><div><span class="eyebrow">Tonight’s game plan</span><h3>Objectives to track</h3><button type="button" class="quiet help-link" data-help-topic="objectives">How objectives work</button></div>${button((g.objectives||[]).some(o=>o.active!==false)?'Edit objectives':'+ Add objectives','objectives')}</div>${objectiveCards(g,live,true)}${live&&(g.objectiveEvents||[]).some(e=>!e.voided)?button('Undo last objective tap','objective-undo','quiet'):''}</section>`}${!live&&review.playerAlerts.length?'<div class="alert-strip">'+review.playerAlerts.map(p=>'<p>'+esc(p.text)+'</p>').join('')+'</div>':''}<nav class="game-action-bar" aria-label="Game actions">${button('Possessions','review')}${button('Scouting & rosters','scout')}${live?'':button('Game settings','game-more')}</nav><p class="footer-note">${a.intelligence.kills.total} defensive kills · ${a.intelligence.kills.currentStops} consecutive stops now · longest ${a.intelligence.kills.longestStops}.</p>`;}
function guide(){modal('Set up your iPad, one step at a time',`<ol class="guide-steps"><li><strong>Open this link in Safari while online.</strong><p>${location.hostname.endsWith("chatgpt.site")?"Sign in with the same ChatGPT account that owns this private app if asked. This does not sign you into Google or move game data.":"This app saves games in this browser. Open the same Home Screen icon each time; importing a backup is required when changing app addresses."}</p></li><li><strong>Tap Prepare for offline.</strong><p>Wait until the app confirms that the app files and local database are available. If it reports a failure, stop and resolve it before using this for a game.</p></li><li><strong>Add it to your Home Screen.</strong><p>Safari → Share → Add to Home Screen. Open the new icon and prepare again there. Safari and Home Screen storage can behave differently.</p></li><li><strong>Set up a test game.</strong><p>Create a game manually, or import a CoachSense preparation JSON file with rosters and scouting. Files already on the iPad can be imported offline.</p></li><li><strong>Run the airplane-mode test.</strong><p>Turn Wi-Fi and cellular off. Record possessions, repeated paint touches, rebounds, reports and period changes. Background, lock/unlock, close and reopen from the Home Screen. Confirm that all plays and the unfinished possession are still there.</p></li><li><strong>Export a backup, then finish the test.</strong><p>Confirm the JSON file saved in Files. Finish locally, export the locked final result, reconnect, and import that result in CoachSense. Re-importing the identical result must not create a duplicate.</p></li></ol><div class="note-box">Use a disposable game for this test. This pilot is not certified for your iPad until you complete those steps. Your current Google-based CoachSense remains separate and unchanged.</div>`);}
function bindSetupRoster(seed){
 const team=$('newTeam'),box=$('newOurRoster'),note=$('rosterSource');
 function counts(){
  const count=el=>el.value.split(/\n/).filter(line=>line.trim()).length;
  $('rosterCounts').textContent='· Us '+count(box)+' / Them '+count($('newOpponentRoster'));
 }
 $('setupRosters').addEventListener('input',counts);
 const edits=new Map();
 let previous;
 function load(){
  if(previous===team.value)return;
  if(previous)edits.set(previous,{text:box.value,note:note.textContent});
  previous=team.value;
  const cached=edits.get(previous);
  if(cached){box.value=cached.text;note.textContent=cached.note;counts();return;}
  const {players,source}=M.setupRoster(previous,seed,teamLink,games);
  box.value=players.map(p=>p.jersey+', '+p.name).join('\n');
  counts();note.textContent=source+(players.length?' · '+players.length+' players · Review before saving.':' · Enter players here or import a game preparation.');
 }
 box.oninput=()=>{note.textContent='Edited for this game';};
 team.addEventListener('change',load);
 if(team.tagName==='INPUT')team.addEventListener('input',load);
 load();
}
const examples={dreb:'75',to:'15',ft:'75',ppp:'1.00',allowed:'0.90'};
const goalText={
 dreb:['Defensive rebounds','Win at least this percentage of available defensive rebounds.'],
 to:['Turnovers','Turn the ball over on no more than this percentage of possessions.'],
 ft:['Free throws','Make at least this percentage of free throws.'],
 ppp:['Points scored per possession','Score at least this many points on average.'],
 allowed:['Points allowed per possession','Allow at most this many points on average.']
};
function programForm(p){
 const select=(label,id,values,value)=>'<label>'+label+'<select id="'+id+'">'+values.map(x=>'<option '+(x===value?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select></label>';
 const suggestions={offense:['Motion','Spread','Inside out'],defense:['Man to man','Zone','Pressure'],tempo:['Fast','Balanced','Deliberate']};
 const notes=Object.entries(P.notes).map(([k,label])=>{
  const list=suggestions[k];
  return field(label,'pr'+k,p[k],'text','maxlength="'+(k==='kill'?24:150)+'"'+(list?' list="ideas'+k+'"':''))+
   (list?'<datalist id="ideas'+k+'">'+list.map(x=>'<option value="'+x+'"></option>').join('')+'</datalist>':'');
 }).join('');
 const goals=Object.keys(examples).map(k=>{
  const [title,help]=goalText[k],points=k==='ppp'||k==='allowed';
  return '<div class="goal-row"><label for="pr'+k+'">'+title+'<small>'+help+'</small></label><div class="goal-value"><input id="pr'+k+'" type="number" inputmode="decimal" min="0" step="0.01" max="'+(points?10:100)+'" placeholder="'+examples[k]+'" value="'+esc(p[k])+'"><span>'+(points?'pts':'%')+'</span></div>'+
   (points?'<div class="goal-error" role="status" id="hint'+k+'"></div>':'')+'</div>';
 }).join('');
 return '<div class="form-grid program-simple">'+select('Rule set','prname',Object.keys(P.presets),p.name)+
 select('Game format','newFormat',['Quarters','Halves'],p.format)+field('Minutes per period','newMinutes',p.minutes,'number','min="1" max="60" required')+
 select('Three-point line','prline',['High school','College','FIBA'],p.line)+
 '<details class="wide"><summary>Fouls, bonus, overtime and shot clock</summary><div class="form-grid">'+
 Object.entries(P.numbers).map(([k,label])=>field(label,'pr'+k,p[k],'number','required min="'+(k==='clock'?0:1)+'" max="60"')).join('')+
 '<p class="wide">Use the same foul count for both bonus fields to skip the one-and-one. Team fouls reset each regulation period. Overtime carries over the final period. Check local rules with the table. Clocks and timeouts are reminders.</p></div></details>'+
 '<div class="wide"><h3>Team goals · optional</h3><p>Leave any goal blank to skip it. Alerts start after 10 possessions, 5 rebounds or 5 free throws.</p><button type="button" id="fillGoals">Fill blank goals with examples</button>'+goals+'</div>'+
 '<details class="wide"><summary>Coaching reminders · optional</summary><p>In suggestion mode, your reminder appears when a goal is missed. For example, “Hit, find, get” for defensive rebounds.</p><div class="form-grid">'+Object.keys(examples).map(k=>field(goalText[k][0],'pr'+k+'Cue',p[k+'Cue'],'text','maxlength="150"')).join('')+'</div></details>'+
 '<details class="wide"><summary>Team style and terminology · optional</summary><p>Choose a suggestion or type your own. Style notes appear in your game plan. Only your term for a kill changes the live wording.</p><div class="form-grid">'+notes+'</div></details></div>';
}
function bindProgram(){
 $('fillGoals').onclick=()=>{
  for(const [k,v] of Object.entries(examples))if(!$('pr'+k).value)$('pr'+k).value=v;
 };
 for(const k of ['ppp','allowed']){
  const el=$('pr'+k),hint=$('hint'+k);
  el.oninput=()=>{
   const n=el.valueAsNumber,high=n>10;
   const msg=high?'Enter points per possession as a decimal, such as '+examples[k]+'.':'';
   el.setCustomValidity(msg);
   hint.textContent=msg;
   if(high&&n>=50&&n<=300&&Number.isInteger(n)){
    const fix=document.createElement('button');
    fix.type='button';fix.textContent='Use '+(n/100).toFixed(2);
    fix.onclick=()=>{el.value=(n/100).toFixed(2);el.oninput();el.focus();};
    hint.append(' ',fix);
   }
  };
 }
 $('prname').form.addEventListener('invalid',e=>{
  for(let panel=e.target.closest('details');panel;panel=panel.parentElement.closest('details'))panel.open=true;
 },true);
 const ids={minutes:'newMinutes',format:'newFormat'};
 $('prname').onchange=()=>{
  const name=$('prname').value;
  if(name!=='Custom')for(const [k,v] of Object.entries(P.presets[name]))$(ids[k]||'pr'+k).value=v;
  $('prdouble').setCustomValidity('');
 };
 for(const k of Object.keys(P.presets.NFHS))$(ids[k]||'pr'+k).addEventListener('input',()=>{
  $('prname').value='Custom';
  $('prdouble').setCustomValidity(+$('prdouble').value<+$('prbonus').value?'Two-shot bonus must be at or after the first bonus.':'');
 });
}
function readProgram(){
 const data={minutes:+$('newMinutes').value,format:$('newFormat').value};
 for(const k of Object.keys(P.clean()))if($('pr'+k)){
  const el=$('pr'+k);
  data[k]=el.type==='number'?el.valueAsNumber:el.value;
 }
 return P.clean(data);
}
const getProgram=()=>getGame('PROGRAM-'+programKey());
async function programSetup(){
 const id='PROGRAM-'+programKey(),saved=await getGame(id);
 modal('Program setup','<form id="programForm"><p>For '+esc(programKey())+' · saved on this device for future games. You can override these settings at game setup.</p>'+programForm(P.clean(saved?.profile))+'<div class="form-footer">'+button('Cancel','close')+'<button type="submit" class="primary">Save program</button></div></form>');
 bindProgram();
 $('programForm').onsubmit=async e=>{
  e.preventDefault();
  try{await putGame({id,profile:readProgram()},saved?.revision||0);close();toast('Program saved for future games.');}catch(e){error(e);}
 };
}
function programRead(g){
 const p=g.program;
 if(!p)return '';
 const rows=P.standards(g);
 const notes=Object.entries(P.notes).filter(([k])=>p[k]).map(([k,label])=>[label,p[k]]);
 return (rows.length?'<h3>Coaching standards</h3>'+statsTable(['Standard','Sample','Progress'],rows.map(r=>[r.title,r.sample,r.status])):'')+
 '<details><summary>Program &amp; game rules · '+esc(p.name)+'</summary><p>'+esc(g.gameFormat)+' · '+esc(g.periodLength)+' min · OT '+p.ot+' min · '+esc(p.line)+' arc · '+p.limit+' fouls · bonus '+p.bonus+' / '+p.double+' · '+(p.clock?p.clock+'s shot clock':'No shot clock')+'</p>'+(notes.length?statsTable(['Program','Game plan'],notes):'')+'</details>';
}
function foulStatus(g){
 if(!g.program)return '';
 const counts=P.foulWindow(g).map(x=>x.n);
 const arrow=g.arrow==='our'?'←':g.arrow==='opponent'?'→':'↔';
 const bonus=P.foulWindow(g).reverse().map((x,i)=>x.next?(i?'Them ':'Us ')+x.next:'').filter(Boolean);
 return button('Fouls '+counts.join(' / ')+' '+arrow+(bonus.length?'<br>'+bonus.join(' · '):''),'table-status','table-status');
}
function tableStatus(g){
 const p=g.program,ot=g.period>(g.gameFormat==='Halves'?2:4);
 const rows=P.foulWindow(g).map((x,i)=>[i?g.opponent:g.team,x.n,x.next?(i?g.team:g.opponent)+' '+x.next:'—']);
 modal('Game table','<p>'+esc(periodName(g))+' · '+esc(ot?p.ot:g.periodLength)+' min · '+(p.clock?p.clock+'s shot clock':'No shot clock')+' · '+p.limit+' personal fouls</p>'+
 statsTable(['Team','Recorded fouls','Next eligible foul'],rows)+
 '<p>Includes recorded defensive fouls only. Check the official table for bonus and exceptions.</p>'+
 '<h3>Possession arrow · set manually</h3><div class="actions">'+[['our',g.team],['opponent',g.opponent],['','Clear']].map(([v,label])=>button(esc(label),'set-arrow',g.arrow===v?'primary':'','data-side="'+v+'"')).join('')+'</div>'+
 (p.timeouts?'<p>Timeouts · '+esc(p.timeouts)+'</p>':'')+programRead(g));
}
function pregameFields(){
 return '<details class="wide pregame" id="pregame"><summary>Pregame check &amp; starters · optional</summary>'+
  '<p id="preStorage" role="status"></p><p id="preSettings"></p><p id="preRoster"></p>'+
  '<div class="actions" id="preFive"></div><p id="preCount" role="status"></p>'+
  '<p class="field-note">Choose five to turn on lineup tracking, or leave blank. Game saves stay on this device. Keep a backup in Files.</p></details>';
}
function bindPregame(){
 const panel=$('pregame'),form=$('newGameForm'),picks=new Set();
 function update(){
  const count=$('preCount');
  count.textContent=picks.size?'Starting five · '+picks.size+' of 5':'You can choose five during the game.';
  for(const b of panel.querySelectorAll('[data-starter]')){
   b.setAttribute('aria-pressed',String(picks.has(b.dataset.starter)));
   b.disabled=picks.size===5&&!picks.has(b.dataset.starter);
  }
 }
 function show(){
  if(!panel.open)return;
  const p=readProgram();
  $('preSettings').textContent=p.name+' · '+p.minutes+' minute '+p.format.toLowerCase()+' · '+($('newTracking').value||'Saved settings or Standard');
  try{
   const ours=M.roster($('newOurRoster').value),them=M.roster($('newOpponentRoster').value);
   $('preRoster').textContent='Our roster · '+ours.length+' players · Opponent · '+them.length+' players (optional)';
   $('preFive').innerHTML=ours.map(x=>'<button type="button" data-starter="'+esc(x.jersey)+'">#'+esc(x.jersey)+' '+esc(x.name)+'</button>').join('');
   update();
  }catch(e){$('preRoster').textContent=e.message;$('preFive').innerHTML='';}
 }
 panel.ontoggle=async()=>{
  if(!panel.open)return;
  show();
  const status=$('preStorage');
  status.textContent='Checking storage…';
  let writable=false,estimate={};
  try{writable=await verifyStorage();}catch{}
  try{estimate=await navigator.storage?.estimate()||{};}catch{}
  const free=Math.floor((estimate.quota-estimate.usage)/1048576);
  const space=Number.isFinite(free)?(free<50?'Low space · ':'')+free+' MB estimated free':'Space estimate unavailable';
  status.classList.toggle('warning',!writable||free<50||!ready);
  status.textContent=(ready?'Offline files verified':'Offline files not verified')+' · '+(writable?'Storage write verified':'Storage write failed · back up before tracking')+' · '+space;
 };
 panel.querySelector('#preFive').onclick=e=>{
  const j=e.target.closest('[data-starter]')?.dataset.starter;
  if(!j)return;
  if(picks.has(j))picks.delete(j);else if(picks.size<5)picks.add(j);
  update();
 };
 form.addEventListener('input',e=>{
  if(['newOurRoster','newTeam'].includes(e.target.id))picks.clear();
  show();
 });
 return g=>{
  if(!picks.size)return;
  if(picks.size!==5||[...picks].some(j=>!g.ourRoster.some(p=>p.jersey===j))){
   panel.open=true;show();throw Error('Choose five current players or clear your starter selections.');
  }
  B.saveUnit(g,[...picks],g.ourRoster.map(p=>p.jersey));
 };
}
async function openLocalGame(id){
 await work;
 close();
 current=await getGame(id);
 if(!current){await refresh();return toast('Game removed from this iPad.');}
 pendingBoard=await pendingRebound(current);
 render();
 if(current.pendingCredit)showCredit();
 else if(current.pendingShotCredit)showShotCredit();
 if(current.status==='completed')await openSavedReport('Postgame report','postgame');
}

// Only the school frame supplies this flag and isolates its database by
// account, program, fixture ID and recovery scope. Keep the ordinary chooser
// for standalone imports, finals, transfers and ambiguous saved copies.
async function launchScheduled(){
 const seed=desk.prep;
 const matches=games.filter(g=>sameMatch(g,seed));
 if(desk.direct&&matches.length===1){
  const [g]=matches;
  if(g.status==='live'&&!g.practice&&!g.transferLocked&&g.team===seed.team&&g.opponent===seed.opponent)
   return openLocalGame(g.id);
 }
 if(!matches.length&&desk.loadRoster){
  if(!await desk.loadRoster())return;
  teamLink=M.cleanTeamLink(desk.link);
 }
 return showNew(seed);
}
function matchChoices(matches){
 return matches.map(g=>{
  const score=g.finalScore||M.totals(g).score;
  const label=g.status==='live'?'Resume · '+periodName(g):deliveryLabel(g)||'View final';
  return button(label+' · '+esc(g.team)+' '+score.our+'–'+score.opponent+' '+esc(g.opponent),'open','mint','id="match-'+esc(g.id)+'" data-id="'+esc(g.id)+'"');
 }).join('');
}
async function showNew(prepared=null,known=[]){
 if(prepared&&!known.length){
  const matches=games.filter(g=>sameMatch(g,prepared));
  if(matches.length){
   modal('Already saved on this device',matchChoices(matches)+'<p>Only start another game for a separate matchup on the same date.</p><button id="anotherMatch">Set up another game</button>');
   $('anotherMatch').onclick=()=>showNew(prepared,matches.map(g=>g.id)).catch(error);
   return;
  }
 }
 let starting=false;

 const p=P.clean((await getProgram())?.profile),seed=prepared||{};
 if(seed.gameFormat&&seed.gameFormat!==p.format||seed.periodLength&&Number(seed.periodLength)!==p.minutes)p.name='Custom';
 p.format=seed.gameFormat||p.format;
 p.minutes=seed.periodLength||p.minutes;
 const focus=seed.focus||[{type:'paintTouch',label:'Paint touch'},{type:'offensiveRebound',label:'OREB'}];modal('Set up a game',`<form id="newGameForm"><div class="form-grid">${linkedTeamField(seed.team)}${field('Opponent','newOpponent',seed.opponent||'','','required maxlength="80"')}${field('Game date','newDate',seed.gameDate||new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10),'date','required')}<details class="wide"><summary>Rules &amp; standards · this game only · <span id="prsummary">${esc(p.name)} · ${esc(p.format)} · ${esc(p.minutes)} min</span></summary>${programForm(p)}</details><details class="wide"><summary>Season, location &amp; competition</summary><div class="form-grid">${seasonFields({...seed,season:seed.season||teamLink?.season||preferences.season})}</div></details><label>Tracking<select id="newTracking"><option value="">Use team settings or Standard</option>${levelOptions()}</select></label><details class="wide" id="setupRosters"><summary>Rosters · optional <span id="rosterCounts"></span></summary><div class="form-grid"><label>Our roster<textarea id="newOurRoster" placeholder="12, Player Name\n23, Player Name">${esc((seed.ourRoster||[]).map(p=>p.jersey+', '+p.name).join('\n'))}</textarea><small id="rosterSource"></small></label><label>Opponent roster · optional<textarea id="newOpponentRoster" placeholder="12, Player Name">${esc((seed.opponentRoster||[]).map(p=>p.jersey+', '+p.name).join('\n'))}</textarea></label></div></details><div class="wide"><details><summary>Tracking buttons &amp; saved layouts</summary><label class="keep-shot"><input id="inheritFocus" type="checkbox" ${seed.focusBySide||seed.focus?'':'checked'}>Use saved team or program tags if available. Editing below overrides them.</label>${focusSideFields("new","offense")}</details></div><div class="wide"><p class="field-note">${(seed.objectives||[]).length?esc(seed.objectives.length)+' game-plan objectives attached from CoachSense. ':''}${seed.scouting?'Scouting notes and watchlist are attached from the preparation file.':'You can start without rosters and add players during the game.'}</p></div>${pregameFields()}</div><div class="form-footer">${button('Cancel','close')}<button class="primary" type="submit">Save game on this iPad</button></div></form>`);bindProgram();bindSetupRoster(seed);const applyStarters=bindPregame();
 for(const event of ['input','change'])$('newGameForm').addEventListener(event,()=>{
  $('prsummary').textContent=$('prname').value+' · '+$('newFormat').value+' · '+$('newMinutes').value+' min';
 });
 $('newGameForm').addEventListener('invalid',e=>{const panel=e.target.closest('details');if(panel)panel.open=true;},true);
 bindLayouts('new',M.cleanFocusBySide(seed.focusBySide,focus),programKey());$('newGameForm').onsubmit=async e=>{e.preventDefault();const submit=e.submitter;if(starting||submit?.disabled)return;starting=true;if(submit)submit.disabled=true;try{const focusBySide=readFocusSides('new'),g=M.createGame({team:$('newTeam').value,opponent:$('newOpponent').value,gameDate:$('newDate').value,gameFormat:$('newFormat').value,periodLength:Number($('newMinutes').value),ourRoster:M.roster($('newOurRoster').value),opponentRoster:M.roster($('newOpponentRoster').value),focus:focusBySide.offense,focusBySide},{...seed,season:$('seasonName').value.trim()});g.venue=$('gameVenue').value;g.league=$('gameLeague').value;g.program=readProgram();await loadTracking(g,$('newTracking').value);applyStarters(g);if(practice)g.practice=true;current=await putGame(g,0,false,known);pendingBoard=null;close();await refresh();toast('Game saved on this iPad.');
 }catch(err){
  if(!err.matches)return error(err);
  const form=$('newGameForm');
  if(!form)return;
  form.hidden=true;
  const panel=document.createElement('section');
  panel.innerHTML='<h3>Already saved on this device</h3>'+matchChoices(err.matches)+'<p>Playing a second game today?</p><button id="anotherMatch">Start separate game</button> <button id="editMatch">Edit setup</button>';
  form.before(panel);
  const edit=()=>{panel.remove();form.hidden=false;};
  $('editMatch').onclick=edit;
  $('anotherMatch').onclick=()=>{known=err.matches.map(g=>g.id);edit();form.requestSubmit();};
 }finally{starting=false;if(submit)submit.disabled=false;}};}
const layoutKey=program=>'BUTTONS-'+JSON.stringify(program);
function focusSideFields(prefix,side){
 return `<div id="${prefix}Layouts" class="layout-builder">
 <label>Saved button layouts<select data-library><option value="">Choose a layout…</option></select></label>
 <div class="actions"><button type="button" data-load>Load both sides</button><button type="button" data-remove>Delete layout</button></div>
 <div class="actions">${['offense','defense'].map(s=>button(s==='offense'?'Our offense':'Our defense','focus-edit-side',s===side?'primary':'',`data-prefix="${prefix}" data-side="${s}"`)).join('')}</div>
 ${['offense','defense'].map(s=>`<section id="${prefix}FocusPanel-${s}" data-focus-panel ${s===side?'':'hidden'}>
 <p>${s==='defense'?'Scoring actions describe the opponent. Deflections are ours.':'When we have the ball.'} Choose up to six buttons. Rebound prompts can replace OREB.</p>
 <div data-list></div>
 <div class="layout-add"><select aria-label="Add a built-in button" data-built><option value="">Add a button…</option></select>
 <input data-custom placeholder="Custom button name" aria-label="Custom button name" maxlength="40"><button type="button" data-add>Add custom</button></div></section>`).join('')}
 <details><summary>Save both sides as a template</summary>
 <div class="actions"><input data-name maxlength="40" aria-label="Layout name" placeholder="Layout name"><button type="button" data-save>Save template</button></div>
 <small>Saved for this program on this device. Includes button order and colors only.</small></details>
 <div role="status" data-message></div></div>`;
}
function readFocusSides(prefix){return $(prefix+'Layouts').readLayout();}
function bindLayouts(prefix,initial,program){
 const root=$(prefix+'Layouts'),find=q=>root.querySelector(q),library=find('[data-library]');
 const note=text=>find('[data-message]').textContent=text;
 let choices=M.cleanFocusBySide(initial),record,items=[];
 root.readLayout=()=>M.cleanFocusBySide(choices);
 function render(){
  for(const side of ['offense','defense']){
   const panel=$(prefix+'FocusPanel-'+side),tags=choices[side];
   const list=panel.querySelector('[data-list]'),built=panel.querySelector('[data-built]');
   built.innerHTML='<option value="">Add a button…</option>'+M.TAGS.filter(([type])=>!tags.some(t=>t.type===type)&&(side==='defense'||type!=='rightHandDrive')).map(([type,label])=>`<option value="${type}">${esc(label)}</option>`).join('');
   built.disabled=tags.length>=6;
   list.innerHTML=tags.map((t,i)=>`<div class="layout-row">
    <strong data-tone="${t.color||''}">${esc(t.label)}</strong>
    <select aria-label="Color for ${esc(t.label)}">${['default',...M.buttonColors].map(c=>`<option ${c===t.color?'selected':''}>${c}</option>`).join('')}</select>
    ${[['↑','Move up',!i],['↓','Move down',i===tags.length-1],['×','Remove',false]].map(([mark,label,disabled])=>`<button type="button" aria-label="${label} ${esc(t.label)}" ${disabled?'disabled':''}>${mark}</button>`).join('')}</div>`).join('');
   function change(next){
    try{
     choices[side]=M.cleanFocus(next);
     if(prefix==='new')$('inheritFocus').checked=false;
     note('');render();return true;
    }catch(err){note(err.message);return false;}
   }
   Array.from(list.children).forEach((row,i)=>{
    row.querySelector('select').onchange=e=>change(tags.map((t,j)=>j===i?{...t,color:e.target.value}:t));
    const [up,down,remove]=row.querySelectorAll('button');
    function move(offset){
     const next=tags.slice();
     next.splice(i+offset,0,...next.splice(i,1));
     change(next);
    }
    up.onclick=()=>move(-1);down.onclick=()=>move(1);
    remove.onclick=()=>change(tags.filter((_,j)=>j!==i));
   });
   built.onchange=()=>{if(built.value)change([...tags,{type:built.value}]);};
   const input=panel.querySelector('[data-custom]');
   const add=()=>{if(change([...tags,{type:'customTag',label:input.value}]))input.value='';};
   panel.querySelector('[data-add]').onclick=add;
   input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();add();}};
  }
 }
 function options(){
  library.innerHTML='<option value="">Choose a layout…</option>'+items.map((x,i)=>`<option value="${i}">${esc(x.name)}</option>`).join('');
 }
 const id=layoutKey(program);
 const ready=getGame(id).then(value=>{record=value;items=value?.items||[];options();return true;}).catch(err=>{note(err.message);return false;});
 find('[data-load]').onclick=()=>{
  const item=items[library.value];
  if(!item)return note('Choose a layout first.');
  choices=M.cleanFocusBySide(item.choices);
  if(prefix==='new')$('inheritFocus').checked=false;
  render();note('Loaded '+item.name+'. Save the game or buttons to apply.');
 };
 async function persist(next,message){
  try{
   record=await putGame({id,items:next},record?.revision||0);
   items=next;options();note(message);
  }catch(err){note('Layout not saved. '+err.message);}
 }
 find('[data-save]').onclick=async()=>{
  if(!await ready)return;
  const name=find('[data-name]').value.trim();
  if(!name)return note('Name your layout first.');
  const rest=items.filter(x=>x.name.toLowerCase()!==name.toLowerCase());
  if(rest.length!==items.length&&!confirm('Replace the saved layout '+name+'?'))return;
  await persist([...rest,{name,choices:root.readLayout()}],'Saved '+name+' on this device.');
 };
 find('[data-remove]').onclick=()=>{
  const item=items[library.value];
  if(!item)return note('Choose a layout first.');
  if(confirm('Delete '+item.name+' from saved layouts? Games will keep their buttons.'))persist(items.filter(x=>x!==item),'Template deleted.');
 };
 render();
}
function showFocus(){
 const initial=M.cleanFocusBySide(current.focusBySide,current.focus);
 modal('Tracking buttons',`<form id="focusForm">${focusSideFields('edit',current.draft.teamSide)}
 <p class="field-note">Save between possessions. Use Tracking settings to make these buttons your team or program default.</p>
 <div class="form-footer"><button class="primary" type="submit">Save offense & defense</button></div></form>`);
 bindLayouts('edit',initial,current.trackingProgram||programKey());
 $('focusForm').onsubmit=async e=>{e.preventDefault();const choices=readFocusSides('edit');if(await mutate(g=>M.setFocusBySide(g,choices)))close();};
}
function quickTiles(game=current){const {analytics:a,score,technical:t}=M.totals(game),fmt=v=>v==null?'—':v.toFixed(2),tiles=[{id:'score',label:'Tracked score',us:(game.finalScore||score).our,opp:(game.finalScore||score).opponent},{id:'ppp',label:'PPP · scored / allowed',us:fmt(a.offense.ppp),opp:fmt(a.defense.ppp)},{id:'possessions',label:'Possessions',us:a.offense.possessions,opp:a.defense.possessions},{id:'paint',label:'Recorded paint touches',us:a.offense.paintTouches,opp:a.defense.paintTouches},{id:'rebounds',label:'Offensive rebounds',us:a.offense.offensiveRebounds,opp:a.defense.offensiveRebounds},{id:'turnovers',label:'Turnovers',us:a.offense.turnovers,opp:a.defense.forcedTurnovers},{id:'kills',label:'Kills / current defensive stops',us:B.stops(M.activeLog(game),A.settings(game).kill||3).kills+' / '+B.stops(M.activeLog(game)).streak,opp:'—'},{id:'fouls',label:'Fouls drawn · keeps ball / FTs',us:a.offense.foulsRetained+' / '+a.offense.foulsToFreeThrows,opp:a.defense.foulsRetained+' / '+a.defense.foulsToFreeThrows},{id:'freeThrows',label:'Free throws · made / attempted',us:(a.offense.freeThrowsMade+t.our.made)+' / '+(a.offense.freeThrowsAttempted+t.our.attempted),opp:(a.defense.freeThrowsMade+t.opponent.made)+' / '+(a.defense.freeThrowsAttempted+t.opponent.attempted)},{id:'transition',label:'Transition points',us:a.offense.transitionPoints,opp:a.defense.transitionPoints}];M.focusCatalogForGame(current).forEach(t=>{const matches=side=>a.intelligence.tagPatterns.find(p=>p.side===side&&p.type===t.type&&(t.type!=='customTag'||p.label===t.label));const our=matches('offense'),opp=matches('defense');tiles.push({id:'tag:'+t.type+':'+t.label,label:t.label+' · pts / tagged poss',us:our?our.points+' / '+our.possessions:'0 / 0',opp:opp?opp.points+' / '+opp.possessions:'0 / 0'});});
 const log=M.activeLog(game);
 const boards=B.coverage(game).boards;
 function tracked(side,type,label){
  if(type==='offensiveRebound')return boards;
  if(M.focusForSide(game,side).some(t=>t.type===type&&(type!=='customTag'||t.label===label)))return true;
  return log.some(p=>p.teamSide===side&&(type==='customTag'
   ?p.playEvents.some(e=>e.type===type&&e.label===label):p.trackedTags?.includes(type)));
 }
 return tiles.filter(tile=>{
  const [,type,...parts]=tile.id.split(':');
  const tag=type||{paint:'paintTouch',transition:'transition',rebounds:'offensiveRebound'}[tile.id];
  if(!tag)return true;
  for(const [key,side] of [['us','offense'],['opp','defense']]){
   if((!tile[key]||tile[key]==='0 / 0')&&!tracked(side,tag,parts.join(':')))tile[key]='—';
  }
  return tile.us!=='—'||tile.opp!=='—';
 });
}
function chartReport(game){
 const charts=teamCourts(game.possessions,false,game.technicalFreeThrows);
 return charts?`<details class="shot-report"><summary>Shot chart</summary><p>● Made · × Missed · Percentages include all recorded attempts. Only located shots appear on the court.</p><div class="report-columns">${charts}</div></details>`:'';
}
function knownShooters(side){
 const roster=side==='offense'?current.ourRoster:current.opponentRoster;
 const numbers=teamJerseys(roster,liveShotLog(),side,current.technicalFreeThrows);
 if(side==='offense'){
  for(const n of [...(current.lineup||[]),...(Array.isArray(current.subNumbers)?current.subNumbers:[])])if(typeof n==='string'&&/^\d{1,3}$/.test(n)&&!numbers.includes(n))numbers.push(n);
 }
 return numbers
  .map(jersey=>({jersey,name:roster.find(p=>String(p.jersey)===jersey)?.name||''}));
}
function jerseyOrder(a,b){
 return Number(a)-Number(b)||String(a).length-String(b).length;
}
function playerChoices(side,action,unit=current.lineup,extra=''){
 const ours=side==='offense',chart=action==='chart';
 const floor=ours&&unit?.length===5?unit.map(String):[];
 const roster=knownShooters(side);
 for(const jersey of floor)if(!roster.some(p=>p.jersey===jersey))roster.push({jersey,name:''});
 roster.sort((a,b)=>jerseyOrder(a.jersey,b.jersey));
 const cards=roster.map(({jersey:j,name})=>{
  const face=ours?portrait(j):'';
  const bench=floor.length&&!floor.includes(j)?' data-bench hidden':'';
  const text=face+'<b>#'+esc(j)+'</b><span>'+esc(name)+'</span>';
  if(chart)return `<button type="button" class="shooter-card" aria-pressed="false" data-player="${esc(j)}"${bench}>${text}</button>`;
  return button(text,action,'','data-jersey="'+esc(j)+'"'+bench);
 }).join('');
 const toggle=floor.length&&roster.length>5?'<button type="button" class="floor-toggle" aria-expanded="false">Show full roster</button>':'';
 return `<div class="player-choices ${floor.length?'floor-only':''}"><div class="${chart?'shot-cards':'credit-player-grid'}">${cards}${extra}</div>${toggle}</div>`;
}
document.addEventListener('click',e=>{
 const toggle=e.target.closest('.floor-toggle');
 if(!toggle)return;
 const group=toggle.closest('.player-choices'),expanded=group.classList.toggle('floor-only');
 toggle.setAttribute('aria-expanded',String(!expanded));
 toggle.textContent=expanded?'Show full roster':'Show on-court five';
 for(const card of group.querySelectorAll('[data-bench]'))card.hidden=expanded;
 group.querySelector('.shot-cards')?.dispatchEvent(new Event('rosterchange'));
});
function pickFieldShooter(team,side,value,save,made=false){
 const selected=made?current.draft.jersey:'';
 modal(made?'Who scored?':'Who missed the shot?',`
  <p>${made?'Made':'Missed'} ${value} · Choose a shooter to save this attempt.</p>
  ${playerChoices(side,'field-player')}
  <form id="fieldShooter">
   <label>Manual jersey #<input required pattern="[0-9]{1,3}" maxlength="3" inputmode="numeric" id="fieldJersey" value="${esc(selected)}"></label>
   <div class="form-footer"><button class="primary" type="submit">Use jersey #</button>
   ${button('Save as Unassigned','field-player','','data-jersey=""')}</div>
  </form>`,team);
 for(const b of $('modalBody').querySelectorAll('[data-action="field-player"]')){
  b.onclick=e=>{e.stopPropagation();save(b.dataset.jersey);};
 }
 $('fieldShooter').onsubmit=e=>{e.preventDefault();save($('fieldJersey').value);};
}
function teamBanner(side){
 const ours=side==='offense';
 return `<div class="court-team ${ours?'home-court':'away-court'}"><small>${ours?'OUR TEAM · OFFENSE':'OPPONENT · OUR DEFENSE'}</small><strong>${esc(ours?current.team:current.opponent)}</strong></div>`;
}
function shotBoard(draft){
 const heading=`<div class="role-strip shot-role" data-role="${draft.teamSide}">${teamRole(current)}
  <div class="shot-for">Shooting<b>${esc(draft.teamSide==='offense'?current.team:current.opponent)}</b></div></div>`;
 if(!B.config(current).players)return heading+'<p>Tap the shot location.</p><div class="shot-board court-only"><div id="shotSurface">'+court()+'</div></div>';
 return `${heading}
 <p class="shot-guide">Drag a player and release on the court. Or tap a player, then tap the spot.</p>
 <div class="shot-board"><div class="shot-picker">
 ${playerChoices(draft.teamSide,'chart')}
 <div class="card-nav" hidden><button type="button" data-step="-1">↑ Previous</button><button type="button" data-step="1">↓ More</button></div>
 <label>Manual jersey #<input id="boardNumber" maxlength="3" inputmode="numeric" placeholder="Enter #"></label>
 <button type="button" class="shooter-card" id="manualCard" disabled aria-pressed="false">Enter # above</button>
 </div><div id="shotSurface">${court()}</div></div>`;
}
function bindShotBoard(surface,place){
 const panel=surface.closest('.shot-board'),manual=$('manualCard'),number=$('boardNumber');
 let selected,drag;
 bindDrop();
 if(!manual)return ()=>undefined;
 const list=panel.querySelector('.shot-cards'),nav=panel.querySelector('.card-nav');
 function updateNav(){
  nav.hidden=list.scrollHeight<=list.clientHeight;
  nav.firstElementChild.disabled=list.scrollTop<1;
  nav.lastElementChild.disabled=list.scrollTop+list.clientHeight>=list.scrollHeight-1;
 }
 list.addEventListener('rosterchange',()=>{
  list.scrollTop=0;
  const active=list.querySelector('[aria-pressed=true]');
  if(active?.hidden){active.setAttribute('aria-pressed','false');selected=undefined;}
  updateNav();
 });
 list.onscroll=updateNav;
 for(const b of nav.children)b.onclick=()=>{list.scrollTop+=Number(b.dataset.step)*Math.max(48,list.clientHeight-60);};
 updateNav();
 function select(card){
  selected=card.dataset.player;
  for(const b of panel.querySelectorAll('.shooter-card'))b.setAttribute('aria-pressed',String(b===card));
 }
 number.oninput=()=>{
  manual.disabled=!/^\d{1,3}$/.test(number.value);
  manual.dataset.player=number.value;
  manual.textContent=manual.disabled?'Enter # above':'#'+number.value;
  if(!manual.disabled)select(manual);
  else{
   selected=undefined;
   for(const b of panel.querySelectorAll('.shooter-card'))b.setAttribute('aria-pressed','false');
  }
 };
 function drop(e){
  const rect=surface.querySelector('svg').getBoundingClientRect();
  if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)return;
  const spot=shotPoint(rect,e.clientX,e.clientY);
  place(spot,shotValue(spot,current.program?.line),selected);
 }
 function bindDrop(){
  // Capture before the browser can start a native photo drag. Use the
  // release event itself, even when no intermediate move was delivered.
  // A release can immediately replace the dialog with a scoring prompt.
  // Keep its synthetic touch click from choosing the next action too.
  panel.addEventListener('touchstart',e=>{
   if(surface.contains(e.target)||e.target.closest('.shooter-card'))e.preventDefault();
  },{passive:false});
  panel.ondragstart=e=>e.preventDefault();
  surface.onclick=e=>{if(e.detail===0)drop(e);};
  panel.onpointerdown=e=>{
   const card=e.target.closest('.shooter-card');
   if((!card&&!surface.contains(e.target))||card?.disabled||drag||e.button!==0||!e.isPrimary)return;
   if(e.pointerType==='mouse')e.preventDefault();
   const source=card||surface;
   source.setPointerCapture(e.pointerId);
   const ghost=document.createElement('span');
   ghost.className='shot-ghost';
   ghost.setAttribute('aria-hidden','true');
   ghost.hidden=true;
   panel.append(ghost);
   drag={card,ghost,id:e.pointerId,x:e.clientX,y:e.clientY};
  };
  panel.onpointermove=e=>{
   if(drag?.id!==e.pointerId)return;
   const {ghost,card,x,y}=drag;
   if(ghost.hidden&&Math.hypot(e.clientX-x,e.clientY-y)<4)return;
   const player=card?.dataset.player??selected;
   ghost.textContent=player?'#'+player:'Shot';
   ghost.style.left=e.clientX+'px';
   ghost.style.top=e.clientY+'px';
   ghost.hidden=false;
  };
  panel.onpointercancel=panel.onlostpointercapture=panel.onpointerup=e=>{
   if(drag?.id!==e.pointerId)return;
   const {card,ghost}=drag;
   drag=null;
   ghost.remove();
   if(e.type!=='pointerup')return;
   if(card)select(card);
   drop(e);
  };
 }
 panel.onclick=e=>{
  const card=e.target.closest('.shooter-card');
  if(card&&!card.disabled)select(card);
 };
 return ()=>selected;
}
function pickShot(kind,points,jersey=''){
 const draft=current.draft;
 const cfg=B.config(current),automatic=kind==='make',meta={};
 const miss=points===0, continuing=kind==='ft-miss';
 const chart=current.shotChartEnabled!==false;
 let selectedPlayer=()=>undefined;
 let saving=false;
 const team=draft.teamSide==='offense'?current.team:current.opponent;
 if(!chart&&!miss&&!cfg.quality){choose(undefined,points);return;}
 modal(miss?'Missed shot':automatic?'Made shot':'Made '+points,`
 ${cfg.quality?radioRow('quality',B.grades):''}
 ${chart?shotBoard(draft):''}
 <div class="actions">${automatic?button('2 · no location','skip-two')+button('3 · no location','skip-three'):miss?button(chart?'Missed 2 · skip location':'Missed 2','skip-two')+button(chart?'Missed 3 · skip location':'Missed 3','skip-three'):button(chart?'Skip location':'Save basket','skip-location')}
 ${miss&&!continuing?button('No shot · end at 0','no-shot'):''}</div>`,team);
 const surface=$('shotSurface');
 $('modal').scrollTop=0;
 function choose(spot,value,player=selectedPlayer()){
  meta.quality=checked('quality');
  const board=B.reboundMode(current);
  function confirmShot(scored){
   const commit=shooter=>{
    if(!miss||!value)return save(spot,value,false,shooter,scored);
    if(board!=='prompt')return save(spot,value,false,shooter,scored);
    const other=draft.teamSide==='offense'?current.opponent:current.team;
    modal('Who got the ball?',`
     <div class="actions" id="reboundChoice">
      <button class="primary" data-result="offensive">Offensive rebound · ${esc(team)}</button>
      <button data-result="defensive">Defensive rebound · ${esc(other)}</button>
      <button data-result="retain">Dead ball · ${esc(team)} keeps it</button>
      <button data-result="change">Dead ball · ${esc(other)} gets it</button>
      <button data-result="unknown">Unknown · end possession</button>
     </div>`,team+' · missed '+value+'FG');
    const choices=$('reboundChoice');
    choices.onclick=e=>{
     const result=e.target.dataset.result;
     if(!result||saving)return;
     const dead=result==='retain'||result==='change';
     delete meta.rebound;
     if(result!=='unknown')meta.rebound=dead?'dead':result;
     save(spot,value,result==='retain',shooter,scored);
    };
   };
   if(!cfg.players)return commit('');
   if(player!==undefined||miss&&!value)return commit(player);
   if(!chart&&!miss&&draft.teamSide==='offense')return commit(undefined);
   pickFieldShooter(team,draft.teamSide,miss?value:scored,commit,!miss);
  }
  if(automatic||miss&&spot&&cfg.fast&&B.arcDistance(spot,current.program?.line)<=8){
   if(!spot||B.arcDistance(spot,current.program?.line)>8)return confirmShot(value);
   modal('Close to the arc','<div class="shot-check">'+court([{type:(miss?'miss':'made')+value,spot}])+'</div>'+'<div class="actions"><button id="twoPts">2FG</button><button id="threePts">3FG</button></div>',team);
   const arcChoice=n=>{if(miss)value=n;confirmShot(miss?0:n);};
   $('twoPts').onclick=()=>arcChoice(2);
   $('threePts').onclick=()=>arcChoice(3);
   return;
  }
  if(!miss&&spot&&points!==value){
   modal('Check the basket',`<p>You tapped Made ${points}, but the spot is ${value===3?'outside':'inside or on'} the arc. Which score should count?</p>
    <div class="shot-check">${court([{type:'made'+points,spot}])}</div>
    <div class="actions"><button id="useSpot">Use ${value} points</button><button id="keepPoints">Keep ${points} points</button><button id="retryShot">Place again</button></div>`,team);
   $('useSpot').onclick=()=>confirmShot(value);
   $('keepPoints').onclick=()=>confirmShot(points);
   $('retryShot').onclick=()=>pickShot(kind,points,jersey);
  }else confirmShot(points);
 }
 async function save(spot,value,keep,shooter,scored){
  if(saving)return;
  saving=true;
  const saved=await mutate(g=>{
   if(g.draft.id!==draft.id)throw Error('Possession changed. Select the shot again.');
   if(kind==='and-one'||kind==='ft-basket'){
    if(kind==='and-one')M.startAndOne(g,scored,jersey);
    else M.addFreeThrowBasket(g,scored);
    if(meta.quality)g.draft.playEvents.at(-1).quality=meta.quality;
    if(spot)g.draft.playEvents.at(-1).spot=spot;
    if(shooter!==undefined)g.draft.playEvents.at(-1).jersey=shooter;
   }else if(miss&&value)M.recordMiss(g,value,spot,keep,shooter,meta);
   else{
    if(shooter!==undefined)g.draft.jersey=shooter;
    M.finishPossession(g,scored,false,draft.id,spot,meta);
    if(chart&&shooter===''&&draft.teamSide==='offense')C.skip(g);
   }
  },miss&&value&&['individual','team'].includes(B.reboundMode(current)));
  if(!saved){saving=false;return;}
  close();
  if(miss&&value&&meta.rebound==='dead')toast('Dead ball · '+(saved.draft.teamSide==='offense'?saved.team:saved.opponent)+' ball',1500);
  $('boardBar')?.scrollIntoView({block:'nearest'});
  if(current.pendingCredit)showCredit();
  else document.querySelector('.extra-live')?.scrollIntoView({block:'nearest'});
 }
 if(surface)selectedPlayer=bindShotBoard(surface,choose);
 for(const b of $('modalBody').querySelectorAll('button[data-action]')){
  b.onclick=e=>{e.stopPropagation();choose(undefined,{'skip-two':2,'skip-three':3}[b.dataset.action]);};
 }
}
function showFoulPicker(kind,points=''){
 const steal=kind==='our-steal';
 const ours=current.draft.teamSide==='defense';
 const roster=ours?current.ourRoster:current.opponentRoster;
 const attrs=`data-kind="${kind}" data-points="${esc(points)}" data-rev="${current.revision}"`;
 const five=ours&&current.lineup?.length===5?current.lineup.map(String):[];
 const counts=new Map(courtFouls(liveShotLog(),ours?'offense':'defense').rows);
 const pick=j=>{
  const name=roster.find(p=>String(p.jersey)===j)?.name||'';
  const n=counts.get(j)||0;
  return button('<strong>#'+esc(j)+'</strong><span>'+esc(name)+'</span>'+(steal?'':'<small>'+n+' prior '+(n===1?'foul':'fouls')+'</small>'),steal?'save-steal':'save-foul',!steal&&n>=3?'rb-warning':'',attrs+' data-jersey="'+esc(j)+'"');
 };
 const grid=list=>'<div class="credit-player-grid">'+list.map(pick).join('')+'</div>';
 const other=roster.map(p=>String(p.jersey)).filter(j=>!five.includes(j));
 const choices=five.length?'<strong>On court</strong>'+grid(five)+(other.length?'<details><summary>Other players</summary>'+grid(other)+'</details>':''):grid(other);
 if(steal)return modal('Who stole the ball?',`<p>Choose a ${esc(current.team)} player. This also records one ${esc(current.opponent)} turnover and gives us the ball.</p>
 ${choices}<label>Manual jersey #<input id="stealNumber" inputmode="numeric" maxlength="3"></label>
 ${button('Use jersey #','save-steal','primary',attrs)}`);
 modal('Who committed the foul?',`<h3>${esc(ours?current.team:current.opponent)} · Defense</h3>
 ${choices}
 <label>Manual jersey #<input id="foulNumber" inputmode="numeric" maxlength="3"></label>
 <div class="form-footer">${button('Use jersey #','save-foul','primary',attrs)}
 ${button('Team foul only','save-foul','',attrs+' data-jersey=""')}</div>`);
}
function foulSummary(log,side){
 const {total,rows}=courtFouls(log,side);
 const team=side==='offense'?'us':'opponent';
 return `<div class="court-fouls"><h4>Fouls committed <b>${total}</b></h4>
 ${rows.map(([j,n])=>'<div><span>'+esc(j?C.playerLabel(current,team,j):'Unassigned')+'</span><b>'+n+'</b></div>').join('')}</div>`;
}
function liveShotLog(game=current){
 const log=M.activeLog(game).slice();
 if(game.status==='live'&&game.draft)log.push(game.draft);
 return log;
}
function creditTitle(play){
 const team=play.side==='offense'?current.team:current.opponent;
 const target={assist:'scorer',steal:'',block:'shooter',drawn:'fouler'}[play.kind];
 return esc(team)+' · '+B.creditNames[play.kind]+(play.actor?' · '+target+' #'+esc(play.actor):'');
}
function creditButtons(play,compact){
 const ours=play.side==='offense',p=current.draft.id===play.pid?{lineup:current.lineup}:current.possessions.find(x=>x.possessionId===play.pid);
 const roster=ours?current.ourRoster:current.opponentRoster;
 const numbers=ours&&p?.lineup?.length===5?p.lineup:roster.map(x=>x.jersey);
 const attrs=`data-pid="${esc(play.pid)}" data-key="${play.key}" data-rev="${current.revision}"`;
 const pick=(label,j)=>button(label,'extra-pick','',attrs+' data-number="'+esc(j)+'"');
 const players=numbers.map(String).filter(j=>play.kind!=='assist'||j!==String(play.actor));
 players.sort(jerseyOrder);
 return `<div class="extra-row"><strong>${creditTitle(play)}</strong><div>
 ${players.map(j=>pick((compact&&ours?portrait(j):'')+'<span>'+esc(C.playerLabel(current,ours?'us':'opponent',j))+'</span>',j)).join('')}
 ${pick(play.kind==='assist'?'Unassisted':'None','none')}
 ${button('Other #','extra-number','',attrs)}
 ${!compact&&play.value?pick('Clear',''):''}</div></div>`;
}
function liveExtra(g){
 if(liveBoard(g)||g.pendingCredit||g.pendingShotCredit||ftBoard(g))return '';
 const draft=g.draft,during=draft.playEvents.length>0;
 const p=during?{...draft,possessionId:draft.id,period:g.period}:g.possessions.findLast(p=>!p.voided);
 if(!p||p.period!==g.period||!during&&(draft.transition||draft.rightHandDrive||draft.situations?.length))return '';
 const plays=B.creditPlays(p).reverse().filter(x=>!x.value&&(!during||x.index>=p.playEvents.length-2));
 const play=plays.find(x=>g.tracking?.[x.kind]);
 if(play)return '<aside class="extra-live" aria-label="Last play"><small>Optional</small>'+creditButtons(play,true)+'</aside>';
 const quick=plays[0];
 if(!quick)return '';
 return '<details class="rb-credit"><summary>+ '+B.creditNames[quick.kind]+' · '+esc(quick.side==='offense'?g.team:g.opponent)+'</summary>'+creditButtons(quick,false)+'</details>';
}
function extraReview(game,scope){
 if(current.transferLocked||liveBoard(current))return '';
 const rows=M.activeLog(game).flatMap(B.creditPlays).filter(x=>game.tracking?.[x.kind]||x.value).reverse();
 if(!rows.length)return '';
 return `<details class="extra-review" data-scope="${esc(scope)}"><summary>Review player credits · ${rows.filter(x=>!x.value).length} unanswered</summary>
 ${rows.map(x=>`<details><summary>Period ${x.period} · play ${x.sequence} · ${creditTitle(x)} — ${x.value==='none'?'None':x.value?'#'+esc(x.value):'Open'}</summary>${creditButtons(x,false)}</details>`).join('')}</details>`;
}
function impactReport(g){
 const log=M.activeLog(g);
 const plays=log.flatMap(B.creditPlays);
 return ['offense','defense'].map(side=>{
  const us=side==='offense',rows=B.playerImpact(log,side,g.technicalFreeThrows);
  if(!rows.length)return '';
  const cols=Object.entries(B.creditNames).filter(([k])=>g.tracking?.[k]||rows.some(r=>r[k]));
  const ratio=cols.some(([k])=>k==='assist')&&(g.tracking?.turnovers||rows.some(r=>r.to));
  const margin=us&&rows.some(r=>r.trips);
  const open=plays.filter(x=>x.side===side&&g.tracking?.[x.kind]&&!x.value).length;
  return '<details><summary>'+esc(us?g.team:g.opponent)+' · Player impact</summary>'+(open?'<p>'+open+' unanswered. Credit totals may be incomplete.</p>':'')+
   statsTable(['Player',...cols.map(([,name])=>name),'TS%',...(ratio?['AST/TO']:[]),...(margin?['+/−','Trips']:[])],
    rows.map(r=>[C.playerLabel(g,us?'us':'opponent',r.jersey),...cols.map(([k])=>r[k]),r.ts,...(ratio?[r.ratio]:[]),
    ...(margin?[r.trips?signedMargin(r.margin):'—',r.trips]:[])]))+
   '<p class="field-note">Only stats assigned to a player count here. True shooting includes free throws, weighted at 0.44 per attempt. '+(margin?'Margin uses possessions with five recorded at the end. Technical free throws and score corrections are excluded from margin.':'')+'</p></details>';
 }).join('');
}
function signedMargin(n){return (n>0?'+':'')+n;}
function scoreSources(g){
 const log=M.activeLog(g);
 if(!log.length)return '';
 const profiles=['offense','defense'].map(side=>B.scoringProfile(log,side));
 const rows=[];
 for(const [key,label] of [['paint','Paint · located'],['second','Second chance'],['after','Off turnovers']]){
  if(profiles.some(p=>p[key]))rows.push([label,...profiles.map(p=>p[key])]);
 }
 for(const [key,label] of [['transition','Transition'],['half','Half court*'],['ato','After timeout · tagged']]){
  if(profiles.some(p=>p[key].n))rows.push([label,...profiles.map(p=>p[key].n?p[key].points+' / '+p[key].n+' · '+p[key].ppp+' PPP':'—')]);
 }
 return rows.length?'<details><summary>Scoring breakdown</summary>'+statsTable(['Points or points per possession',g.team,g.opponent],rows)+
 '<p class="field-note">Categories overlap. *Half court estimates possessions tracked for transition without a transition tag.</p></details>':'';
}
function zoneRead(shots,side,jersey){
 const zones=B.zones(shots);
 if(!zones.length)return '<p class="field-note">Shot zones &amp; heat map appear after a shot is placed on the court. Quick Entry skips locations.</p>';
 const previous=current.season?games.filter(g=>g.status==='completed'&&g.id!==current.id&&g.team===current.team&&g.season===current.season&&
  g.trackingProgram===current.trackingProgram&&g.gameDate<=current.gameDate&&(side==='offense'||g.opponent===current.opponent)):[];
 const prior=B.zones(previous.flatMap(g=>shootingAttempts(g.possessions,side,[],jersey)));
 const cells=new Map();
 for(const {spot:{x,y}} of shots){
  const key=Math.min(9,Math.floor(x/50))+10*Math.min(7,Math.floor(y/52.5));
  cells.set(key,(cells.get(key)||0)+1);
 }
 const max=Math.max(...cells.values());
 const marks=[...cells].map(([key,n])=>{
  const x=key%10*50+25,y=Math.floor(key/10)*52.5+26;
  return `<circle cx="${x}" cy="${y}" r="23" fill="#b92d16" opacity="${.25+.75*n/max}"/><text x="${x}" y="${y+6}" fill="${n/max>.45?'white':'#172333'}" font-size="18" font-weight="700" text-anchor="middle">${n}</text>`;
 }).join('');
 return '<details class="zones"><summary>Shot zones & heat map</summary>'+
 statsTable(['Zone','FG','FG%','Share','Pts/shot',...(prior.length?['Season FG']:[])],zones.map(z=>{
  const base=prior.find(x=>x.label===z.label);
  return [z.label,z.made+'/'+z.n,z.fg,z.share,z.pps,...(prior.length?[base?base.fg+' ('+base.n+')':'—']:[])];
 }))+'<p class="field-note">Located attempts only. Darker circles show more shots. '+(prior.length?'Season uses other completed games through this date'+(side==='defense'?' against this opponent':'')+(jersey==='all'?'.':' by jersey number.'):'')+'</p>'+
 court([]).replace('</svg>',marks+'</svg>')+'</details>';
}

function playerShooting(rows,ours){
 const body=rows.map(({jersey,splits})=>{
  const name=jersey?C.playerLabel(current,ours?'us':'opponent',jersey):'Unassigned';
  return `<tr><th scope="row">${esc(name)}</th>${splits.map(s=>`<td>${s.total?`<strong>${s.pct}</strong><small>${s.made}/${s.total}</small>`:'—'}</td>`).join('')}</tr>`;
 }).join('');
 return body?`<div class="table-wrap player-shooting"><table><caption>All players · shooting % and makes / attempts</caption><thead><tr><th>Player</th><th>FG</th><th>2FG</th><th>3FG</th><th>FT</th></tr></thead><tbody>${body}</tbody></table></div>`:'';
}
function teamCourts(log,interactive,technical){
 return ['offense','defense'].map(side=>{
  const ours=side==='offense',roster=ours?current.ourRoster:current.opponentRoster;
  const shots=shootingAttempts(log,side,technical);
  const jerseys=teamJerseys(roster,log,side,technical);
  const rows=shootingRows(jerseys,shots);
  const options=[...jerseys].map(j=>`<option value="${esc(j)}">${esc(C.playerLabel(current,ours?'us':'opponent',j))}</option>`).join('');
  const unknown=rows.some(r=>!r.jersey)?'<option value="">Unassigned</option>':'';
  return `<section class="team-panel">${teamBanner(side)}${interactive?`<label>Shooter
   <select data-chart-side="${side}"><option value="all">All players</option>${options}${unknown}</select></label>`:''}
   <div aria-live="polite">${quickCourt(shots,side)}</div>${foulSummary(log,side)}${playerShooting(rows,ours)}</section>`;
 }).join('');
}
function shotReview(){
 const conflicts=shotConflicts(M.activeLog(current),current.program?.line);
 if(!conflicts.length)return '';
 return `<details><summary>Check ${conflicts.length} saved shot${conflicts.length===1?'':'s'} against the arc</summary>
 <p>Totals use the saved shot value. Review the play before changing the score.</p>
 ${conflicts.map(({p,e,recorded,location})=>{
  const team=p.teamSide==='offense'?current.team:current.opponent;
  const label=esc(team)+' · possession '+p.sequence+' · '+(e.type.startsWith('made')?'Made ':'Missed ')+recorded+' · spot suggests '+location;
  return current.transferLocked?'<p>'+label+'</p>':button(label,'edit','','data-id="'+esc(p.possessionId)+'"');
 }).join('')}</details>`;
}
function quickShotCharts(game){
 const panels=teamCourts(liveShotLog(game),true,game.technicalFreeThrows);
 return `<section class="shot-report quick-courts"><h3>Shot charts</h3>
 <p class="field-note">● Made · × Missed · Percentages include all recorded attempts. Only located shots appear on the court.</p>
 <div class="report-columns">${panels}</div>${game===current?shotReview():''}${game===current&&!current.transferLocked&&M.missingScorers(current).length?button('Assign uncredited shots','missing-scorers'):''}</section>`;
}
document.addEventListener('change',e=>{
 const select=e.target;
 if(!select.matches('select[data-chart-side]'))return;
 const shots=shootingAttempts(liveShotLog(quickGame),select.dataset.chartSide,quickGame.technicalFreeThrows,select.value);
 select.closest('section').querySelector('[aria-live]').innerHTML=quickCourt(shots,select.dataset.chartSide,select.value);
});
function quickCourt(events,side,jersey='all'){
 const shots=plottedShots(events);
 const unlocated=events.filter(e=>/^(made|miss)[23]$/.test(e.type)).length-shots.length;
 const splits=shootingSplits(events).map(({label,made,total,pct})=>
  `<div><span>${label}%</span><strong>${pct}</strong><small>${made} / ${total}</small></div>`).join('');
 return `<figure><figcaption>${shots.length?shots.length+' charted field goal attempt'+(shots.length===1?'':'s'):'No charted shots'}${unlocated?' · '+unlocated+' without location':''}</figcaption>${court(shots)}</figure><div class="shooting-splits">${splits}</div>${zoneRead(shots,side,jersey)}`;
}
function statsTable(headers,rows){
 const cells=(tag,data)=>'<tr>'+data.map(v=>'<'+tag+'>'+esc(v)+'</'+tag+'>').join('')+'</tr>';
 return '<div class="stat-scroll"><table><thead>'+cells('th',headers)+'</thead><tbody>'+rows.map(r=>cells('td',r)).join('')+'</tbody></table></div>';
}
function breakdown(g){
 const log=M.activeLog(g);
 return [B.study(log,'offense',g.technicalFreeThrows),B.study(log,'defense',g.technicalFreeThrows)];
}
function compareStats(g,keys){
 const [us,opp]=breakdown(g);
 return statsTable(['',g.team,g.opponent],Object.entries(keys).map(([k,label])=>[label,us[k],opp[k]]));
}
function gameBrief(g,{checkpointId,interval=true,quick=false}={}){
 const log=M.activeLog(g);
 if(liveBoard(g)&&log.at(-1)?.possessionId===current?.possessions.at(-1)?.possessionId)return '<p>Rebound pending · game comparison will refresh after the play.</p>';
 const edges=B.scoringEdges(log,g.technicalFreeThrows);
 const trends=B.opponentRead(log,g.trackingGaps);
 const since=interval?B.sinceTimeout(g,checkpointId):null;
 const sign=n=>n>0?'+'+n:String(n);
 const edge=(row,label,tone)=>row?'<div class="'+tone+'"><b>'+label+'</b> '+esc(row.label)+' <strong>'+sign(row.diff)+'</strong></div>':'';
 const summary=edge(edges.find(x=>x.diff<0),'Trailing in','behind')+edge(edges.find(x=>x.diff>0),'Leading in','ahead');
 const table=edges.length?'<details><summary>Game difference · points</summary>'+
  statsTable(['Category',g.team,g.opponent,'Margin'],edges.map(r=>[r.label,r.us,r.them,sign(r.diff)]))+
  '<p class="field-note">Categories overlap. Counts use recorded plays only. Paint needs a location, transition needs a tag and second chances need a recorded rebound. Score corrections are excluded.</p></details>':'';
 let impact='';
 if(since){
  const parts=[];
  if(since.gap)parts.push('Tracking gap · comparison paused');
  else{
   parts.push('Us '+since.us+' – '+since.them+' them');
   if(since.ours)parts.push('Turnovers '+since.losses+' / '+since.ours+' offensive possessions');
   if(since.theirs)parts.push('Stops '+since.stops+' / '+since.theirs+' defensive possessions');
   if(since.ppp)parts.push('Points allowed per possession · 5 before vs 5 after '+since.ppp.map(x=>x.toFixed(2)).join(' → '));
  }
  impact='<p><b>Since last timeout report</b> · '+parts.join(' · ')+'</p>';
 }
 const opponent=trends.length?'<p><b>'+esc(g.opponent)+' · last '+trends[0].n+' trips</b> · '+trends.map(r=>esc(r.text)).join(' · ')+'</p>':'';
 const targets=interval?P.standards(g):[];
 const ready=targets.filter(r=>r.status!=='Pending');
 const goals=targets.length?'<p><b>Program standards</b> · '+ready.filter(r=>r.status==='On target').length+' of '+ready.length+' assessed goals met'+(ready.length<targets.length?' · '+(targets.length-ready.length)+' pending':'')+'</p>':'';
 const run=quick&&interval?A.snapshot(g).live.find(h=>h.key.startsWith('run:')):null;
 const streak=run?'<p><b>'+esc(run.title)+'</b></p>':'';
 if(!table&&!opponent&&!impact&&!goals&&!streak)return '';
 return '<section class="game-brief"><h3>Game read · recorded plays</h3>'+streak+impact+'<div class="edge-grid">'+summary+'</div>'+opponent+goals+table+'</section>';
}
function factors(g){
 const rows=[
  ['efg','Shooting efficiency','Effective field goal percentage gives made threes 1½ times the weight of made twos. Higher is better.'],
  ['toRate','Turnover percentage','Turnovers divided by possessions. Lower is better.'],
  ['orb','Offensive rebounds secured','Offensive rebounds divided by all known rebounds on that team’s misses. Missing outcomes hide this rate.'],
  ['ftRate','Free throw attempts per field goal attempt','Free throw attempts divided by field goal attempts, expressed as a percentage. This measures how often a team gets to the line.'],
  ['unknown','Misses with unknown rebound','Misses with no rebound or dead-ball outcome. A known team rebound counts even when the player is unknown.']
 ];
 const [a,b]=breakdown(g);
 const {boards}=B.coverage(g);
 const visible=rows.filter(([k])=>{
  if(k==='unknown')return boards&&(a.unknown||b.unknown);
  if(k==='orb')return boards;
  if(k==='efg'||k==='ftRate')return a.fg.total||b.fg.total;
  return true;
 });
 return '<h3>'+(visible.length>=4?'Four factors':'Tracked rates')+'</h3><div class="stat-scroll"><table><thead><tr><th>Tap a stat for help</th><th>'+esc(g.team)+'</th><th>'+esc(g.opponent)+'</th></tr></thead><tbody>'+
  visible.map(([k,label,help])=>'<tr><td><details><summary>'+label+'</summary><p>'+help+'</p></details></td><td>'+esc(a[k])+'</td><td>'+esc(b[k])+'</td></tr>').join('')+'</tbody></table></div>';
}
function situations(game){
 const [ours,theirs]=breakdown(game);
 const labels=new Set([...ours.groups,...theirs.groups].map(r=>r.label));
 if(!labels.size)return '<p>No situations recorded in this range.</p>';
 return '<p>One possession can appear in several situations.</p>'+[...labels].map(label=>{
  const results=[ours,theirs].map((team,i)=>{
   const r=team.groups.find(row=>row.label===label);
   return r?'<p>'+esc(i?game.opponent:game.team)+' scored '+r.points+' points in '+r.n+' possession'+(r.n===1?'':'s')+' · '+(r.points/r.n).toFixed(2)+' per possession</p>':'';
  }).join('');
  return '<details class="coach-fold"><summary>'+esc(label==='ATO'?'After a timeout':label==='First 4 per period'?'First four possessions of each period':label==='Latest 4 per period'?'Most recent four possessions of each period':label)+'</summary>'+results+'</details>';
 }).join('');
}
function coachView(game,scope){
 const tiles=quickTiles(game),score=tiles.find(t=>t.id==='score'),delta=score.us-score.opp;
 const lead=delta?'Score':'Tied';
 const log=M.activeLog(game),pending=liveBoard(game)&&log.at(-1)?.possessionId===current?.possessions.at(-1)?.possessionId;
 const edges=B.scoringEdges(log,game.technicalFreeThrows);
 const good=[],watch=[];
 const alerts=scope==='all'&&!pending?A.snapshot(game).live:[];
 for(const h of alerts){
  if(h.key.startsWith('run:'))(h.side==='offense'?good:watch).push(h.title);
  else if(h.key.startsWith('foul:offense:'))watch.push(h.title);
 }
 const advantage=edges.find(r=>r.diff>0),deficit=edges.find(r=>r.diff<0);
 if(advantage)good.push(advantage.label+' · '+advantage.us+' to '+advantage.them);
 if(deficit)watch.push(deficit.label+' · '+deficit.us+' to '+deficit.them);
 const opponent=B.opponentRead(log,game.trackingGaps).find(r=>r.text.startsWith('#'));
 if(opponent)watch.push(game.opponent+' · '+opponent.text+' in the last '+opponent.n+' possessions');
 for(const h of alerts)if(h.key.startsWith('standard:'))watch.push(h.title);
 const size=A.settings(game).kill||3,{streak:count,kills}=B.stops(log,size);
 const next=size-count%size,progress=count%(2*size);
 const term=game.program?.kill||'Kill',target=progress>=size?'double '+term:term;
 if(count>=2)good.push(count+' straight defensive stops');
 const panel=(label,values,tone)=>'<section class="'+tone+'"><h3>'+label+'</h3>'+values.slice(0,3).map(x=>'<p>'+esc(x)+'</p>').join('')+'</section>';
 const comparison=tiles.filter(t=>game.quickStats.includes(t.id)&&!['score','kills'].includes(t.id))
  .map(t=>[t.id==='ppp'?'Points per possession':t.label,t.us,t.opp]);
 const boards=boardCreditLink(game,scope);
 const shots=scope==='all'&&!game.transferLocked?M.missingScorers(game).length:0;
 const unknown=B.reboundMode(game)==='off'?0:breakdown(game).reduce((n,x)=>n+x.unknown,0);
 const cleanup=boards||shots||unknown?'<details class="coach-fold"><summary>Data cleanup</summary>'+
  (unknown?'<p>'+unknown+' missed shots have no rebound outcome. Review those possessions before relying on rebounding percentages.</p>':'')+
  (scope==='all'?reviewLink(game):'')+boards+(shots?button('Assign uncredited shots · '+shots,'missing-scorers'):'')+'</details>':'';
 return '<section class="coach-view"><div class="coach-score"><div>'+esc(game.team)+'<strong>'+score.us+'</strong></div><b>'+lead+'</b><div>'+esc(game.opponent)+'<strong>'+score.opp+'</strong></div></div>'+
  (pending?'<p>Rebound pending. Finish the play to update trends.</p>':
   '<div class="coach-signals">'+panel('What’s working',good.length?good:['No clear advantage yet.'],'plus')+panel('Watch closely',watch.length?watch:['No clear concern yet.'],'minus')+'</div>')+
  (comparison.length?statsTable(['Team comparison',game.team,game.opponent],comparison):'')+
  (!pending&&game.quickStats.includes('kills')?'<div class="coach-stops"><strong>'+count+' straight stops</strong> · '+esc(term)+' × '+kills+' · '+next+' more for '+esc(target)+'<div aria-hidden="true">'+Array.from({length:2*size},(_,i)=>'<i class="'+(i<progress?'filled':'')+'"></i>').join('')+'</div></div>':'')+
  (unknown?'<small>Rebound rates incomplete · '+unknown+' missing outcome'+(unknown===1?'':'s')+'</small>':'')+
  '<details class="coach-fold"><summary>Advanced view</summary>'+gameBrief(game,{interval:scope==='all',quick:true})+overview(game)+factors(game)+'</details>'+cleanup+'</section>';
}
function defenseRead(g){
 const {boards,detail}=B.coverage(g);
 const s=B.stops(M.activeLog(g),A.settings(g).kill||3);
 return `<h3>Our defense · ${s.streak} straight stops</h3><p>${s.kills} kills on ${s.chances} chances (${s.rate}) · ${s.doubles} double kills · best streak ${s.best}</p>
 <p>${boards?s.lostBoards+' kill chances lost with a second chance. ':''}We scored ${s.after} points on ${s.converted} trips after kills.</p>`+
 compareStats(g,{turnovers:'Turnovers',after:'Points off turnovers',...(detail?{live:'Live ball',dead:'Dead ball',livePts:'Off live-ball turnovers'}:{}),...(boards?{second:'Second-chance points',multiple:'Trips with multiple OREBs'}:{})})+groupReport(g,'types','Turnover causes');
}
function groupReport(g,key,title){
 const rows=breakdown(g).flatMap((team,i)=>team[key].map(r=>[i?g.opponent:g.team,r.label,r.n,r.points,(r.points/r.n).toFixed(2)]));
 if(!rows.length)return '';
 const shot=key==='quality',to=key==='types';
 return '<h3>'+title+'</h3>'+statsTable(to?['Team','Cause','Count']:['Team','Group',shot?'Shots':'Trips','Points',shot?'Pts / shot':'PPP'],to?rows.map(r=>r.slice(0,3)):rows);
}
function lineupReport(game,{live=false,fold=false}={}){
 const log=M.activeLog(game);
 const pending=liveBoard(game)&&log.at(-1)?.possessionId===current?.possessions.at(-1)?.possessionId;
 if(pending)log.pop();
 const r=B.rotation(log,live?game.lineup:null);
 if(!r.units.length&&!r.latest)return fold||!B.config(game).lineups?'':'<p>No complete lineups in this range. Tap Choose five during a game to start tracking.</p>';
 const {latest,prior,leaders}=r;
 const ppp=v=>v==null?'—':v.toFixed(2);
 const margin=n=>n>0?'+'+n:String(n);
 const names=row=>row.players.map(j=>C.playerLabel(game,'us',j)).join(' / ');
 const rate=n=>n.off?Math.round(100*n.losses/n.off)+'%':'—';
 const counts=u=>u.off+' / '+u.def;
 const efficiency=(label,rows,describe=u=>u.key)=>statsTable([label,'O / D trips','Points','+/−','Off PPP','Def PPP','Net PPP','TO','TO%','Forced TO'],
  rows.map(u=>[describe(u),counts(u),u.scored+'–'+u.allowed,margin(u.margin),ppp(u.offense),ppp(u.defense),ppp(u.net),u.losses,rate(u),u.forced]));
 const boardRows=r.units.map(u=>[u.key,u.oreb,u.dreb,u.conceded,u.unknown,
  u.unknown||!(u.dreb+u.conceded)?'—':Math.round(100*u.dreb/(u.dreb+u.conceded))+'%']);
 const notes=[];
 if(leaders.off)notes.push('Most points scored per possession · '+leaders.off.key+' · '+ppp(leaders.off.offense)+' over '+leaders.off.off+' trips');
 if(leaders.def)notes.push('Fewest points allowed per possession · '+leaders.def.key+' · '+ppp(leaders.def.defense)+' over '+leaders.def.def+' trips');
 if(leaders.pair)notes.push('Largest scoring advantage per possession for a pair · '+names(leaders.pair)+' · '+ppp(leaders.pair.net)+' across '+counts(leaders.pair)+' offensive / defensive possessions');
 const roster=new Map((game.ourRoster||[]).map(p=>[String(p.jersey),p.name]));
 const playerList=(u,compare)=>'<ul class="floor-list">'+u.players.map(j=>{
  const incoming=compare&&!compare.players.includes(j);
  return '<li><b>#'+esc(j)+'</b><span>'+esc(roster.get(j)||'No name on file')+'</span>'+(incoming?'<em>IN</em>':'')+'</li>';
 }).join('')+'</ul>';
 const change=(a,b)=>a.players.filter(j=>!b.players.includes(j)).map(j=>esc(C.playerLabel(game,'us',j))).join(', ');
 const difference=u=>!u.off&&!u.def?'':u.margin===0?'Even':margin(u.margin);
 const fraction=(n,d)=>d?n+' of '+d:'—';
 const metrics=u=>[
  ['Scoring possessions',fraction(u.scoringTrips,u.off)],
  ['Defensive stops',fraction(u.stops,u.def)],
  ['Our turnovers',u.off?u.losses:'—'],
  ['Offensive rebounds',u.off?u.oreb:'—'],
  ['Offensive rebounds allowed',u.def?u.conceded:'—']
 ];
 const scoreCard=(u,title)=>{
  if(!u.off&&!u.def)return '<div class="unit-start"><strong>Ready for the next play</strong><p>Stats start after this five completes a possession.</p></div>';
  return '<div class="unit-result"><div class="unit-score"><div><span>'+title+'</span><strong aria-label="We scored '+u.scored+' and allowed '+u.allowed+'">'+u.scored+' – '+u.allowed+'</strong></div><b class="'+(u.margin<0?'trailing':'')+'">'+difference(u)+'</b></div>'+
   '<dl>'+metrics(u).slice(0,3).map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>').join('')+'</dl></div>';
 };
 let stretch='',stretchStats='';
 if(latest){
  const both=[latest,prior].filter(Boolean);
  const onFloor=live&&game.lineup?.length===5;
  const full=r.units.find(u=>u.key===latest.key);
  const returned=full&&(full.off+full.def>latest.off+latest.def);
  const changes=prior?'<div class="unit-change"><span><b>In</b> '+change(latest,prior)+'</span><span><b>Out</b> '+change(prior,latest)+'</span></div>':'';
  stretch='<div class="unit-summary"><div><h3>'+(onFloor?'On the floor':'Latest tracked five')+'</h3>'+playerList(latest,prior)+'</div>'+
   scoreCard(latest,prior?'Since the substitution':'This stretch')+'</div>'+changes;
  if(prior){
   stretch+='<details class="unit-compare"><summary>Previous five · '+prior.scored+' – '+prior.allowed+' · '+difference(prior)+'</summary>'+
    '<p>'+esc(names(prior))+'</p>'+statsTable(['','Latest five','Previous five'],[
     ['Our points',latest.scored,prior.scored],['Their points',latest.allowed,prior.allowed],
     ...metrics(latest).map(([label,value],i)=>[label,value,metrics(prior)[i][1]])
    ])+'</details>';
  }
  if(returned)stretch+='<details><summary>All stretches with this five · '+full.scored+' – '+full.allowed+'</summary>'+scoreCard(full,'Combined score')+'</details>';
  stretchStats=efficiency('Stretch',both,u=>u===latest?'Latest':'Previous');
 }
 const story=B.rotationStory(log);
 const label={best:'Our scoring run',straight:'Straight stops',worst:'Opponent run'};
 const moments=story.leaders.map(({key,value,row,count})=>{
  const result=key==='straight'?value+' stops':key==='best'?value+'–0':'0–'+value;
  return `<div class="${key==='worst'?'loss':'gain'}"><small>${label[key]} · ${esc(periodName({...game,period:row.period}))}</small>
   <b>${result}</b>${esc(names(row))}${count>1?'<small>Latest of '+count+' tied stretches</small>':''}</div>`;
 }).join('');
 const timeline=story.stretches.slice().reverse().map(row=>`<div class="five-shift"><strong>${esc(periodName({...game,period:row.period}))} · Us ${row.scored} – ${row.allowed} them · ${margin(row.scored-row.allowed)}</strong>
  <span>${esc(names(row))}</span><small>${row.off} offensive possessions · ${row.losses} TO · ${row.def?row.stops+' stops in '+row.def+' defensive possessions':'No defensive possessions'}</small></div>`).join('');
 const rotationHistory=(moments?'<h3>Runs and stops by five</h3><div class="court-cards">'+moments+'</div>':'')+
  (timeline?'<details class="coach-fold rotation-history"><summary>Every lineup stretch · latest first</summary><small>Recorded possessions only. Runs reset at period breaks, tracking gaps and lineup changes. Technical free throws and score corrections are excluded.</small>'+timeline+'</details>':'');
 const insights=B.lineupInsights(r);
 const signed=v=>(v>=0?'+':'')+v.toFixed(2);
 const sample=u=>u.off+' offense · '+u.def+' defense';
 const cards=[];
 function card(title,u,stat,detail){
  if(u)cards.push(`<article><small>${title}</small><strong>${esc(stat(u))}</strong><span>${esc(names(u))}</span><small>${esc(detail(u))}</small></article>`);
 }
 const net=u=>signed(u.net*10)+' per 10 trips';
 const volume=u=>u.scored+'–'+u.allowed+' · '+sample(u);
 card('Best scoring balance',insights.best,net,volume);
 card('Lowest scoring balance',insights.worst,net,volume);
 card('Fewest points allowed per trip',leaders.def,u=>ppp(u.defense),u=>u.stops+' stops in '+u.def+' trips');
 card('Best defensive rebounding',insights.boards,u=>Math.round(100*u.dreb/(u.dreb+u.conceded))+'%',u=>u.dreb+' of '+(u.dreb+u.conceded)+' rebounds');
 card('Best scoring balance · pair',leaders.pair,net,volume);
 card('Most points scored per trip',leaders.off,u=>ppp(u.offense),u=>u.scored+' points in '+u.off+' trips');
 const highlights=cards.length?'<h3>Lineup comparisons</h3><div class="five-highlights">'+cards.join('')+'</div><small>Balance compares points scored on 10 offensive possessions with points allowed on 10 defensive possessions. At least five trips on each relevant side or five known rebound chances. Tied leaders omitted.</small>':'';
 if(latest&&prior&&latest.off+latest.def){
  const stops=u=>u.def?Math.round(100*u.stops/u.def)+'%':'—';
  const delta=insights.change===null?'Early sample':signed(insights.change*10)+' points per 10 trips';
  stretch+='<div class="five-shift"><strong>Before → after sub · '+delta+'</strong><span>Stops '+stops(prior)+' → '+stops(latest)+' · Turnover rate '+rate(prior)+' → '+rate(latest)+'</span><small>'+sample(prior)+' → '+sample(latest)+'</small></div>';
 }
 const season=latest&&B.seasonFive(game,games,latest.players);
 if(season){
  const full=r.units.find(u=>u.key===latest.key);
  stretch+='<div class="five-shift"><strong>This five · scoring balance</strong><span>This view '+(full?.net!=null?net(full):'—')+' · Season '+net(season)+'</span><small>'+season.games+' other games · '+sample(season)+'</small></div>';
 }
 const note='<p class="field-note">'+r.covered+' of '+r.total+' possessions with all five players recorded. Each possession counts for the five on the court when it ended. A stretch ends when the lineup changes. Technical free throws and score adjustments are excluded. Short stretches can swing quickly.</p>';
 if(!r.covered)return '<section class="rotation-read">'+stretch+(pending?'<p>Rebound pending</p>':'')+'</section>';
 const summary=notes.map(n=>'<p><strong>'+esc(n)+'</strong></p>').join('')+
  '<p class="field-note">Leaders require two groups with at least '+B.lineupMinimum+' possessions on offense or defense. Pairs need that many on both ends. Ties have no ranking.</p>';
 const details=note+summary+stretchStats+efficiency('Our five',r.units)+
  '<details><summary>Rebounding by lineup</summary>'+statsTable(['Our five','OREB','DREB','Opp OREB','Unknown','DREB%'],boardRows)+'<p>Missing rebound outcomes on opponent field goal misses hide DREB%.</p></details>'+
  '<details><summary>Player pairs · possessions together</summary>'+efficiency('Pair',r.pairs,names)+'</details>'+
  '<details><summary>Players · on and off the floor</summary><p>Team results across tracked lineups. Teammates and opponents can change between stretches.</p>'+
  statsTable(['Player','On O / D','On +/−','Offense PPP','Defense PPP','On net','Bench O / D','Bench net'],r.individuals.map(u=>[names(u),counts(u),margin(u.margin),ppp(u.offense),ppp(u.defense),ppp(u.net),counts(u.bench),ppp(u.bench.net)]))+'</details>';
 return '<section class="rotation-read">'+(pending?'<p>Pending rebound excluded.</p>':'')+stretch+(r.covered<r.total?'<small>Lineups recorded for '+r.covered+' of '+r.total+' possessions.</small>':'')+
  rotationHistory+highlights+'<details class="coach-fold"><summary>Advanced lineup stats</summary>'+details+'</details></section>';
}
function swing(g,full=true){
 return flowRead(g)+(full?benchDashboard(g):'');
}
function planRead(g){
 const periods=g.gameFormat==='Halves'?2:4,done=g.period-1;
 let html=programRead(g)+objectiveCards(g);
 if(done>0&&done<periods){
  const through={...g,period:done};
  for(const key of ['possessions','technicalFreeThrows','objectiveEvents'])through[key]=(g[key]||[]).filter(p=>p.period<=done);
  const pace=O.rows(through).filter(o=>o.automatic&&!o.incomplete&&o.unit!=='percentage'&&['minimum','maximum'].includes(o.goalType));
  if(pace.length)html+='<h3>Regulation pace through period '+done+'</h3>'+statsTable(['Goal','Projected','Target'],pace.map(o=>[o.label,(o.value*periods/done).toFixed(1),o.target]));
 }
 return html+button('Three adjustments · present to team','adjustments');
}
let quickGame;
function showQuick(tab='Overview',scope='all'){
 if(tab==='Game plan')scope='all';
 const game=quickGame=B.windowGame(current,scope),log=M.activeLog(game);
 const cfg=B.config(current);
 const tabs=['Overview','Shooting','Defense','Players','Lineups','Momentum','Situations','Game plan'].filter(name=>{
  if(name===tab)return true;
  if(name==='Lineups')return cfg.lineups||log.some(p=>p.lineup?.length);
  if(name==='Game plan')return current.objectives?.length;
  return true;
 });
 const ranges=[['all','Game to date'],['first','First half'],['second','Second half'],...Array.from({length:current.period},(_,i)=>[String(i+1),'Period '+(i+1)]),['last5','Last 5 trips combined'],['last10','Last 10 trips combined']];
 const content=()=>{
  switch(tab){
   case 'Shooting':return quickShotCharts(game)+groupReport(game,'quality','Shot quality');
   case 'Defense':return defenseRead(game);
   case 'Players':return extraReview(game,scope)+impactReport(game)+boardCreditLink(game,scope)+playerBoards(liveShotLog(game))+['offense','defense'].map(side=>{
    const ours=side==='offense',jerseys=teamJerseys(ours?game.ourRoster:game.opponentRoster,liveShotLog(game),side,game.technicalFreeThrows);
    return teamBanner(side)+playerShooting(shootingRows(jerseys,shootingAttempts(liveShotLog(game),side,game.technicalFreeThrows)),ours);
   }).join('');
   case 'Lineups':return lineupReport(game,{live:scope==='all'&&game.status==='live'});
   case 'Momentum':return swing(game,scope==='all');
   case 'Game plan':return planRead(game);
   case 'Situations':return scoreSources(game)+situations(game);
   default:return coachView(game,scope);
  }
 };
 modal('Quick Stats',`<nav class="stat-nav quick-tabs">${tabs.map(t=>`<button data-tab="${t}" class="${tab===t?'active':''}">${t}</button>`).join('')}</nav>
 <select aria-label="Time range" id="scope" ${tab==='Game plan'?'disabled':''}>${ranges.map(([k,v])=>`<option value="${k}" ${scope===k?'selected':''}>${v}</option>`).join('')}</select>
 ${game.trackingGaps?.some(x=>!x.resolved)?'<p>Tracking gap · totals may be incomplete.</p>':''}${content()}`,periodName(current)+(tab==='Overview'?' · Coach view':''));
 $('scope').onchange=e=>showQuick(tab,e.target.value);
 for(const b of $('modalBody').querySelectorAll('[data-tab]'))b.onclick=()=>showQuick(b.dataset.tab,scope);
 $('modal').scrollTop=0;
}
function overview(game){const tiles=quickTiles(game),ids=current.quickStats.filter(id=>tiles.some(t=>t.id===id));return `<div class="quick-grid">${tiles.filter(t=>ids.includes(t.id)).map(t=>`<article class="quick-tile"><h3>${esc(t.label)}</h3><div class="pair"><span><small>Us</small><strong>${esc(t.us)}</strong></span><span><small>Opponent</small><strong>${esc(t.opp)}</strong></span></div></article>`).join('')}</div><details><summary>How stats are counted</summary><p class="field-note">Game-to-date shooting includes the unfinished possession. Filtered ranges use completed trips. Tag groups overlap; untracked tags are not proof that an action did not happen. Score corrections do not change points per possession.</p></details><details><summary>Choose my stats · up to eight</summary><div class="check-grid" id="quickChoices">${tiles.map(t=>`<label><input type="checkbox" value="${esc(t.id)}" ${ids.includes(t.id)?'checked':''}>${esc(t.label)}</label>`).join('')}</div>${button('Save quick card','save-quick','primary')}</details>`;}
function list(items,empty){return '<ul>'+(items.length?items:[empty]).map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>';}
function showReport(title='Game report',reportPeriod=current.period,checkpointId=null,reused=false){const reportGame={...current,period:reportPeriod},r=M.gameReport(reportGame,{period:reportPeriod,checkpointId,reused}),a=r.analytics,review=r.review,context=r.context,priority=context.primary;if(current.status==='live'){showHuddleReport(title,reportGame,r,checkpointId);return;}modal(title,`${reportBrand(current.team,current.season)}${practice||current.practice?'':button('Coach & player PDFs','final-brief','primary')}${button('Explore analytics','analytics','mint')}<div class="report-banner"><small>${esc(current.team)} vs. ${esc(current.opponent)} · ${esc(periodName(reportGame))}</small><h3>${r.score.our} – ${r.score.opponent}</h3><span class="report-priority-status">${esc(priority.status||'Updated from recorded plays')}</span><strong>${esc(priority.title)}</strong><p>${esc(priority.action)}</p><p><small>${esc(priority.evidence)} ${esc(priority.sample)}</small></p></div>${qualityNotice(r.quality,!current.transferLocked)}${gameBrief(r.objectiveGame,{checkpointId})}${scoreSources(r.objectiveGame)}${impactReport(r.objectiveGame)}${factors(r.objectiveGame)}${defenseRead(r.objectiveGame)}${swing(r.objectiveGame)}${lineupReport(r.objectiveGame)}${groupReport(r.objectiveGame,'groups','Situations')}${groupReport(r.objectiveGame,'quality','Shot quality')}${button('Build next practice','practice-next')}${boardCreditLink(current)}${playerBoards(M.activeLog(r.objectiveGame))}${flowRead(r.objectiveGame)}${programRead(r.objectiveGame)}${chartReport(r.objectiveGame)}${renderReportContext(context)}${creditReport(r.objectiveGame.possessions)}${technicalReport(r)}${(r.objectiveGame.objectives||[]).some(o=>o.active!==false)?'<h3 class="report-section">Game-plan objectives · game to this report</h3>'+objectiveCards(r.objectiveGame):''}<div class="section-heading"><h3>Game to date</h3></div><div class="quick-grid"><article class="quick-tile"><h3>Our offense</h3><strong>${a.offense.points} points / ${a.offense.possessions} possession${a.offense.possessions===1?'':'s'}</strong><p class="field-note">${a.offense.ppp==null?'—':a.offense.ppp.toFixed(2)} points per possession · ${a.offense.paintTouches} paint touches · ${a.offense.offensiveRebounds} OREB · FT ${a.offense.freeThrowsMade}/${a.offense.freeThrowsAttempted}</p></article><article class="quick-tile"><h3>Our defense</h3><strong>${a.defense.points} allowed / ${a.defense.possessions} possession${a.defense.possessions===1?'':'s'}</strong><p class="field-note">${a.defense.ppp==null?'—':a.defense.ppp.toFixed(2)} points allowed per possession · ${a.intelligence.kills.total} kills · ${a.intelligence.kills.longestStops} longest stop run · Opp FT ${a.defense.freeThrowsMade}/${a.defense.freeThrowsAttempted}</p></article></div><div class="report-columns"><article><h3>Game-to-date strengths</h3>${list(review.keepDoing,'No repeatable positive pattern is supported by this sample yet.')}</article><article><h3>Game-to-date concerns</h3>${list(review.address,'No clear concern is supported by the recorded sample yet.')}</article></div>${review.playerAlerts.length?'<h3 class="report-section">Player alerts</h3>'+list(review.playerAlerts.map(p=>p.text),''):''}${r.decision.watchlist.length?'<h3 class="report-section">Scouting watchlist</h3>'+r.decision.watchlist.map(w=>'<article class="report-pattern"><strong>'+esc(w.title||w.label)+'</strong><p>'+esc(w.evidence)+'</p><small>'+esc(w.sample)+'</small></article>').join(''):''}${review.adjustments.length?'<h3 class="report-section">Since the adjustment</h3>'+review.adjustments.map(m=>'<article class="report-pattern"><strong>'+esc(m.label)+'</strong>'+list(m.rows.map(row=>row.text),'')+'<small>'+esc(m.note)+'</small></article>').join(''):''}<details class="report-section"><summary>More tracked patterns</summary>${a.intelligence.insights.map(i=>'<article class="report-pattern"><strong>'+esc(i.title)+'</strong><p>'+esc(i.text)+'</p></article>').join('')}</details>${r.scout?'<details><summary>Scouting plan vs. recorded results</summary><p class="field-note">Scouting notes loaded onto this device. Free-text plans are not automatically graded.</p>'+r.scout.rows.map(row=>'<article class="report-pattern"><strong>'+esc(row.title)+' · '+esc(row.status.replaceAll('_',' '))+'</strong><p>'+esc(row.planned)+'</p><p>'+esc(row.actual)+'</p></article>').join('')+'</details>':''}${a.playerTotals.length?'<details><summary>Player totals</summary>'+playerReport(r.objectiveGame,a.playerTotals)+'</details>':''}<p class="field-note">${esc(review.coverage)}</p>${current.finalScore&&(current.finalScore.our!==a.offense.points||current.finalScore.opponent!==a.defense.points)?'<p class="field-note">Confirmed final score can differ from recorded-possession points because of corrections, score-only adjustments or missing possessions. Editing a possession does not change the confirmed final score.</p>':''}<div class="form-footer no-print">${button('Review possessions','review')}${button('Print / save PDF','print')}${button('Back to tracking','close','primary')}</div>`,current.status==='completed'?'Postgame · saved on this iPad':'Timeout / period · local analysis');}
function showReview(){const entries=M.activeLog(current).map((p,i)=>({p,i})).filter(e=>logSide==='all'||e.p.teamSide===logSide),pages=Math.max(1,Math.ceil(entries.length/10));logPage=Math.min(logPage,pages-1);modal('Review possessions',`${!current.transferLocked?'<div class="actions recovery-actions">'+button('Add possession','add-recovered')+button('Mark tracking gap','mark-gap')+button('Assign missing scorers','missing-scorers')+'</div>':''}${qualityNotice(M.trackingQuality(current),false)}${gapList()}<div class="log-toolbar">${['all','offense','defense'].map(s=>button(s==='all'?'Timeline':s==='offense'?'Offense':'Defense','log-side',logSide===s?'primary':'',`data-side="${s}"`)).join('')}</div><p class="field-note">${entries.length} possessions · page ${logPage+1} of ${pages}</p>${entries.slice(logPage*10,logPage*10+10).map(({p,i})=>`<article class="possession-row ${p.teamSide}"><strong>${esc(possessionOutcome(p))}</strong><small>${p.teamSide==='offense'?'Offense':'Defense'} · possession ${p.sequence} · period ${p.period}</small><p class="possession-detail">${esc(possessionDetails(p))}</p>${p.recovered?'<small>Recovered missed possession</small>':''}${p.revision?'<small>Corrected · revision '+p.revision+'</small>':''}${current.transferLocked?'':button('Edit possession','edit','',`data-id="${esc(p.possessionId)}"`)}${current.status==='live'&&!current.transferLocked&&(p.turnover||p.forcedTurnover||(p.teamSide==='offense'?p.points>0:p.playEvents.some(e=>/^made[23]$/.test(e.type))))?button('Player / breakdown','credit-edit','',`data-id="${esc(p.possessionId)}"`):''}</article>`).join('')||'<p class="field-note">No possessions in this view yet.</p>'}<div class="form-footer">${logPage?button('Previous','log-prev'):''}${logPage+1<pages?button('Next','log-next'):''}${button('Close','close','primary')}</div>`);}
function showMarker(){modal('Mark a coaching adjustment',`<form id="markerForm">${field('Adjustment','markerLabel','','text','required maxlength="80" list="markerNames" placeholder="Switched to 2–3 zone"')}<datalist id="markerNames"><option value="Switched to 2–3 zone"></option><option value="Started pressing"></option><option value="Switching ball screens"></option></datalist><label>Compare<select id="markerSide"><option value="defense">Our defense</option><option value="offense">Our offense</option><option value="both">Both</option></select></label><p class="field-note">Reports compare the last ten recorded possessions before this point with possessions afterward, ending at the next marker. This does not prove the adjustment caused a change.</p><div class="form-footer"><button class="primary" type="submit">Mark now on this iPad</button></div></form>`);$('markerForm').onsubmit=async e=>{e.preventDefault();const label=$('markerLabel').value,side=$('markerSide').value;if(await mutate(g=>M.addMarker(g,label,side)))close();};}
function scoreCheck(g){
 const {score}=M.totals(g);
 const gaps=(g.trackingGaps||[]).filter(x=>!x.resolved).length;
 const rows=M.periodScores(g);
 const ledger=M.scoringLedger(g);
 const flags=['our','opponent'].map(k=>{
  const r=ledger[k],name=esc(k==='our'?g.team:g.opponent);
  const notes=[];
  if(r.unassigned)notes.push(r.unassigned+(r.unassigned===1?' point':' points')+' without a jersey');
  if(r.adjustment)notes.push('scoreboard correction '+(r.adjustment>0?'+':'')+r.adjustment);
  if(r.unexplained||r.credited+r.unassigned+r.adjustment!==score[k])notes.push('shot records and score disagree. Review plays before sharing');
  return notes.length?'<p><b>'+name+'</b> · '+notes.join(' · ')+'</p>':'';
 }).join('');
 const missing=M.missingScorers(g).length,boards=M.missingRebounds(g).length;
 const review=button('Review plays','review')+(missing?button('Shots without a jersey · '+missing,'missing-scorers'):'')+
  (boards?button('Rebounds without a player · '+boards,'missing-boards','','data-scope="all"'):'');
 return `<section class="check-score"><h3>${esc(g.team)} ${score.our} – ${score.opponent} ${esc(g.opponent)}</h3>
 ${statsTable(['Period',g.team,g.opponent],rows.map(r=>[esc(periodName({...g,period:r.period})),r.our,r.opponent]))}
 ${flags}
 ${gaps?'<p role="alert">Tracking gaps · '+gaps+'. Review the missing stretches before sharing stats.</p>':''}
 <div class="actions">${review}</div></section>`;
}
function showFinish(){
 const {score}=M.totals(current);
 modal('Finish and save this game',`<form id="finishForm">${scoreCheck(current)}
 <p>Check the scorebook before saving. You can send the final when you reconnect.</p>
 <div class="form-grid">${field('Our final score','finalOur',score.our,'number','min="0" required')}${field('Opponent final score','finalOpponent',score.opponent,'number','min="0" required')}</div>
 <p role="status" id="finishNote"></p>
 <div class="form-footer">${button('Keep tracking','close')}<button class="mint" type="submit">Finish on this iPad</button></div></form>`);
 const form=$('finishForm'),submit=form.querySelector('[type=submit]');
 function check(){
  const our=Number($('finalOur').value),opp=Number($('finalOpponent').value);
  const changed=our!==score.our||opp!==score.opponent;
  const invalid=[$('finalOur'),$('finalOpponent')].some(input=>!Number.isInteger(input.valueAsNumber)||input.valueAsNumber<0||input.valueAsNumber>999);
  if(invalid){
   $('finishNote').textContent='Enter both scores as whole numbers from 0 to 999.';
   submit.disabled=true;return;
  }
  $('finishNote').textContent=our===opp?'The score is tied. Keep tracking for overtime or correct the score.':changed?'The official score differs from the recorded score. This changes the final only. Player stats and possessions stay the same.':'';
  submit.textContent=changed?'Save different final score':'Finish on this iPad';
  submit.disabled=our===opp;
 }
 form.oninput=check;check();
 form.onsubmit=async e=>{
  e.preventDefault();
  if(submit.disabled)return;
  submit.disabled=true;
  const our=Number($('finalOur').value),opp=Number($('finalOpponent').value);
  if(await mutate(g=>{M.finishGame(g,our,opp);M.recordReportCheckpoint(g,'postgame');})){
   close();showReport('Postgame report',current.period,current.reportCheckpoints.at(-1).id,current.lastReportReused);
  }else{
   check();$('finishNote').textContent=$('storageError').textContent;
  }
 };
}
function showScore(){modal('Score-only adjustment',`<form id="scoreForm"><label>Team<select id="scoreSide"><option value="our">Our team</option><option value="opponent">Opponent</option></select></label>${field('Points to add or subtract','scoreDelta',1,'number','min="-10" max="10" required')}${field('Reason','scoreReason','','text','required maxlength="120" placeholder="Technical free throw / scoreboard correction"')}<p class="field-note">Changes the tracked score. Does not add a possession or change possession PPP.</p><div class="form-footer"><button class="primary" type="submit">Save adjustment</button></div></form>`);$('scoreForm').onsubmit=async e=>{e.preventDefault();const side=$('scoreSide').value,delta=Number($('scoreDelta').value),reason=$('scoreReason').value;if(await mutate(g=>{if(!Number.isInteger(delta)||!delta||Math.abs(delta)>10)throw Error('Choose a non-zero adjustment from −10 to 10.');if(!reason.trim())throw Error('Enter a reason.');g.scoreAdjustments.push({id:M.id('SCORE-'),side,delta,reason:reason.trim().slice(0,120),period:g.period,at:new Date().toISOString()});}))close();};}
function showScout(){const earlier=priorMeetings(current);modal('Rosters & scouting',`${earlier.length?'<details open><summary>Previous meetings</summary>'+scoutSummary(earlier)+button('Print opponent scout','matchup-print')+'</details>':''}<div class="report-columns">${[['Our roster',current.ourRoster],['Opponent roster',current.opponentRoster]].map(([title,players])=>'<article><h3>'+title+'</h3>'+list(players.map(p=>'#'+p.jersey+' · '+p.name),'No roster loaded. Team events remain available.')+'</article>').join('')}</div>${current.scouting?'<h3>Opponent identity</h3><p class="field-note">'+esc(current.scouting.identity||'Not specified')+'</p><h3>Keys to victory</h3><p class="field-note">'+esc(current.scouting.keysToVictory||'Not specified')+'</p>'+(current.scouting.sections||[]).map(s=>'<details><summary>'+esc(s.title)+'</summary><p class="field-note" style="white-space:pre-wrap">'+esc(s.content)+'</p></details>').join(''):'<p class="field-note">No scouting report is attached. Import a CoachSense preparation file when creating the next game to keep those notes available offline.</p>'}`);}
function showEditor(pid){const p=current.possessions.find(p=>p.possessionId===pid&&!p.voided);if(!p)return;editor=M.clone(p);modal('Correct a saved possession',`<form id="editForm"><p class="field-note">${p.teamSide==='defense'?'Defensive':'Offensive'} possession · original sequence ${p.sequence}. A reason and before/after history are saved locally.</p><div class="form-grid">${field('Points','editPoints',p.points,'number','min="0" max="20" required')}${field('Period','editPeriod',p.period,'number','min="1" max="20" required')}${field('Scorer # · optional','editScorer',p.playEvents.find(e=>/^made[123]$/.test(e.type))?.jersey||'','text','maxlength="3" inputmode="numeric" pattern="[0-9]{0,3}"')}</div><div class="editor-flags"><label><input id="editTransition" type="checkbox" ${p.transition?'checked':''}>Transition</label><label><input id="editRight" type="checkbox" ${p.rightHandDrive?'checked':''} ${p.teamSide!=='defense'?'disabled':''}>Right-hand drive allowed</label><label><input id="editTurnover" type="checkbox" ${p.turnover||p.forcedTurnover?'checked':''}>Turnover / forced turnover</label></div><h3>Plays and player credit</h3><p class="field-note">Add one play for every paint touch, rebound or free-throw attempt. For FT possessions, Points must match made FTs plus any made baskets. Deflection jerseys belong to the defensive team; shot/touch/rebound jerseys belong to the offensive team.</p><div id="editorEvents"></div>${button('Add play','edit-add')}${field('Correction reason','editReason','','text','required maxlength="240"')}<details><summary>Correction history</summary>${current.corrections.filter(c=>c.possessionId===pid).map(c=>'<p class="field-note">'+esc(c.at)+' · '+esc(c.reason)+' · '+Number(c.before?.points||0)+' → '+Number(c.after?.points||0)+' points</p>').join('')||'<p class="field-note">No previous corrections.</p>'}</details><div class="form-footer"><button class="primary" type="submit">Save correction on this iPad</button></div></form>`);if(!M.hasFreeThrows(editor))editor.playEvents=editor.playEvents.filter(e=>!/^made[123]$/.test(e.type));renderEditorEvents();$('editForm').onsubmit=async e=>{e.preventDefault();const data=M.clone(editor),reason=$('editReason').value;data.points=Number($('editPoints').value);data.period=Number($('editPeriod').value);data.transition=$('editTransition').checked;data.rightHandDrive=$('editRight').checked;data.turnover=data.teamSide==='offense'&&$('editTurnover').checked;data.forcedTurnover=data.teamSide==='defense'&&$('editTurnover').checked;data.paintTouch=data.playEvents.some(e=>e.type==='paintTouch');data.offensiveRebounds=data.playEvents.filter(e=>e.type==='offensiveRebound').length;if(!M.hasFreeThrows(data)&&data.points>0&&!data.playEvents.some(e=>/^made[123]$/.test(e.type)))data.playEvents.push({type:'made'+data.points,jersey:$('editScorer').value});if(await mutate(g=>M.correctPossession(g,pid,data,reason))){close();showReview();}};}
function renderEditorEvents(){if(!editor)return;const types=M.TAGS.filter(t=>!['transition','rightHandDrive'].includes(t[0])).concat([['miss2','Missed 2'],['miss3','Missed 3'],['andOne','And-one'],['foulRetained','Foul · keeps ball'],['foulFreeThrows','Foul → FTs'],['freeThrows','Free throws'],['ftMade','FT made'],['ftMiss','FT missed'],['made2','Made 2'],['made3','Made 3'],['customTag','Custom tag'],['defenseBreakdown','Defensive breakdown'],['turnoverCommitted','Turnover committed'],['turnoverForced','Turnover forced']]);$('editorEvents').innerHTML=editor.playEvents.map((e,i)=>`<div class="edit-event"><label>Play<select data-edit="type" data-index="${i}">${types.map(([type,label])=>`<option value="${type}" ${e.type===type?'selected':''}>${esc(label)}</option>`).join('')}</select></label><label>Player #<input data-edit="jersey" data-index="${i}" value="${esc(e.jersey||'')}" maxlength="3" inputmode="numeric"></label>${['customTag','defenseBreakdown'].includes(e.type)?`<label>Tag name<input data-edit="label" data-index="${i}" value="${esc(e.label||'')}" maxlength="40"></label>`:'<span></span>'}${button('Remove','edit-remove','',`data-index="${i}"`)}</div>`).join('');}
function readBackup(value){
 const candidates=value?.format==='coachiq-offline-library'?value.games:[value];
 if(!Array.isArray(candidates)||!candidates.length||candidates.length>100)throw Error('Unsupported backup file.');
 if(candidates.some(g=>!!g?.practice!==practice))throw Error('Practice and real games cannot be mixed. Switch workspaces first.');
 const validated=candidates.map(x=>M.validateImportedGame(x));
 if(new Set(validated.map(g=>g.id)).size!==validated.length)throw Error('Duplicate game in backup.');
 return validated;
}
function backupContents(game){
 // Restores start a new local revision and save time, even for identical data.
 const {revision,updatedAt,...data}=game;
 return JSON.stringify(data);
}
function backupLine(g){
 const score=g.finalScore||M.totals(g).score;
 return g.gameDate+' · '+g.team+' '+score.our+' – '+score.opponent+' '+g.opponent+' · '+M.activeLog(g).length+' possessions';
}
async function checkBackup(e){
 const input=e.target,file=input.files[0],note=$('backupStatus');
 if(!file)return;
 input.disabled=true;
 note.textContent='Checking game data…';
 try{
  if(file.size>M.backupLimit)throw Error('Choose a file under 8 MB.');
  const raw=JSON.parse(await file.text());
  const checked=readBackup(structuredClone(raw));
  const originals=raw.format==='coachiq-offline-library'?raw.games:[raw];
  const local=new Map((await listGames()).map(g=>[g.id,g]));
  const missing=[];
  const rows=document.createDocumentFragment();
  let matches=0;
  checked.forEach((g,i)=>{
   const existing=local.get(g.id);
   const line=document.createElement('p'),label=document.createElement('strong');
   const same=existing&&backupContents(existing)===backupContents(originals[i]);
   if(!existing){
    missing.push(g);
    label.textContent='Available to restore';
   }else if(same){
    matches++;
    label.textContent='Matches this device';
   }else{
    label.textContent='Different copy · existing game protected';
   }
   line.append(label,document.createElement('br'),backupLine(g));
   if(existing&&!same)line.append(document.createElement('br'),'On device · '+backupLine(existing));
   rows.append(line);
  });
  const different=checked.length-missing.length-matches;
  note.textContent='Readable backup · '+matches+' matching · '+different+' different · '+missing.length+' missing here. Nothing was imported.';
  if(different)note.append(' Check both copies before switching devices. To keep the latest plays, back up again from the tracking device.');
  if(missing.length&&!current){
   const restore=document.createElement('button');
   restore.className='primary';
   restore.id='restoreMissing';
   restore.textContent='Restore '+missing.length+' missing game'+(missing.length===1?'':'s');
   restore.onclick=async()=>{
    if(restore.disabled)return;
    restore.disabled=input.disabled=true;
    let added;
    try{added=await restoreGames(missing);}
    catch{
     note.textContent='Restore failed. Keep your file, check device storage and select it again.';
     input.disabled=false;
     return;
    }
    input.disabled=false;
    if(!note.isConnected)return;
    close();
    await refresh();
    toast(added.length+' restored. Existing games stayed unchanged.');
   };
   note.append(document.createElement('br'),restore);
  }
  note.append(rows);
 }catch(err){note.textContent='Cannot verify this file. '+(err instanceof SyntaxError?'Choose a CoachSense JSON backup.':err.message);}
 finally{input.value='';input.disabled=false;}
}
async function importFile(file){if(file.size>M.backupLimit)throw Error('Choose a JSON file smaller than 8 MB.');const value=JSON.parse(await file.text());if(value.format==='coachiq-team-link'){teamLink=await putTeamLink(M.cleanTeamLink(value));close();await refresh();toast('CoachSense team names linked. New games now use an exact-name dropdown.');return;}if(value.format==='coachiq-offline-preparation'&&value.schema===1){value.objectives=O.clean(value.objectives);const teams=[...new Set([...(teamLink?.teams||[]),value.team])];teamLink=await putTeamLink(M.cleanTeamLink({format:'coachiq-team-link',schema:1,teams,rosters:!value.season||value.season===teamLink?.season?teamLink?.rosters:[],season:value.season||teamLink?.season||'',schoolName:teamLink?.schoolName||''}));await showNew(value);return;}const validated=readBackup(value);const added=await restoreGames(validated);
 if(added.length===1&&validated.length===1)current=added[0];
 await refresh();
 toast(added.length+' restored · '+(validated.length-added.length)+' already saved. No existing games were overwritten.');
 if(current?.pendingCredit)showCredit();else if(current?.pendingShotCredit)showShotCredit();
}
let preparing=false;
function preparationMessage(message,state='working'){const panel=$('preparationStatus');panel.hidden=false;panel.dataset.state=state;panel.textContent=message;document.querySelectorAll('[data-action="prepare"]').forEach(button=>{button.disabled=preparing;button.textContent=preparing?'Preparing…':ready?'Check again':'Prepare for offline';});}
async function prepare(){if(desk)return toast('Use the standalone iPad app for offline reopening.');if(preparing)return;preparing=true;ready=false;preparationMessage('Starting offline setup…');try{await prepareOffline({openDB,serviceWorker:navigator.serviceWorker,storage:navigator.storage,uuid:()=>crypto.randomUUID(),MessageChannel,version:M.VERSION,onProgress:preparationMessage});ready=true;preparing=false;render();preparationMessage('Offline files and device storage verified. Next: Add to Home Screen, open that icon, and run the airplane-mode close/reopen test.','success');toast('Offline setup checked. Your iPad still needs the airplane-mode test.');}catch(e){ready=false;preparing=false;render();const hint=window.self!==window.top?' Open the link directly in Safari, outside this app.':'';preparationMessage('Offline setup failed: '+e.message+hint,'error');toast('Offline setup did not complete. See the message above.');}}

// Delivery state stays outside the immutable result sent to Apps Script.
const deliveries=new Map(),sending=new Set();
function finalControl(g){
 if(!desk||g.status!=='completed'||g.practice)return '';
 const state=deliveries.get(g.id)?.state;
 if(state==='sent')return '<strong role="status">Saved to CoachSense ✓</strong>';
 if(sending.has(g.id))return '<strong role="status">Sending to CoachSense…</strong>';
 const label=state==='queued'?'Queued · retry now':state==='failed'?'Retry CoachSense send':g.transferLocked?'Send locked final to CoachSense':'Send final to CoachSense';
 return button(label,'send-final','mint');
}
function updateDelivery(g){
 if(current?.id===g.id){
  const target=$('finalControl');
  if(target)target.innerHTML=finalControl(g);
 }
 const match=$('match-'+g.id);
 if(match)match.textContent=(sending.has(g.id)?'Sending to CoachSense…':deliveryLabel(g)||'View final')+' · '+g.team+' '+g.finalScore.our+'–'+g.finalScore.opponent+' '+g.opponent;
 const badge=$('delivery-'+g.id);
 if(badge)badge.textContent=deliveryLabel(g);
}
function deliveryLabel(g){
 return ({queued:'Waiting for connection',failed:'Send needs attention',sent:'Saved to CoachSense ✓'})[deliveries.get(g.id)?.state]||'';
}
async function loadDeliveries(){
 if(!desk)return;
 await Promise.all(games.filter(g=>g.transferLocked).map(async g=>{
  const row=await getGame('DELIVERY-'+g.id);
  if(row&&row.lock===g.exportedAt)deliveries.set(g.id,row);
 }));
}
async function flushFinals(){
 if(!desk||!navigator.onLine)return;
 for(const [id,row] of deliveries){
  if(row.state!=='queued')continue;
  const g=await getGame(id);
  if(g&&g.exportedAt===row.lock)await sendFinal(g,true);
 }
}
async function sendFinal(g=current,background=false){
 if(!desk||!g?.transferLocked||g.status!=='completed'||g.practice||sending.has(g.id))return;
 sending.add(g.id);
 updateDelivery(g);
 const key='DELIVERY-'+g.id;
 const visible=()=>current?.id===g.id&&$('modal').open&&$('deliveryNotice')?.dataset.game===g.id;
 const notice=(title,message,actions='')=>modal(title,'<p id="deliveryNotice" data-game="'+esc(g.id)+'">'+esc(message)+'</p>'+actions);
 const retry=button('Retry','send-final','primary')+button('Save backup','backup');
 let row;
 async function record(state){
  row=await putGame({id:key,lock:g.exportedAt,state},row?.revision||0);
  deliveries.set(g.id,row);
 }
 try{
  const stored=await getGame(g.id);
  if(!stored||stored.revision!==g.revision||stored.exportedAt!==g.exportedAt)throw Error('Reopen the latest saved final.');
  row=await getGame(key);
  if(background&&row?.lock!==g.exportedAt)return;
  if(row?.lock===g.exportedAt&&row.state==='sent'){
   deliveries.set(g.id,row);
   if(visible())close();
   return;
  }
  if(background&&row?.state!=='queued')return;
  if(!background&&(row?.state!=='queued'||row.lock!==g.exportedAt))await record('queued');
  else if(row)deliveries.set(g.id,row);
  if(!navigator.onLine){
   if(!background&&current?.id===g.id)notice('Final saved on this device','Queued. CoachSense will send this locked result when connected here or next time you open Track.',retry);
   return;
  }
  if((!background&&current?.id===g.id)||visible())notice('Sending final','Waiting for CoachSense confirmation…');
  let timer;
  const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Confirmation timed out.')),30000);});
  const msg=await Promise.race([desk.send(JSON.parse(JSON.stringify(stored))),timeout]).finally(()=>clearTimeout(timer));
  try{await record('sent');}catch{
   deliveries.set(g.id,{state:'sent'});
   if(visible())notice('Saved to CoachSense','CoachSense confirmed the result. Local receipt unavailable. Check game history before retrying.');
   return;
  }
  if(visible())notice('Saved to CoachSense',msg,button('Done','close','primary'));
  else toast(g.team+' vs '+g.opponent+' saved to CoachSense.');
 }catch(err){
  if(row?.state==='queued'&&navigator.onLine)await record('failed').catch(()=>{});
  if(visible()||(!background&&current?.id===g.id))notice('Final saved locally',err.message+' Check the connection and retry the same locked result.',retry);
  else toast(g.team+' vs '+g.opponent+' · check final delivery in Game center.');
 }finally{
  sending.delete(g.id);
  updateDelivery(g);
 }
}
async function exportResult(){if(practice)return toast("Practice results stay in practice mode.");if(current.status!=='completed')throw Error('Finish the game first.');if(!current.transferLocked){modal('Export and lock this result',`<p>Export creates a stable final result for CoachSense. After locking, make further corrections in CoachSense after import. Your local game and reports remain available.</p><div class="form-footer">${button('Cancel','close')}${button('Lock & download result','confirm-export','primary')}</div>`);return;}download(current,'CoachSense-result-'+current.id+'.json');}
const help=helpCenter({context:()=>current?{gameOpen:true,ourRosterCount:current.ourRoster.length,opponentRosterCount:current.opponentRoster.length,scorerPrompt:C.settings(current.creditSettings).offense}:{gameOpen:false},setupGuide:()=>{if(current?.pendingCredit||current?.pendingShotCredit){toast('Finish or skip the player prompt before opening the full setup checklist.');return;}guide();}});
const drillUI=drillWorkspace({main:$('main'),toast,download,teams:()=>teamLink?.teams||[],games:()=>games});
$('homeButton').onclick=async()=>{await work;await drillUI.leave();workspace='games';current=null;await refresh();};$('guideButton').onclick=()=>help.open();$('dialogHelpButton').onclick=()=>help.open();$('importFile').onchange=async e=>{try{if(e.target.files[0])await importFile(e.target.files[0]);}catch(e){toast(e.message);}e.target.value='';};
document.addEventListener('click',async e=>{let b=e.target.closest('button[data-action],button[data-close]');if(!b)return;if(b.hasAttribute('data-close')){if(current?.pendingCredit||current?.pendingShotCredit)await mutate(g=>{C.skip(g);C.skipShot(g);});close();return;}const action=b.dataset.action;try{
// A tag save can overlap the next tap. Only replay its intent on the same
// possession, side and control. Never advance a stale tap to the next trip.
if(busy&&b.closest('.tracker')){
 const {id,draft,revision}=current;
 const saved=await work;
 if(!saved||current?.id!==id||current.draft.id!==draft.id||current.draft.teamSide!==draft.teamSide||
    current.pendingCredit||current.pendingShotCredit||$('modal').open||
    (revision!==current.revision&&['ft-board','live-board'].includes(action))||
    (['ft-made','ft-missed'].includes(action)&&M.freeThrowSummary(draft).attempted!==M.freeThrowSummary(current.draft).attempted))return;
 const matching=[...document.querySelectorAll('.tracker button:not(:disabled)')].find(el=>
  el.dataset.action===action&&JSON.stringify(el.dataset)===JSON.stringify(b.dataset));
 if(!matching||matching.closest('[hidden]'))return;
 b=matching;
}
if(action==='extra-pick'||action==='extra-number'){
 const {pid,key,rev,number}=b.dataset;
 const scope=b.closest('.extra-review')?.dataset.scope;
 const assign=async value=>{
  if(!await mutate(g=>B.setExtra(g,pid,key,value,Number(rev)),false,'',false,!scope))return;
  if(scope){
   showQuick('Players',scope);
   const review=document.querySelector('.extra-review');
   if(review)review.open=true;
  }else if(action==='extra-number')close();
  toast('Credit saved',1000);
 };
 if(action==='extra-pick')return assign(number);
 modal('Jersey number','<form id="extraForm"><label>Player #<input id="extraJersey" required inputmode="numeric" pattern="[0-9]{1,3}" maxlength="3"></label><button class="primary" type="submit">Save</button></form>');
 $('extraJersey').focus();
 $('extraForm').onsubmit=e=>{e.preventDefault();assign($('extraJersey').value);};
 return;
}
if(action==='missing-boards')return showBoardCredits(b.dataset.scope);
if(action==='latest-game'){
 await work;
 if(current?.id!==b.dataset.id)return;
 const latest=await getGame(current.id);
 pendingBoard=await pendingRebound(latest);
 current=latest||null;
 $('storageError').hidden=true;
 close();
 await refresh();
 if(current?.pendingCredit)showCredit();
 else if(current?.pendingShotCredit)showShotCredit();
 toast(current?'Latest save loaded. Check the last play before resuming.':'This game was removed in another tab.');
 return;
}
if(action==='timer-reset')return resetTimer();
if(action==='timer-start'){
 paintTimer();
 if(!timerLeft)return;
 if(timerEnd){clearInterval(timerTick);timerEnd=0;}
 else{timerEnd=performance.now()+timerLeft;timerTick=setInterval(paintTimer,200);}
 paintTimer();return;
}
if(action==='workspace-settings')return modal('Settings',`
 <h3>Future games</h3><div class="settings-menu">${button('Coach Board','board-settings')+button('Program setup','program-setup')}${button('CoachSense team link','team-link')}</div>
 <h3>This iPad</h3><div class="settings-menu">${button('Appearance','appearance')}${button('Backups & device check','device-health')}</div>
 <p class="field-note">For the play clock, tracking and alerts, open a game and tap Game settings.</p>`);
if(action==='table-status')return tableStatus(current);
if(action==='set-arrow'||action==='live-arrow'){
 const side=b.dataset.side;
 if(!['our','opponent',''].includes(side))return;
 const saved=await mutate(g=>{
  if(g.status!=='live'||g.transferLocked||g.arrow===side)return false;
  g.arrow=side;
 },false,'',false,true);
 if(action==='set-arrow'&&(saved||current.arrow===side))close();
 return;
}
if(action==='toggle-practice'){
 await work;
 const url=new URL(location.href);
 if(practice)url.searchParams.delete('practice');else url.searchParams.set('practice','1');
 location.assign(url.href);return;
}
if(action==='appearance')return appearance();
if(action==='tour')return tour(Number(b.dataset.step||0));
if(b.dataset.tour)close();
if(action==='print'){prepareReportPrint();window.print();return;}
if(action==='matchup-print'&&current){
 const earlier=priorMeetings(current);
 if(earlier.length)seasonReport(earlier,{...earlier[0],result:'' ,venue:'',league:''});
 return;
}
if(action==='season-labels')return organizeGames();
if(action==='clear-season'){Object.assign(seasonState,{limit:'',venue:'',league:'',result:'',opponent:'',player:''});return seasonScreen();}
if(action==='program-setup')return await programSetup();
if(desk?.board&&!practice){
 if(action==='watch-feed'&&!current)return watchBoard();
 if(action==='share-feed'&&current)return shareBoard();
 if(action==='toggle-feed'&&current?.status==='live'){
  close();
  if(feed)return stopFeed();
  feed={id:current.id,team:current.team,seq:0,label:'Connecting…'};
  boardStatus();
  return broadcast(feed);
 }
}
if(action==='device-health')return await deviceHealth();
if(action==='recover-save')return await recovery();
if(action==='board-review')return reviewMisses();
if(action==='ft-board'){
 if(busy||!ftBoard(current)||Number(b.dataset.revision)!==current.revision)return;
 const saved=await mutate(g=>M.resolveFreeThrowBoard(g,b.dataset.kind,b.dataset.j,Number(b.dataset.revision)));
 if(saved?.pendingCredit)showCredit();
 else if(saved)toast(({offensive:'Offensive rebound',defensive:'Defensive rebound',retain:'Dead ball',change:'Dead ball'})[b.dataset.kind]+' · '+(saved.draft.teamSide==='offense'?saved.team:saved.opponent)+' ball',1500);
 return;
}
if(action==='live-board'){
 const before=pendingBoard,kind=b.dataset.kind;
 if(!liveBoard(current)||busy||Number(b.dataset.revision)!==current.revision)return;
 if(kind==='skip'){
  const saved=await mutate(g=>g.revision===before.revision+1);
  if(saved)toast('Review later · '+(saved.draft.teamSide==='offense'?saved.team:saved.opponent)+' ball');
  return;
 }
 const saved=await mutate(g=>M.resolveBoard(g,before,kind,b.dataset.j));
 if(saved){
  const team=saved.draft.teamSide==='offense'?saved.team:saved.opponent;
  const label={retain:'Dead ball',change:'Dead ball',offensive:'Offensive rebound',defensive:'Defensive rebound'}[kind];
  toast(label+' · '+team+' ball',1500);
 }
 return;
}
if(action==='lineup-read')return showQuick('Lineups');
if(action==='five')return five(b.dataset.out);
if(action==='situation')return mutate(g=>M.toggleSituation(g,b.dataset.label));
if(action==='pulse')return showPulse();
if(action==='final-brief'&&current?.status==='completed'&&!current.practice&&!practice){
 const data=singleData(current,M.activeLog(current));
 modal('Final report','<div id="finalBrief"></div>'+button('Back to game report','back-report'));
 mountRecap($('finalBrief'),data);return;
}
if(action==='back-report'&&current?.status==='completed')return showReport('Postgame report');
if(action==='analytics'){
 await work;
 if(!current)return;
 modal('Game analytics','<div id="gameAnalytics"></div>',current.team+' vs. '+current.opponent);
 mountAnalytics($('gameAnalytics'),current,liveBoard(current));
 $('modal').scrollTop=0;
 return;
}
if(action==='enable-keys'){
 if(busy||current?.id!==quickEntryId)return;
 keysFor=keysFor===current.id?null:current.id;
 render();
 return;
}
if(action==='flow')return showQuick('Momentum');
if(action==='quick-entry'){
 if(busy)return;
 keysFor=null;
 quickEntryId=quickEntryId===current.id?null:current.id;
 render();
 toast(quickEntryId?'Quick Entry · No chart. Choose five for one-tap player credit.':'Regular entry restored');
 return;
}
if(action==='undo-quick'){
 const undo=quickUndo;
 if(busy||!undo||current!==undo.after)return;
 await mutate(g=>{
  if(g.revision!==undo.after.revision||g.transferLocked)return false;
  for(const k of Object.keys(g))delete g[k];
  Object.assign(g,M.clone(undo.before));
 });
 return;
}
if(action==='quick-player'){
 const {pid,rev,j}=b.dataset;
 if(quickEntryId===current.id&&await mutate(g=>M.creditQuickPlayer(g,pid,Number(rev),j),false,'',false,true))
  toast('Credited #'+j,850);
 return;
}
if(action==='quick-outcome'){
 if(busy||quickEntryId!==current.id)return;
 const {result,draft}=b.dataset;
 const board=result.startsWith('miss')&&B.reboundMode(current)!=='off';
 const play=g=>M.quickOutcome(g,result,draft);
 if(await mutate(play,board,b.textContent.trim()))$('boardBar')?.scrollIntoView({block:'nearest'});
 return;
}
if(action==='make')return pickShot('make',null);
if(action==='turnover'&&B.config(current).detail)return turnoverDetail();
if(action==='practice-next')return await nextPractice();
if(action==='adjustments')return await adjustments();
if(action==='alerts'){
 await work;
 if(current.status!=='live'||current.transferLocked)return;
 if(liveBoard(current)){toast('Finish the rebound to update alerts.');return;}
 if(!A.snapshot(current).unread||await mutate(g=>{A.sync(g);g.alertHistory.forEach(h=>h.read=true);},false,'',false,true))showAlerts();
 return;
}
if(action==='board-settings')return customize();
if(action==='alert-settings')return customize('alerts',()=>{if($('modalBody').querySelector('.alert-inbox'))showAlerts();});

if(action==='alert-address'||action==='alert-dismiss'){
 if(await mutate(g=>A.respond(g,b.dataset.id,action==='alert-address'?'address':'dismiss')))showAlerts();
 return;
}
if(action==='missed'){showMissed();return;}if(action==='add-recovered'){showRecovered();return;}if(action==='mark-gap'){if(await mutate(g=>M.markTrackingGap(g))){close();toast('Tracking gap marked. No points or possessions were invented.');}return;}if(action==='resolve-gap'){showResolveGap(b.dataset.id);return;}if(action==='missing-scorers'){showMissingScorers();return;}if(action==='assign-score-entry'){showMissingScorer(Number(b.dataset.index));return;}if(action==='assign-score-player'){await saveMissingScorer(b.dataset.jersey);return;}if(action==='season'||action==='drills'||action==='games'){await work;await drillUI.leave();workspace=action;current=null;await refresh();return;}if(action==='objectives'){await work;showObjectives();return;}if(action==='objective-tap'){const reopen=$('modal').open;if(await mutate(g=>O.tap(g,b.dataset.id,b.dataset.side,Number(b.dataset.amount),b.dataset.kind))){if(reopen)showObjectives();}return;}if(action==='objective-undo'){const reopen=$('modal').open;if(await mutate(O.undo))if(reopen)showObjectives();return;}if(action==='objective-restore'){if(await mutate(g=>O.restore(g,b.dataset.id)))showObjectives();return;}if(action==='objective-archive'){if(confirm('Hide this objective? Its definition and manual tap history are retained.')){if(await mutate(g=>O.archive(g,b.dataset.id)))showObjectives();}return;}if(action==='close'){if(current?.pendingCredit||current?.pendingShotCredit)await mutate(g=>{C.skip(g);C.skipShot(g);});close();return;}if(action==='import'){$('importFile').click();return;}if(action==='focus-edit-side'){const prefix=b.dataset.prefix,side=b.dataset.side;['offense','defense'].forEach(s=>$(prefix+'FocusPanel-'+s).hidden=s!==side);document.querySelectorAll('[data-action="focus-edit-side"][data-prefix="'+prefix+'"]').forEach(el=>el.classList.toggle('primary',el.dataset.side===side));return;}if(action==='team-link'){showTeamLink();return;}if(action==='new'){await showNew();return;}if(action==='prepare'){await prepare();return;}if(action==='delete-backup'){const game=await getGame(b.dataset.id);if(!game)throw Error('This game is no longer saved here.');download(game,'CoachSense-backup-'+game.id+'.json');return;}if(action==='delete-game'){await showDeleteGame(b.dataset.id);return;}if(action==='open')return await openLocalGame(b.dataset.id);if(action==='home'){await work;current=null;close();await refresh();return;}if(!current)return;
if(['and-one','foul-retained','foul-fts'].includes(action)){
 await work;
 showFoulPicker(action,b.dataset.points);
}
else if(action==='our-steal')showFoulPicker(action);
else if(action==='save-steal'){
 const jersey=b.dataset.jersey??$('stealNumber').value.trim();
 if(await mutate(g=>M.recordSteal(g,jersey,Number(b.dataset.rev)),false,'Steal + turnover'))close();
}
else if(action==='save-foul'){
 const jersey=b.dataset.jersey??$('foulNumber').value.trim();
 if(b.dataset.jersey===undefined&&!/^\d{1,3}$/.test(jersey))throw Error('Enter a jersey number of 1–3 digits.');
 const {kind,points}=b.dataset;
 if(kind==='and-one')pickShot(kind,Number(points),jersey);
 else if(await mutate(g=>M.recordFoul(g,kind==='foul-retained'?'retained':'freeThrows',jersey)))close();
}
else if(action==='technical')showTechnical();
else if(action==='technical-side'){technicalSide=b.dataset.side;showTechnical();}
else if(action==='technical-shot'){b.disabled=true;const made=b.dataset.made==='true',side=technicalSide;if(await mutate(g=>M.recordTechnicalFreeThrow(g,side,made))){if(current.pendingShotCredit)showShotCredit();else showTechnical();}}
else if(action==='technical-undo'){if(await mutate(M.undoTechnicalFreeThrow))showTechnical();}
else if(action==='shot-player')await saveShotPlayer(b.dataset.jersey);
else if(action==='shot-skip'){const technical=current.pendingShotCredit?.kind==='technical';if(await mutate(C.skipShot)){if(technical)showTechnical();else close();}}
else if(action==='ft-start')await mutate(M.startFreeThrows);
else if(action==='ft-change'){
 for(const option of b.closest('.free-throw-buttons').querySelectorAll('[data-repeat]')){
  delete option.dataset.repeat;
  option.textContent=option.dataset.action==='ft-made'?'FT made':'FT missed';
 }
 b.remove();
}
else if(action==='ft-made'||action==='ft-missed'){
 b.disabled=true;
 const made=action==='ft-made',repeat=b.dataset.repeat||'',draftId=current.draft.id;
 const saved=await mutate(g=>g.draft.id===draftId&&M.recordFreeThrow(g,made,repeat));
 if(!saved)b.disabled=false;
 else if(current.pendingShotCredit)showShotCredit();
 else if(!made)$('boardBar')?.scrollIntoView({block:'nearest'});
}
else if(action==='ft-basket'||action==='ft-miss')pickShot(action,Number(b.dataset.points||0));
else if(action==='ft-finish'){const draftId=current.draft.id;if(await mutate(g=>M.finishFreeThrows(g,draftId)))if(current.pendingCredit)showCredit();}
else if(action==='tag'){const tag=M.clone(liveTags(current)[Number(b.dataset.index)]);await mutate(g=>M.tapTag(g,tag));}
else if(action==='points'&&b.dataset.points==='0'&&simpleZero(current)){const id=current.draft.id;await mutate(g=>M.finishPossession(g,0,false,id));}
else if(action==='points'&&b.dataset.points!=='1')pickShot(action,Number(b.dataset.points));
else if(action==='points'||action==='turnover'){const draftId=current.draft.id,points=Number(b.dataset.points||0);if(await mutate(g=>M.finishPossession(g,points,action==='turnover',draftId)))if(current.pendingCredit)showCredit();}
else if(action==='undo-tag')await mutate(M.undoDraft);
else if(action==='undo-possession'){
 const last=M.activeLog(current).at(-1);
 if(!last)return toast('No saved possession to undo.');
 modal('Undo latest possession?',`<p><strong>${esc(last.teamSide==='offense'?current.team:current.opponent)} · ${esc(possessionOutcome(last))} · ${last.points} pts</strong></p><p>The original play stays in the correction history.</p><div class="form-footer">${button('Cancel','close')}${button('Undo possession','confirm-undo','danger')}</div>`);}
else if(action==='confirm-undo'){if(await mutate(M.undoPossession))close();}
else if(action==='side'){const side=b.dataset.side;await mutate(g=>M.switchSide(g,side));}
else if(action==='chart-toggle')await mutate(g=>{g.shotChartEnabled=g.shotChartEnabled===false;});
else if(action==='credit-toggle'){const side=b.dataset.side;await mutate(g=>{const config=C.settings(g.creditSettings);config[side]=!config[side];C.configure(g,config);});}
else if(action==='credit-settings')showCreditSettings();
else if(action==='tracking-settings')showTrackingSettings();
else if(action==='game-more')showGameMore();
else if(action==='tag-player')showTagPlayer();
else if(action==='credit-opponent')await saveCredit(creditJersey,'',b.dataset.jersey);
else if(action==='credit-player'){const jersey=b.dataset.jersey;const p=creditPossession();if(p?.forcedTurnover)showTurnoverOpponent(jersey);else if(p?.turnover||p?.teamSide==='offense'){await saveCredit(jersey);}else showCreditReason(jersey);}
else if(action==='credit-reason')await saveCredit(creditJersey,b.dataset.reason);
else if(action==='credit-edit'){const pid=b.dataset.id;if(await mutate(g=>C.reopen(g,pid)))showCredit(true);}
else if(action==='auto'){if(await mutate(g=>{g.autoSwitch=!g.autoSwitch;}))showGameMore();}
else if(action==='quick'){await work;showQuick();}
else if(action==='report'){await work;await openSavedReport(current.status==='completed'?'Postgame report':'Timeout report',current.status==='completed'?'postgame':'timeout');}
else if(action==='review'){await work;logPage=0;showReview();}
else if(action==='log-side'){logSide=b.dataset.side;logPage=0;showReview();}
else if(action==='log-prev'){logPage--;showReview();}else if(action==='log-next'){logPage++;showReview();}
else if(action==='edit')showEditor(b.dataset.id);
else if(action==='edit-add'){if(editor.playEvents.length>=99)throw Error('Maximum play count reached.');editor.playEvents.push({type:'paintTouch',jersey:''});renderEditorEvents();}
else if(action==='edit-remove'){editor.playEvents.splice(Number(b.dataset.index),1);renderEditorEvents();}
else if(action==='period'){const period=current.period,name=periodName(current),halftime=current.gameFormat==='Halves'?period===1:period===2;if(await mutate(g=>{M.advancePeriod(g);M.recordReportCheckpoint(g,'period',period);}))showReport(halftime?'Halftime report':name+' report',period,current.reportCheckpoints.at(-1).id,current.lastReportReused);}
else if(action==='marker')showMarker();else if(action==='finish'||(action==='finish-now'&&current.status==='live'&&!current.transferLocked))showFinish();else if(action==='focus')showFocus();else if(action==='score')showScore();else if(action==='scout')showScout();else if(action==='relink-team')showRelinkTeam();
else if(action==='save-copy')return saveGameCopy(b);
else if(action==='backup'){await work;download(current,'CoachSense-backup-'+current.id+'.json');}
else if(action==='export-result')await exportResult();
else if(action==='send-final'&&desk){
 if(current.transferLocked)await sendFinal();
 else modal('Send final to CoachSense?', '<p>'+esc(current.team)+' vs. '+esc(current.opponent)+' · '+current.finalScore.our+' – '+current.finalScore.opponent+'</p><p>This locks the local final and creates a separate completed game. Your preparation stays unchanged. Make corrections before sending. Offline sends retry when connected in Track, including after reopening.</p>'+button('Cancel','close')+button('Lock and send','confirm-send','primary'));
}
else if(action==='confirm-export'||(action==='confirm-send'&&desk)){if(await mutate(g=>{if(g.status!=='completed'||g.transferLocked)throw Error('Check the finished result before exporting.');M.validateImportedGame(M.clone(g));g.transferLocked=true;g.exportedAt=new Date().toISOString();},false,'',action==='confirm-send')){close();if(action==='confirm-send')return sendFinal();download(current,'CoachSense-result-'+current.id+'.json');}}

else if(action==='save-quick'){const ids=[...$('quickChoices').querySelectorAll('input:checked')].map(e=>e.value);if(!ids.length||ids.length>8)throw Error('Choose between one and eight quick stats.');if(await mutate(g=>{g.quickStats=ids;}))showQuick();}
}catch(e){toast(e.message);}});
document.addEventListener('change',async e=>{if(e.target.matches('[data-edit]')){editor.playEvents[Number(e.target.dataset.index)][e.target.dataset.edit]=e.target.value;if(e.target.dataset.edit==='type')renderEditorEvents();return;}if(e.target.id==='jerseySelect'||e.target.id==='manualJersey'){const jersey=e.target.value.trim();await mutate(g=>{if(jersey&&!/^\d{1,3}$/.test(jersey))throw Error('Use a jersey number of 1–3 digits.');g.draft.jersey=jersey;});}});
window.addEventListener('online',()=>{status();flushFinals().catch(error);});window.addEventListener('offline',status);window.addEventListener('beforeunload',e=>{if(busy){e.preventDefault();e.returnValue='';}});document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')status();});
(async()=>{try{await openDB();await initializePractice();games=await listGames();teamLink=desk?M.cleanTeamLink(desk.link):await getTeamLink();preferences=await getGame('WORKSPACE-STYLE')||{};gameLabels=await getGame('SEASON-LABELS')||{};await loadDeliveries();applyLook();render();if(desk)flushFinals().catch(error);if(desk?.prep)await launchScheduled();if(desk)return;checkOfflineVersion().catch(()=>{ready=false;});
 navigator.serviceWorker?.addEventListener('controllerchange',()=>{ready=false;checkOfflineVersion().catch(()=>{});});
}catch(e){error(e);$('main').innerHTML='<section class="surface empty"><h2>This browser can’t open your saved games.</h2><p>Use normal Safari browsing, not a private tab. Do not use this app for a game until local storage and offline preparation pass.</p></section>';}})();

window.addEventListener('beforeprint',()=>prepareReportPrint());window.addEventListener('afterprint',()=>clearReportPrint());

function linkedTeamField(selected){if(!teamLink)return field('Our team','newTeam',selected||'','text','required maxlength="200"')+'<p class="field-note">Link CoachSense teams before exporting this game. Manually typed names must match CoachSense settings exactly.</p>';return '<label>Our team · linked from CoachSense<select id="newTeam" required>'+teamLink.teams.map(team=>'<option value="'+esc(team)+'" '+(team===selected?'selected':'')+'>'+esc(team)+'</option>').join('')+'</select></label>';}
function showTeamLink(){modal('Link your CoachSense teams',`<ol class="guide-steps"><li>In your original CoachSense app, open Live Game and optionally check <strong>Include player names and jerseys</strong> before choosing <strong>Download team link</strong>.</li><li>Save <strong>CoachIQ-team-link.json</strong> to Files.</li><li>Import that file here. New games will offer a dropdown with the exact names and carry the linked season.</li></ol><p class="field-note">You can also import a fresh CoachSense game preparation file to link that setup’s team. This copies settings onto this iPad; it does not automatically sync games.</p>${teamLink?'<p class="field-note">Currently linked: '+teamLink.teams.map(esc).join(' · ')+'</p>':''}<div class="form-footer">${button('Import team-link file','import','primary')}</div>`);}
function showRelinkTeam(){if(!teamLink){showTeamLink();return;}const sourceId=current.id;modal('Correct team for import',`<form id="relinkForm"><p class="field-note">Current team: <strong>${esc(current.team)}</strong>. Choose the matching CoachSense team. This creates a separate corrected copy with the same score, possessions and reports. The original stays intact.</p>${linkedTeamField(current.team)}<p class="field-note">Linked season: ${esc(teamLink.season||'unspecified')}. Only use this for a game that has not been imported successfully. If it is already in CoachSense, make corrections there rather than importing another copy.</p><div class="form-footer">${button('Cancel','close')}<button class="primary" type="submit">Save corrected team copy</button></div></form>`);$('relinkForm').onsubmit=async event=>{event.preventDefault();const submit=event.submitter,team=$('newTeam').value;if(submit?.disabled)return;if(submit)submit.disabled=true;try{await work;if(current.id!==sourceId)throw Error('Reopen the game before correcting its team.');const copy=M.copyWithLinkedTeam(current,teamLink,team);current=await putGame(copy,0);close();await refresh();toast('Corrected copy saved. Export its result and use that new JSON file in CoachSense.');}catch(error){toast(error.message);}finally{if(submit)submit.disabled=false;}};}

async function showDeleteGame(id){await work;const game=await getGame(id);if(!game){await refresh();toast('This game is no longer saved here.');return;}modal('Delete this local game?',`<h3>${esc(game.team)} vs. ${esc(game.opponent)}</h3><p class="field-note">${esc(game.gameDate)} · ${game.status==='live'?'LIVE · unfinished game':game.transferLocked?'Finished and exported':'Finished game'}</p><p>This removes this game's possessions, unfinished draft, recovery saves, huddle notes, practice plan and reports from GameDay on this iPad. It cannot be undone here. Any CoachSense import and JSON files already saved in Files remain intact.</p><p class="field-note">${game.status==='live'?'This game is still live. Confirm that this is the game you want to remove.':'Keep an exported backup first if you may want this game later.'}</p><div class="form-footer delete-game-actions">${button('Cancel','close')}${button('Export backup first','delete-backup','',`data-id="${esc(game.id)}"`)}<button id="deleteLocalGameConfirm" class="danger" type="button">Delete from this iPad</button></div>`);$('deleteLocalGameConfirm').onclick=async event=>{const button=event.currentTarget;if(button.disabled)return;button.disabled=true;let completed=false;try{const deleted=await deleteGame(game.id,game.revision);completed=true;if(current?.id===game.id)current=null;close();await refresh();toast(deleted?'Game deleted from this iPad.':'This game was already removed.');}catch(error){toast(completed?'The local game is removed. Reopen Games to refresh the list.':'Game not deleted: '+error.message);button.disabled=false;}};}

async function openSavedReport(title,kind){const period=current.period,saved=await mutate(g=>M.recordReportCheckpoint(g,kind,period));showReport(title,period,saved?.reportCheckpoints?.at(-1)?.id||null,saved?.lastReportReused===true);}
function reportPair(values){const row=(name,s)=>`<p><strong>${name}</strong> · ${s.points} pts / ${s.possessions} poss · ${s.ppp==null?'—':s.ppp.toFixed(2)} points per possession</p>`;return row('Us',values.offense)+row('Opponent',values.defense);}
function renderReportContext(context){return `<section class="live-report-context"><p class="report-update-note">${esc(context.note)}${context.correctionsChanged?' Comparisons reflect corrected history.':''}</p><div class="report-window-grid"><article><h3>${esc(context.sinceLabel)}</h3>${reportPair(context.since)}</article><article><h3>${esc(context.periodLabel)}</h3>${reportPair(context.periodStats)}</article></div><h3 class="report-section">Latest five per side vs. previous five</h3><div class="report-window-grid">${['offense','defense'].map(side=>{const now=context.recent[side],before=context.earlier[side];return `<article><h4>${side==='offense'?'Our offense':'Our defense · points allowed'}</h4><p>Latest: <strong>${now.points} / ${now.possessions}</strong> · ${now.ppp==null?'—':now.ppp.toFixed(2)} points per possession</p><p>Previous: <strong>${before.points} / ${before.possessions}</strong> · ${before.ppp==null?'—':before.ppp.toFixed(2)} points per possession</p><small>${now.possessions<5||before.possessions<5?'Limited sample; wait for more recorded possessions before treating this as a trend.':'Two small five-possession windows. Review the possessions before attributing a change to tactics.'}</small></article>`;}).join('')}</div>${context.priorities.length?'<h3 class="report-section">Other current priorities</h3>'+context.priorities.map(p=>'<article class="report-pattern"><small>'+esc(p.status)+'</small><h4>'+esc(p.title)+'</h4><p>'+esc(p.evidence)+'</p><p>'+esc(p.action)+'</p><small>'+esc(p.sample)+'</small></article>').join(''):''}${context.playerChanges.length?'<h3 class="report-section">Player impact · '+esc(context.sinceLabel.toLowerCase())+'</h3>'+list(context.playerChanges.map(p=>p.text),'')+'<small>Credited events only; unassigned plays are excluded.</small>':''}${context.improved.length?'<h3 class="report-section">What has improved</h3>'+list(context.improved,''):''}<p class="field-note">${esc(context.coverage)}</p></section>`;}

function showObjectives(){
 const live=current.status==='live'&&!current.transferLocked;
 modal('Game-plan objectives',`<p class="field-note">Optional goals for this game. Automatic cards update from completed possessions; custom counters are separate from the score.</p>${objectiveCards(current,live)}${live?'<div class="actions">'+button('Undo last manual objective tap','objective-undo')+'</div>'+((current.objectives||[]).some(o=>o.active===false)?'<details><summary>Hidden objectives</summary>'+(current.objectives||[]).filter(o=>o.active===false).map(o=>'<p>'+esc(o.label)+' '+button('Restore','objective-restore','',`data-id="${esc(o.id)}"`)+'</p>').join('')+'</details>':'')+objectiveBuilder(current):''}`);
 if(live)bindBuilder(current,async value=>{try{O.add(M.clone(current),value);if(await mutate(g=>O.add(g,value)))showObjectives();}catch(e){toast(e.message);}});
}

let creditJersey='',creditReplace=false,creditSaving=false;
function creditPossession(){return current?.possessions.find(p=>p.possessionId===current.pendingCredit&&!p.voided);}
function showCredit(replace=false){const p=creditPossession();if(!p)return;creditReplace=replace;creditJersey='';const offense=p.teamSide==='offense',turnover=p.turnover||p.forcedTurnover;modal(turnover?(p.turnover?'Who turned it over?':'Who forced the turnover?'):offense?'Who scored?':'Defensive responsibility',`<p class="field-note"><strong>${turnover?'Turnover already saved':p.points+' points already saved'}</strong> · ${offense?'Our offense':turnover?'Our defense':'Opponent basket'} · possession ${p.sequence}. ${turnover?(p.turnover?'Choose our player who lost the ball.':'Step 1 of 2 · Choose our player who forced it. Next, choose the opponent who lost it. Either can be skipped.') :offense?(replace?'Choose a player for all scoring plays in this possession. Use Review for individual FT corrections.':'Choose the scorer for uncredited scoring plays. Paint touches and rebounds keep their original credit.'):'Your observation, with a team / shared option.'}</p>${playerChoices('offense','credit-player',p.lineup||[],!offense&&!turnover?button('Team / shared','credit-player','','data-jersey=""'):'')}${p.forcedTurnover?button('Our player unknown · choose opponent','credit-player','','data-jersey=""'):''}<form id="creditManualForm" class="credit-manual">${field('Or enter our player #','creditManual','','text','inputmode="numeric" pattern="[0-9]{1,3}" maxlength="3" required')}<button type="submit">${turnover?'Choose player':offense?'Save scorer':'Choose player'}</button></form><div class="form-footer">${button('Skip · keep possession saved','close')}${button('Prompt settings','credit-settings')}</div>`);$('creditManualForm').onsubmit=async e=>{e.preventDefault();const jersey=$('creditManual').value;if(p.forcedTurnover)showTurnoverOpponent(jersey);else if(turnover||offense)await saveCredit(jersey);else showCreditReason(jersey);};}
function showCreditReason(jersey){creditJersey=jersey;const p=creditPossession();if(!p)return;modal('What broke down?',`<p class="field-note">${jersey?'Our #'+esc(jersey):'Team / shared'} · possession ${p.sequence}. Pick one primary reason, or save the player without a reason.</p><div class="credit-reason-grid">${C.settings(current.creditSettings).reasons.map(reason=>button(esc(reason),'credit-reason','','data-reason="'+esc(reason)+'"')).join('')}${button('Unspecified reason','credit-reason','','data-reason="Unspecified reason"')}</div><div class="form-footer">${button('Skip · keep possession saved','close')}${button('Prompt settings','credit-settings')}</div>`);}
async function saveCredit(jersey,reason='',opponentJersey=''){const pid=current.pendingCredit;if(!pid||creditSaving)return;creditSaving=true;document.querySelectorAll('#modalBody button').forEach(b=>b.disabled=true);if(await mutate(g=>C.apply(g,pid,jersey,reason,creditReplace,opponentJersey))){close();}else showCredit(creditReplace);creditSaving=false;}
function showCreditSettings(){const config=C.settings(current.creditSettings);modal('Optional player prompts',`<form id="creditSettingsForm"><p class="field-note">Choose which questions to ask on offense and defense. The play is already saved when the question appears. Tap Skip to keep playing.</p><label><input type="checkbox" id="creditOffense" ${config.offense?'checked':''}> Ask who scored / shot free throws</label><label><input type="checkbox" id="creditDefense" ${config.defense?'checked':''}> Ask for defensive responsibility after a basket</label><label><input type="checkbox" id="creditTurnovers" ${config.turnovers?'checked':''}> Ask who committed / forced turnovers</label><label>Defensive breakdown reasons · one per line<textarea id="creditReasons" rows="8">${esc(config.reasons.join('\n'))}</textarea></label><small>1–12 reasons, up to 40 characters each. Changes affect future choices; saved labels stay with their possessions. Prompts are saved separately for each game.</small><div class="form-footer"><button class="primary" type="submit">Save prompt settings</button></div></form>`);$('creditSettingsForm').onsubmit=async e=>{e.preventDefault();try{const config=C.settings({offense:$('creditOffense').checked,defense:$('creditDefense').checked,turnovers:$('creditTurnovers').checked,reasons:$('creditReasons').value.split(/\r?\n/).map(r=>r.trim()).filter(Boolean)});if(await mutate(g=>{C.configure(g,config);if(g.tracking)g.tracking.players=config.offense;})){if(current.pendingCredit)showCredit();else if(current.pendingShotCredit)showShotCredit();else close();}}catch(e){toast(e.message);}};}
function creditReport(log){const data=C.summary(log);if(!data.totalPoints&&!data.buckets)return '';return `<section class="report-section"><h3>Player credit & defensive breakdowns</h3><p class="field-note">Scorer assigned for ${data.creditedPoints}/${data.totalPoints} recorded offensive points. Reasons recorded on ${data.tagged}/${data.buckets} defensive possessions with a made basket. Skipped entries stay unassigned.</p>${data.tagged?'<div class="report-columns"><article><h3>Recorded reasons</h3>'+list(data.byReason.map(([label,count])=>label+' · '+count),'')+'</article><article><h3>Responsibility recorded</h3>'+list(data.byPlayer.map(([label,count])=>label+' · '+count),'')+'</article></div><small>Coach-entered observations on tagged possessions, not a defensive rating or proof of fault. FT-only possessions are excluded from defensive breakdowns.</small>':''}</section>`;}
$('modal').addEventListener('cancel',async event=>{if(current?.pendingCredit||current?.pendingShotCredit){event.preventDefault();if(await mutate(g=>{C.skip(g);C.skipShot(g);}))close();}});

function possessionOutcome(p){const scorer=(p.playEvents||[]).find(e=>/^made[123]$/.test(e.type)),to=(p.playEvents||[]).find(e=>e.type===(p.turnover?'turnoverCommitted':'turnoverForced')),who=scorer?.jersey?' · '+(p.teamSide==='offense'?'':'Opp ')+C.playerLabel(current,p.teamSide==='offense'?'us':'opponent',scorer.jersey):'';if(p.turnover||p.forcedTurnover)return(p.turnover?'Turnover':'Forced turnover')+(to?.jersey?' · '+C.playerLabel(current,'us',to.jersey):'')+(p.forcedTurnover&&p.playEvents.some(e=>e.type==='turnoverCommitted'&&e.jersey)?' · Opp '+C.playerLabel(current,'opponent',p.playEvents.find(e=>e.type==='turnoverCommitted'&&e.jersey).jersey):'');if(M.hasFreeThrows(p)){const ft=M.freeThrowSummary(p),shooters=[...new Set(p.playEvents.filter(e=>(/^made[123]$/.test(e.type)||['ftMade','ftMiss'].includes(e.type))&&e.jersey).map(e=>C.playerLabel(current,p.teamSide==='offense'?'us':'opponent',e.jersey)))],ftWho=shooters.length?' · '+(p.teamSide==='defense'?'Opp ':'')+shooters.join(', '):'';return(scorer?'Made '+scorer.type.slice(-1)+' + free throws':'Free throws')+' · '+ft.made+'/'+ft.attempted+' FT · '+p.points+' pts'+ftWho;}return p.points>0?'Made '+p.points+who:p.teamSide==='defense'?'Stop · 0 points allowed':'No score · 0 points';}
function possessionDetails(p){const events=(p.playEvents||[]).filter(e=>!/^made[123]$/.test(e.type)&&!['turnoverCommitted','turnoverForced','ftMade','ftMiss','freeThrows'].includes(e.type)),details=events.map(eventLabel).concat(p.transition?['Transition']:[],p.rightHandDrive?['Right-hand drive']:[]);return details.join(' → ')||'No additional play details recorded.';}
function showTurnoverOpponent(jersey){creditJersey=jersey;modal('Which opponent lost the ball?',`<p class="field-note"><strong>Step 2 of 2 · Opponent</strong><br>${jersey?esc(C.playerLabel(current,'us',jersey))+' forced it.':'Our player unassigned.'} Choose the opponent who committed the turnover. The possession is already saved.</p>${!current.opponentRoster.length?'<p class="note-box">No opponent roster is loaded for this game. You can still enter their jersey number below, or save only our player.</p>':''}<div class="credit-player-grid">${current.opponentRoster.map(player=>button('<strong>#'+esc(player.jersey)+'</strong><span>'+esc(player.name)+'</span>','credit-opponent','','data-jersey="'+esc(player.jersey)+'"')).join('')}</div><form id="creditOpponentForm" class="credit-manual">${field('Or enter opponent #','creditOpponent','','text','inputmode="numeric" pattern="[0-9]{1,3}" maxlength="3" required')}<button type="submit">Save opponent</button></form><div class="form-footer">${button(jersey?'Save our player only':'Leave both unassigned','credit-opponent','','data-jersey=""')}${button('Skip · leave both unassigned','close')}</div>`);$('creditOpponentForm').onsubmit=async e=>{e.preventDefault();await saveCredit(jersey,'',$('creditOpponent').value);};}

function showTagPlayer(){const d=current.draft,roster=d.teamSide==='offense'?current.ourRoster:current.opponentRoster;modal('Optional tag player',`<label>Paint touch / rebound / shot player<select id="jerseySelect"><option value="">Team event / manual #</option>${roster.map(p=>'<option value="'+esc(p.jersey)+'" '+(p.jersey===d.jersey?'selected':'')+'>#'+esc(p.jersey)+' · '+esc(p.name)+'</option>').join('')}</select></label>${field('Manual jersey #','manualJersey',d.jersey,'text','maxlength="3" inputmode="numeric" pattern="[0-9]{0,3}"')}<p class="field-note">Applies to subsequent tags in this possession. Shot, paint and rebound jerseys belong to the team with the ball; for deflections use the defensive player’s number. Leave blank to track team events.</p><div class="form-footer">${button('Back to tracking','close','primary')}</div>`);}
function showGameMore(){
 const live=current.status==='live'&&!current.transferLocked;
 modal('Game settings',`
 ${live?`<h3>This game · ${esc(periodName(current))}</h3>
 <div class="settings-menu">
 ${button('Finish game','finish',lastPeriod(current)?'mint':'')}
 ${button('Start '+periodName({...current,period:current.period+1}),'period',lastPeriod(current)?'':'primary')}
 ${button('Correct scoreboard','score')}</div>
 <p class="field-note">${lastPeriod(current)?'Finish game lets you check the score before saving. Start overtime only if play continues.':'Starting the next period ends this one and opens the period report.'}</p>
 <h3>Game controls</h3>
 <div class="settings-menu">${button('Mark coaching adjustment','marker')}${button('Fouls & possession arrow','table-status')}${button('Auto-switch sides · '+(current.autoSwitch?'On':'Off'),'auto','','aria-pressed="'+!!current.autoSwitch+'"')}</div>
 <form id="timerForm" class="timer-form">
 <label><input type="checkbox" id="timerOn" ${current.showPlayClock?'checked':''}> Play clock</label>
 <label id="timerOptions">Full reset (seconds)<input type="number" id="timerLength" min="1" max="60" required value="${P.clean(current.program).clock||30}"></label>
 <button class="primary" type="submit">Save clock</button></form>
 <p class="field-note">The play clock is optional. It runs only on this iPad. Start and stop it yourself. It resets when you reopen the game.</p>
 <h3>Tracking & coaching</h3>
 <div class="settings-menu">${button('Tracking settings','tracking-settings')}${button('Buttons & layouts','focus')}${button('Player prompts','credit-settings')}${button('Coach Board','board-settings')}${button('Alert settings','alert-settings')}${button('Game-plan objectives','objectives')}${button('Tag player','tag-player')}</div>`:''}
 <h3>Review and correct</h3>
 <div class="settings-menu">${button('Review possessions','review')}${current.transferLocked?'':button('Recover previous save','recover-save')}${button('Correct team for import','relink-team')}</div>
 <h3>Save and leave</h3><p>Backups include roster and player data. Use a private, school-approved location.</p><div class="settings-menu">${button('Save a copy…','save-copy')}${button('Download game backup','backup')}${button('Backups & device check','device-health')}${button('Back to games','home')}</div>`);
 if(!live)return;
 const enabled=$('timerOn'),length=$('timerLength');
 enabled.onchange=()=>{$('timerOptions').hidden=length.disabled=!enabled.checked;};
 enabled.onchange();
 $('timerForm').onsubmit=async e=>{
  e.preventDefault();
  const on=enabled.checked,seconds=length.valueAsNumber;
  if(await mutate(g=>{
   g.showPlayClock=on;
   if(on)g.program={...P.clean(g.program),clock:seconds};
  })){resetTimer();close();}
 };
}

function playerReport(game,players){
 if(!players.length)return '';
 const {boards,tag}=B.coverage(game);
 const columns=[
  ['Points','points',true],['OREB','offensiveRebounds',boards],['Paint','paintTouches',tag('paintTouch')],
  ['Deflections','deflections',tag('deflection')],['Personal fouls','personalFouls',true],
  ['FG misses','fieldGoalMisses',B.config(game).players],['FT','freeThrowsAttempted',false],
  ['TO','turnovers',B.config(game).turnovers],['Forced TO','forcedTurnovers',B.config(game).turnovers]
 ].filter(([,key,on])=>on||players.some(p=>p[key]));
 return statsTable(['Player',...columns.map(([label])=>label)],players.map(p=>[
  (p.playerSide==='opponent'?'Opp ':'')+C.playerLabel(game,p.playerSide,p.jersey),
  ...columns.map(([,key])=>key==='freeThrowsAttempted'?p.freeThrowsMade+'/'+p[key]:p[key]||0)
 ]));
}

function showHuddleReport(title,reportGame,r,checkpointId,view=/half/i.test(title)?'half':'timeout'){
 const brief=M.huddleBrief(r.context),a=r.analytics,review=r.review;
 const fold=(label,content)=>`<details class="huddle-detail"><summary>${label}</summary><div>${content}</div></details>`;
 const {boards,tag}=B.coverage(r.objectiveGame);
 const stats=`<div class="report-columns"><article><h3>Our offense</h3><p>${a.offense.points} points / ${a.offense.possessions} possession${a.offense.possessions===1?'':'s'} · ${a.offense.ppp==null?'—':a.offense.ppp.toFixed(2)} points per possession</p><p>${boards?a.offense.offensiveRebounds+' OREB · ':''}${tag('paintTouch','offense')?a.offense.paintTouches+' paint touches · ':''}FT ${a.offense.freeThrowsMade}/${a.offense.freeThrowsAttempted}</p></article><article><h3>Our defense</h3><p>${a.defense.points} allowed / ${a.defense.possessions} possession${a.defense.possessions===1?'':'s'} · ${a.defense.ppp==null?'—':a.defense.ppp.toFixed(2)} points allowed per possession</p><p>${boards?a.defense.offensiveRebounds+' OREB allowed · ':''}${a.intelligence.kills.total} kills · Opp FT ${a.defense.freeThrowsMade}/${a.defense.freeThrowsAttempted}</p></article></div>`;
 const players=playerReport(r.objectiveGame,a.playerTotals);
 const coaching=`<div class="report-columns"><article><h3>Keep doing</h3>${list(review.keepDoing,'No repeatable positive pattern yet.')}</article><article><h3>Address</h3>${list(review.address,'No clear concern in this sample yet.')}</article></div>${review.playerAlerts.length?'<h3>Player alerts</h3>'+list(review.playerAlerts.map(p=>p.text),''):''}${review.adjustments.map(m=>'<h3>'+esc(m.label)+'</h3>'+list(m.rows.map(row=>row.text),'')+'<small>'+esc(m.note)+'</small>').join('')}${a.intelligence.insights.map(i=>'<article class="report-pattern"><h4>'+esc(i.title)+'</h4><p>'+esc(i.text)+'</p></article>').join('')}`;
 const scouting=r.scout?'<p class="field-note">Free-text plans are not automatically graded.</p>'+r.scout.rows.map(row=>'<article class="report-pattern"><h4>'+esc(row.title)+' · '+esc(row.status.replaceAll('_',' '))+'</h4><p>'+esc(row.planned)+'</p><p>'+esc(row.actual)+'</p></article>').join(''):'';
 const watch=r.decision.watchlist.map(w=>'<article class="report-pattern"><h4>'+esc(w.title||w.label)+'</h4><p>'+esc(w.evidence)+'</p><small>'+esc(w.sample)+'</small></article>').join('');
 modal(title,`<div class="print-brand">${reportBrand(current.team,current.season)}</div><div class="huddle-report-heading"><div><small>${esc(current.team)} vs. ${esc(current.opponent)} · ${esc(periodName(reportGame))}</small><p>${brief.unchanged?'Same saved report · no new recorded changes.':'Recent recorded possessions · small sample'}</p></div><b>${r.score.our} – ${r.score.opponent}</b></div>${r.quality?.gaps?'<p>Tracking gap · score and cues use recorded plays only.</p>':''}<div class="instant">${boardTools(view)}${cardsFor(reportGame,view,false,checkpointId)}</div><div class="form-footer huddle-return no-print">${button('Back to tracking','close','primary')}${button('Review possessions','review')}${button('Back up','save-copy','','title="Includes player data. Use private school storage."')}</div>${fold('Game trends & coaching notes',benchDashboard(r.objectiveGame,/half/i.test(title),checkpointId)+A.priorities(A.snapshot(r.objectiveGame).live).map(h=>coachingCard(h)).join('')+gameBrief(r.objectiveGame,{checkpointId}))}${/half/i.test(title)?fold('Halftime details',factors(r.objectiveGame)+defenseRead(r.objectiveGame)+button('Three adjustments · present to team','adjustments')):''}${lineupReport(r.objectiveGame,{fold:true,live:checkpointId===current.reportCheckpoints?.at(-1)?.id})}${playerBoards(M.activeLog(r.objectiveGame))}${flowRead(r.objectiveGame)}${programRead(r.objectiveGame)}${chartReport(r.objectiveGame)}<details class="huddle-detail"><summary>Full report & player stats</summary><div>${qualityNotice(r.quality,!current.transferLocked)}${fold('Recent changes & other priorities',renderReportContext(r.context))}${(r.objectiveGame.objectives||[]).some(o=>o.active!==false)?fold('Game-plan objectives',objectiveCards(r.objectiveGame)):''}${fold('Game totals & player stats',stats+scoreSources(r.objectiveGame)+impactReport(r.objectiveGame)+players+creditReport(r.objectiveGame.possessions)+technicalReport(r))}${fold('Strengths, concerns & tracked patterns',coaching)}${scouting||watch?fold('Scouting plan & watchlist',watch+scouting):''}${fold('Tracking coverage & notes','<p>'+esc(review.coverage)+'</p><p>'+esc(brief.scope)+'. '+esc(r.context.primary.sample||'')+'</p>'+(current.finalScore&&(current.finalScore.our!==a.offense.points||current.finalScore.opponent!==a.defense.points)?'<p>Confirmed final score differs from recorded-possession points.</p>':''))}<div class="form-footer no-print">${button('Print / save full report','print')}</div></div></details>`,'Courtside brief · local analysis');
 bindBoard(view,next=>showHuddleReport(title,reportGame,r,checkpointId,next));
}

function huddlePanel(label,items,tone,empty){return `<section class="huddle-brief huddle-panel ${tone}"><h2 class="huddle-panel-label">${label}</h2>${items.length?items.map(item=>`<article class="huddle-item"><h3>${esc(item.headline)}</h3>${item.early?'<small class="observation-label">Recorded observation · not an established trend</small>':''}<p class="huddle-evidence">${esc(item.evidence)}</p>${A.mode(current)==='suggestions'?'<p class="huddle-cue">'+esc(item.action)+'</p>':''}</article>`).join(''):'<p class="huddle-empty">'+esc(empty)+'</p>'}</section>`;}

let technicalSide='our',savingShot=false;
function showTechnical(){const t=M.totals(current).technical,entries=(current.technicalFreeThrows||[]).filter(e=>!e.voided);modal('Technical foul · free throws',`<p class="field-note">Dead-ball technical shots change the score, not the possession. Your current tags, ball side and auto-switch stay as they are.</p><div class="side-switch">${button(esc(current.team)+' shoots','technical-side',technicalSide==='our'?'active':'','data-side="our"')}${button(esc(current.opponent)+' shoots','technical-side',technicalSide==='opponent'?'active':'','data-side="opponent"')}</div><h3>${esc(technicalSide==='our'?current.team:current.opponent)} · technical FTs</h3><div class="free-throw-buttons">${button('Technical FT made','technical-shot','mint','data-made="true"')}${button('Technical FT missed','technical-shot','','data-made="false"')}</div><p>Technical FT totals: Us ${t.our.made}/${t.our.attempted} · Opponent ${t.opponent.made}/${t.opponent.attempted}</p>${entries.length?'<p class="field-note">Last: '+esc((entries.at(-1).side==='our'?'Us':'Opponent')+' · '+(entries.at(-1).made?'Made':'Missed')+(entries.at(-1).jersey?' · '+C.playerLabel(current,entries.at(-1).side==='our'?'us':'opponent',entries.at(-1).jersey):' · player unassigned'))+'</p>':''}<small>Scorer prompt ${C.settings(current.creditSettings).offense?'On · choose a shooter after makes and misses.':'Off · attempts save as team events.'}</small><div class="form-footer">${entries.length?button('Undo last technical FT','technical-undo'):''}${button('Back to possession','close','primary')}</div>`);}
function showShotCredit(){const shot=C.pendingShot(current);if(!shot)return;const roster=shot.playerSide==='us'?current.ourRoster:current.opponentRoster;modal('Who shot this free throw?',`<p class="field-note"><strong>${shot.kind==='technical'?'Technical FT':'Free throw'} ${shot.made?'made':'missed'} · attempt saved.</strong> Choose ${shot.playerSide==='us'?'our':'the opponent’s'} shooter. ${shot.kind==='technical'?'This credits the technical shot only.':'The next FT buttons show this shooter. Tap Different shooter to switch.'}</p>${playerChoices(shot.playerSide==='us'?'offense':'defense','shot-player')}${!roster.length?'<p class="field-note">No roster loaded for this team. Enter a jersey number or leave this attempt unassigned.</p>':''}<form id="shotCreditForm" class="credit-manual">${field('Or enter shooter #','shotJersey',shot.jersey||'','text','inputmode="numeric" pattern="[0-9]{1,3}" maxlength="3" required')}<button type="submit">Save shooter</button></form><div class="form-footer">${button('Skip player credit','shot-skip')}</div>`);$('shotCreditForm').onsubmit=async e=>{e.preventDefault();await saveShotPlayer($('shotJersey').value);};}
async function saveShotPlayer(jersey){if(savingShot||!current.pendingShotCredit)return;savingShot=true;const technical=current.pendingShotCredit.kind==='technical';document.querySelectorAll('#modalBody button').forEach(b=>b.disabled=true);if(await mutate(g=>C.assignShot(g,jersey))){if(technical)showTechnical();else close();}else showShotCredit();savingShot=false;}
function technicalReport(r){const t=r.technical;if(!t||!t.our.attempted&&!t.opponent.attempted)return '';return '<section class="report-section"><h3>Technical free throws · counted separately</h3><p>Us '+t.our.made+'/'+t.our.attempted+' · Opponent '+t.opponent.made+'/'+t.opponent.attempted+'</p><p class="field-note">Technical points are in the tracked score and credited player points/FT totals. Technical free throws do not count toward points per possession.</p>'+list((r.technicalFreeThrows||[]).filter(e=>!e.voided).map(e=>(e.side==='our'?'Us':'Opponent')+' · '+(e.made?'Made':'Missed')+(e.jersey?' · '+C.playerLabel(current,e.side==='our'?'us':'opponent',e.jersey):' · player unassigned')),'')+'</section>';}

function qualityNotice(q,editable=false){if(!q)return '';const messages=[];if(q.gaps)messages.push(q.gaps+' open tracking gap'+(q.gaps===1?'':'s')+' · totals and points per possession use recorded plays only. Streaks restart after gaps.');for(const [side,name]of [['our','Our'],['opponent','Opponent']]){if(q[side].points)messages.push(name+' player scoring incomplete: '+q[side].points+' of '+q[side].totalPoints+' recorded points unassigned.');if(q[side].unassignedFT)messages.push(name+' FT player totals incomplete: '+q[side].unassignedFT+' attempts have no shooter.');}return messages.length?'<aside class="tracking-quality" role="status">'+messages.map(m=>'<p>'+esc(m)+'</p>').join('')+(editable&&(q.our.points||q.opponent.points||q.our.unassignedFT||q.opponent.unassignedFT)?button('Assign missing scorers','missing-scorers','quiet'):'')+'</aside>':'';}
function showMissed(){modal('Missed something?',`<p class="field-note">Your current possession and tags stay as they are.</p><div class="settings-menu">${button('I know what happened · add possession','add-recovered')}${button('I’m not sure · mark tracking gap','mark-gap')}${button('Assign missing scorers','missing-scorers')}${boardCreditLink(current)}</div><p class="field-note">A known outcome updates totals. An unknown gap flags incomplete tracking without guessing possessions or points.</p>`);}
function gapList(){return(current.trackingGaps||[]).length?'<details class="gap-history"><summary>Tracking gaps · '+(current.trackingGaps||[]).filter(g=>!g.resolved).length+' open</summary>'+(current.trackingGaps||[]).map(g=>'<article><strong>'+esc(g.resolved?'Reviewed':'Open gap')+' · period '+g.period+' · after possession '+g.boundarySequence+'</strong><p>'+esc(g.reason)+'</p>'+(g.resolved?'<small>'+esc(g.resolution)+'</small>':!current.transferLocked?button('Mark reviewed / restored','resolve-gap','','data-id="'+esc(g.id)+'"'):'')+'</article>').join('')+'</details>':'';}
function showResolveGap(id){modal('Review this tracking gap',`<form id="resolveGapForm"><p class="field-note">Resolve only after reviewing the missing stretch and restoring its possessions, or confirming nothing was missed. Adding one possession does not automatically close a whole gap.</p>${field('What was restored or confirmed?','gapResolution','','text','required maxlength="240"')}<div class="form-footer"><button type="submit" class="primary">Mark gap reviewed</button></div></form>`);$('resolveGapForm').onsubmit=async e=>{e.preventDefault();const note=$('gapResolution').value;if(await mutate(g=>M.resolveTrackingGap(g,id,note)))showReview();};}
function showRecovered(){modal('Add a missed possession',`<form id="recoveredForm"><p class="field-note">Add only what you remember. If the outcome or order is unknown, mark a tracking gap instead. This will not finish your current possession.</p><div class="form-grid"><label>Possession<select id="recoveredSide"><option value="offense">Our offense</option><option value="defense">Our defense · opponent ball</option></select></label>${field('Period','recoveredPeriod',current.period,'number','min="1" max="'+current.period+'" required')}<label>Place after<select id="recoveredAfter"><option value="0">Before the first recorded possession</option>${current.possessions.map(p=>'<option value="'+p.sequence+'" '+(p.sequence===current.possessions.length?'selected':'')+'>Possession '+p.sequence+' · period '+p.period+' · '+(p.teamSide==='offense'?'offense':'defense')+'</option>').join('')}</select></label><label>How it ended<select id="recoveredOutcome"><option value="0">No score / stop</option><option value="1">Scored 1</option><option value="2">Made 2</option><option value="3">Made 3</option><option value="turnover">Turnover</option><option value="fts">Free throws</option></select></label><label>Scorer · optional<select id="recoveredPlayer"></select></label>${field('Or manual scorer # · optional','recoveredJersey','','text','maxlength="3" pattern="[0-9]{0,3}" inputmode="numeric"')}</div><div id="recoveredFTs" class="form-grid" hidden>${field('FT made','recoveredFTMade',0,'number','min="0" max="20"')}${field('FT attempts','recoveredFTAttempts',2,'number','min="1" max="20"')}<label>Also a made basket<select id="recoveredFTBasket"><option value="0">None</option><option value="2">Made 2 / and-one</option><option value="3">Made 3 / and-one</option></select></label></div><p class="field-note">Tags you do not remember stay unknown. Use Edit possession later to add details. Adding a remembered score adds those points; check for an earlier scoreboard adjustment to avoid counting them twice. ${current.status==='completed'?'The confirmed final score remains as entered.':''}</p><div class="form-footer"><button type="submit" class="primary">Save missed possession</button></div></form>`);const roster=()=>{$('recoveredPlayer').innerHTML='<option value="">Unassigned / manual #</option>'+($('recoveredSide').value==='offense'?current.ourRoster:current.opponentRoster).map(p=>'<option value="'+esc(p.jersey)+'">'+esc(C.playerLabel(current,$('recoveredSide').value==='offense'?'us':'opponent',p.jersey))+'</option>').join('');$('recoveredJersey').value='';};$('recoveredSide').onchange=roster;roster();$('recoveredOutcome').onchange=()=>{$('recoveredFTs').hidden=$('recoveredOutcome').value!=='fts';};$('recoveredForm').onsubmit=async e=>{e.preventDefault();const outcome=$('recoveredOutcome').value,data={teamSide:$('recoveredSide').value,period:Number($('recoveredPeriod').value),after:Number($('recoveredAfter').value),points:['turnover','fts'].includes(outcome)?0:Number(outcome),turnover:outcome==='turnover',freeThrows:outcome==='fts',ftMade:Number($('recoveredFTMade').value),ftAttempts:Number($('recoveredFTAttempts').value),ftBasket:Number($('recoveredFTBasket').value),jersey:$('recoveredJersey').value||$('recoveredPlayer').value};try{M.addRecoveredPossession(M.clone(current),data);if(await mutate(g=>M.addRecoveredPossession(g,data))){close();toast('Missed possession added. Your current possession is unchanged.');}}catch(e){toast(e.message);}};}
let missingScoreEntries=[],missingScoreEntry=null;
function showMissingScorers(){missingScoreEntries=M.missingScorers(current);modal('Assign missing scorers',`<p class="field-note">Team points are already saved. Assigning a scorer changes only player credit, one play at a time.</p>${missingScoreEntries.length?'<div class="settings-menu">'+missingScoreEntries.map((e,index)=>button(esc((e.side==='us'?'Our':'Opponent')+' · '+e.label),'assign-score-entry','','data-index="'+index+'"')).join('')+'</div>':'<p>All saved shots and free throws have player credit.</p>'}`);}
function showMissingScorer(index){missingScoreEntry=missingScoreEntries[index];if(!missingScoreEntry)return;const entry=missingScoreEntry,roster=knownShooters(entry.side==='us'?'offense':'defense');
 const event=current.possessions.find(p=>p.possessionId===entry.id)?.playEvents?.[entry.index];
 const preview=event?.spot?`<div class="shot-check">${court([event])}</div>`:'';modal('Who gets this player credit?',`<p>${esc((entry.side==='us'?'Our':'Opponent')+' · '+entry.label)}</p>${preview}<div class="credit-player-grid">${roster.map(p=>button('<strong>#'+esc(p.jersey)+'</strong><span>'+esc(p.name)+'</span>','assign-score-player','','data-jersey="'+esc(p.jersey)+'"')).join('')}</div><form id="missingScoreForm" class="credit-manual">${field('Or enter player #','missingScoreJersey','','text','required maxlength="3" pattern="[0-9]{1,3}" inputmode="numeric"')}<button type="submit">Assign player</button></form>`);$('missingScoreForm').onsubmit=async e=>{e.preventDefault();await saveMissingScorer($('missingScoreJersey').value);};}
async function saveMissingScorer(jersey){const entry=missingScoreEntry;if(!entry)return;missingScoreEntry=null;if(await mutate(g=>M.assignMissingScorer(g,entry,jersey)))showMissingScorers();else{missingScoreEntry=entry;showMissingScorer(missingScoreEntries.indexOf(entry));}}

function playerPointsLabel(p,q){return q&&(q.gaps||q[p.playerSide==='opponent'?'opponent':'our'].points)?p.points+' credited':p.points;}

const levelOptions=()=>Object.keys(B.levels).map(n=>'<option>'+n+'</option>').join('');
const programKey=()=>teamLink?.schoolName||'This iPad';
const profileKey=(program,team='')=>'TRACKING-'+JSON.stringify([program,team.trim().toLowerCase()]);
async function loadTracking(g,level){
 g.trackingProgram=programKey();
 const team=level?null:await getGame(profileKey(g.trackingProgram,g.team));
 const saved=level?null:team?.options?team:await getGame(profileKey(g.trackingProgram));
 B.apply(g,saved?.options||B.preset(level||'Standard'));
 if(saved?.quickStats)g.quickStats=saved.quickStats;
 if(saved?.focusBySide&&$('inheritFocus')?.checked)M.setFocusBySide(g,saved.focusBySide);
 if(saved?.alertSettings)g.alertSettings=saved.alertSettings;
 if(saved?.reasons)g.creditSettings.reasons=saved.reasons;
}
function showTrackingSettings(){
 const options=B.config(current),program=current.trackingProgram||programKey();
 modal('Tracking settings',`
 <label>Start with a preset<select id="level"><option value="">Current settings</option>${levelOptions()}</select></label>
 <p>Basic lets you tap the points scored. Tap 0 to end a possession without recording a shot. Standard adds player buttons and scoring from the shot chart. You can skip player questions and review them later in Quick Stats → Players.</p>
 <label>Rebound tracking<select id="boardMode">${Object.entries(B.reboundModes).map(([k,label])=>`<option value="${k}" ${B.reboundMode(current)===k?'selected':''}>${label}</option>`).join('')}</select></label>
 <div class="check-grid">${Object.entries(B.fields).filter(([k])=>k!=='askBoard'&&!B.creditNames[k]).map(([k,label])=>`<label><input type="checkbox" id="opt-${k}" ${options[k]?'checked':''}>${label}</label>`).join('')}</div>
 <h3>Optional player credits</h3><button type="button" id="allCredits">Show all four after plays</button><p class="field-note">One tap after a play. No popup. You can always keep tracking.</p>
 <div class="check-grid">${Object.entries(B.creditNames).map(([k,label])=>`<label><input type="checkbox" id="opt-${k}" ${options[k]?'checked':''}>${label}</label>`).join('')}</div>
 <label>Apply to<select id="trackingScope"><option value="game">This game only</option><option value="team">This game + future ${esc(current.team)} games</option><option value="inherit">This game + return future team games to program settings</option><option value="program">This game + program default · ${esc(program)}</option></select></label>
 <p>Defaults include your tags, alerts, breakdown reasons and Quick Stats choices on this iPad. Team settings override program settings. Existing games stay as saved.</p>
 <button class="primary" id="applyTracking">Save settings</button>
 <div class="actions">${button('Back to game settings','game-more')}</div>`);
 $('allCredits').onclick=()=>{for(const k in B.creditNames)$('opt-'+k).checked=true;};
 $('level').onchange=e=>{
  const preset=e.target.value?B.preset(e.target.value):options;
  for(const k in B.fields)if(k!=='askBoard'&&!B.creditNames[k])$('opt-'+k).checked=preset[k];
  $('boardMode').value=B.reboundMode({tracking:preset});
 };
 $('applyTracking').onclick=async e=>{
  e.target.disabled=true;
  const values=Object.fromEntries(Object.keys(B.fields).map(k=>[k,k==='askBoard'?$('boardMode').value==='prompt':$('opt-'+k).checked]));
  values.reboundMode=$('boardMode').value;
  const scope=$('trackingScope').value;
  const saved=await mutate(g=>{B.apply(g,values);g.trackingProgram=program;});
  if(!saved){e.target.disabled=false;return;}
  close();
  if(scope!=='game'){
   try{
    const id=profileKey(program,scope==='program'?'':saved.team);
    const previous=await getGame(id);
    await putGame(scope==='inherit'?{id}:{id,options:values,focusBySide:saved.focusBySide,quickStats:saved.quickStats,alertSettings:saved.alertSettings,reasons:saved.creditSettings.reasons},previous?.revision||0);
   }catch(err){return toast('Game saved. Default failed. '+err.message);}
  }
  toast(scope==='game'?'Updated this game':'Game and default saved on this iPad');
 };
}
function radioRow(name,values){
 return '<div class="choice-row"><strong>'+({quality:'Shot quality',cause:'Cause'}[name])+'</strong>'+values.map(v=>`<label><input type="radio" name="${name}" value="${v}">${v}</label>`).join('')+'</div>';
}
const checked=name=>$('modalBody').querySelector('input[name="'+name+'"]:checked')?.value;
function turnoverDetail(){
 const id=current.draft.id;
 modal('Turnover',radioRow('cause',B.causes)+'<div class="actions" id="balls"><button>Live</button><button>Dead</button><button>Unknown</button></div>',current.draft.teamSide==='offense'?current.team:current.opponent);
 for(const b of $('balls').children)b.onclick=async()=>{
  const meta={ball:b.textContent,cause:checked('cause')||''};
  if(await mutate(g=>M.finishPossession(g,0,true,id,null,meta))){
   close();if(current.pendingCredit)showCredit();
  }
 };
}
const portraits=new Map();
function portrait(j){
 const key=B.photoKey(current,j);
 if(!portraits.has(key)){
  portraits.set(key,'');
  getGame(key).then(row=>{
   if(!portraits.get(key)&&row?.image?.startsWith('data:image/jpeg;base64,')){
    portraits.set(key,row.image);
    refreshPortraits(key);
   }
  }).catch(()=>portraits.delete(key));
 }
 const url=portraits.get(key);
 return `<img class="player-photo" draggable="false" alt="" data-photo="${esc(key)}" ${url?'src="'+esc(url)+'"':'hidden'}>`;
}
function refreshPortraits(key){
 for(const img of document.querySelectorAll('img[data-photo]')){
  if(img.dataset.photo!==key)continue;
  const url=portraits.get(key);
  img.hidden=!url;
  if(url)img.src=url;else img.removeAttribute('src');
 }
}
async function storePortrait(key,file){
 let image='';
 if(file){
  const url=URL.createObjectURL(file);
  try{
   const img=new Image();
   img.src=url;
   await img.decode();
   const canvas=document.createElement('canvas');
   canvas.width=canvas.height=128;
   const w=img.naturalWidth,h=img.naturalHeight,size=Math.min(w,h);
   canvas.getContext('2d').drawImage(img,(w-size)/2,(h-size)/2,size,size,0,0,128,128);
   image=canvas.toDataURL('image/jpeg',.8);
  }finally{URL.revokeObjectURL(url);}
 }
 const previous=await getGame(key);
 await putGame({id:key,image},previous?.revision||0);
 portraits.set(key,image);
 refreshPortraits(key);
}
function liveBoard(g){
 return pendingBoard?.id===g.id&&pendingBoard.revision+1===g.revision;
}
function ftBoard(g){
 const last=g.draft.playEvents.at(-1);
 return last?.type==='ftMiss'&&!last.rebound&&B.reboundMode(g)!=='off';
}
function boardBar(g,ft=false){
 if(!ft&&!liveBoard(g))return '';
 const p=ft?g.draft:g.possessions.at(-1),unit=ft?g.lineup:p.lineup;
 const players=['individual','prompt'].includes(B.reboundMode(g))?M.reboundPlayers(g,unit):[];
 const {us,them,ourBall,theirBall}=B.boardChoices(p.teamSide);
 const choice=(kind,label,description,j='')=>button(label,ft?'ft-board':'live-board','','data-revision="'+g.revision+'" data-kind="'+kind+'" data-j="'+esc(j)+'" aria-label="'+esc(description)+'"');
 const team=(name,result)=>choice(result,'<b>'+esc(name)+'</b><span>'+(result==='offensive'?'Offensive · keep ball':'Defensive · switch sides')+'</span>',name+' · '+result+' rebound');
 const shot=p.playEvents.at(-1),miss=(p.teamSide==='offense'?g.team:g.opponent)+(shot.jersey?' #'+shot.jersey:'')+' missed '+(ft?'a free throw':'a '+shot.type.at(-1)+'-pointer');
 return `<section id="boardBar" aria-label="Rebound after a miss">
  <div class="rb-heading"><strong>Who got the rebound?</strong><span>${esc(miss)}</span></div>
  <div class="rb-teams">${team(g.team,us)}${team(g.opponent,them)}</div>
  ${players.length?`<div class="board-five ${players.length>5?'board-scroll':''}" role="group" aria-label="Our rebounder">${players.map(j=>{
   const name=g.ourRoster.find(p=>String(p.jersey)===j)?.name||'';
   return choice(us,portrait(j)+'<span><b>#'+esc(j)+'</b><small>'+esc(name)+'</small></span>','Rebound · '+C.playerLabel(g,'us',j),j);
  }).join('')}</div>`:''}
  <div class="rb-dead"><span>No rebound</span>
   ${choice(ourBall,'Our ball','Dead ball · '+g.team)}${choice(theirBall,'Their ball','Dead ball · '+g.opponent)}
   ${ft?'':choice('skip','Skip for now','Skip rebound')}</div></section>`;
}
function reviewLink(g){
 if(g.transferLocked||B.reboundMode(g)==='off'||liveBoard(g)||ftBoard(g))return '';
 const n=M.boardQueue(g).length;
 return n?button(n+(n===1?' rebound':' rebounds')+' to review','board-review','rb-review'):'';
}
function reviewMisses(){
 const g=current,rows=M.boardQueue(g);
 if(!rows.length){close();toast('Rebounds reviewed');return;}
 modal('Review missed shots','<label>Missed shot<select id="rbPick">'+rows.map((p,i)=>{
  const shot=p.playEvents.at(-1);
  return '<option value="'+i+'">'+esc('Period '+p.period+' · Play '+p.sequence+' · '+(p.teamSide==='offense'?g.team:g.opponent)+(shot.jersey?' #'+shot.jersey:'')+' · '+(shot.type==='ftMiss'?'FT':shot.type.at(-1)+' pt'))+'</option>';
 }).join('')+'</select></label><div id="rbDecision"></div>');
 const draw=()=>{
  const p=rows[+$('rbPick').value],ours=p.teamSide==='offense',a=esc(ours?g.team:g.opponent),b=esc(ours?g.opponent:g.team);
  const mode=M.boardContinuation(g,p);
  $('rbDecision').innerHTML='<p>Who got the rebound?</p><div class="actions"><button data-rb="offensive">'+a+' · Offensive</button><button data-rb="defensive">'+b+' · Defensive</button></div><p>Dead ball · No rebound</p><div class="actions"><button data-rb="retain">'+a+' kept the ball</button><button data-rb="change">'+b+' got the ball</button></div><p>'+
   (mode==='join'?'Keeping the ball combines this miss with the next possession by the same team.':mode==='live'?'Keeping the ball resumes the missed possession.':'Only rebound totals change. Check any follow-up plays in the possession log.')+'</p>';
  $('rbDecision').onclick=async e=>{
   const result=e.target.dataset.rb;
   if(!result||busy)return;
   if(await mutate(next=>M.reviewBoard(next,p.possessionId,result,g.revision)))reviewMisses();
  };
 };
 $('rbPick').onchange=draw;draw();
}
function boardCreditLink(game,scope='all'){
 const n=M.missingRebounds(game).length;
 if(!n)return '';
 return game.transferLocked?'<p>Uncredited rebounds · '+n+'</p>':
  button('Assign uncredited rebounds · '+n,'missing-boards','',`data-scope="${esc(scope)}"`);
}
function showBoardCredits(scope,index=0){
 const entries=M.missingRebounds(B.windowGame(current,scope));
 if(!entries.length){showQuick('Players',scope);toast('All rebounds in this view have player credit.');return;}
 const entry=entries[index],unit=entry.lineup||[];
 const numbers=[...new Set([...unit,...knownShooters('offense').map(p=>p.jersey)])];
 const options=entries.map((r,i)=>{
  const where=r.draft?'Current possession':'Possession '+r.sequence;
  const shot=r.shooter?' · '+(r.type==='OREB'?'Our':'Their')+' #'+r.shooter+' missed':'';
  return `<option value="${i}" ${i===index?'selected':''}>${esc(r.type+' · P'+r.period+' · '+where+' · Play '+(r.index+1)+shot)}</option>`;
 });
 const cards=list=>list.map(j=>`<button type="button" data-credit-board="${esc(j)}">${portrait(j)}${esc(C.playerLabel(current,'us',j))}</button>`).join('');
 modal('Assign uncredited rebounds',`
 <label>Rebound · ${entries.length} left<select id="boardEntry">${options.join('')}</select></label>
 <p>Tap our rebounder to save. Team totals stay the same.</p>
 ${unit.length?'<h3>On court</h3><div class="credit-player-grid">'+cards(unit)+'</div>':''}
 <div class="actions" id="otherBoards">${cards(numbers.filter(j=>!unit.includes(j)))}</div>
 <form id="boardCreditForm"><label>Manual jersey #<input required maxlength="3" inputmode="numeric" pattern="[0-9]{1,3}" id="creditBoardNumber"></label>
 <div class="actions"><button class="primary" type="submit">Assign number</button><button type="button" id="backBoards">Back to Players</button></div></form>`,current.team);
 $('boardEntry').onchange=e=>showBoardCredits(scope,Number(e.target.value));
 $('backBoards').onclick=()=>showQuick('Players',scope);
 let saving=false;
 async function save(j){
  if(saving)return;
  saving=true;
  if(await mutate(g=>M.assignMissingRebound(g,entry,j)))showBoardCredits(scope);
  else saving=false;
 }
 for(const b of $('modalBody').querySelectorAll('[data-credit-board]'))b.onclick=()=>save(b.dataset.creditBoard);
 $('boardCreditForm').onsubmit=e=>{e.preventDefault();save($('creditBoardNumber').value);};
 $('modal').scrollTop=0;
}
function playerBoards(log){
 const rows=B.reboundRows(log);
 return rows.length?'<h3>Our credited rebounds</h3>'+statsTable(['Player','OREB','DREB','Total'],rows.map(r=>[C.playerLabel(current,'us',r.jersey),r.oreb,r.dreb,r.oreb+r.dreb])):'';
}
function unitBar(g){
 const five=g.lineup||[];
 return `<div class="unit-bar"><div>${five.length===5?button('<span><strong>Our five</strong><small>View stats ›</small></span>','lineup-read'):'<strong>Our five</strong><small>Offense &amp; defense</small>'}</div>
 ${five.map(j=>`<button data-action="five" data-out="${esc(j)}" aria-label="Sub out ${esc(C.playerLabel(g,'us',j))}">${portrait(j)}<span><b>#${esc(j)}</b><small>${esc(g.ourRoster.find(p=>String(p.jersey)===j)?.name||'')}</small></span></button>`).join('')}
 <button class="primary" data-action="five">${five.length?'Subs':'Choose five'}</button></div>`;
}
function five(out=''){
 const selected=new Set(current.lineup||[]),players=knownShooters('offense');
 const original=[...selected];
 const starting=selected.size!==5;
 let busy=false,drag,incoming='',addedNumber=false;
 modal(starting?'Choose our five':'Substitutions',`
 ${starting?'':'<label class="keep-shot"><input type="checkbox" id="multiSub">Keep open for multiple subs</label><small id="subSaved" role="status"></small>'}
 <div id="subs"></div>
 <div class="actions"><input inputmode="numeric" maxlength="3" id="subNumber" placeholder="Jersey #" aria-label="Jersey number"><button id="addSub">Add number</button>
 <button class="primary" id="saveFive"></button></div>
 <details><summary>Player photos</summary>
 <p>Saved only on this iPad. Named players share photos across games for the same program, team, season, name and number. Unnamed numbers use this game only.</p>
 <select aria-label="Player for photo" id="photoPlayer"></select>
 <input type="file" accept="image/*" aria-label="Add or replace photo" id="photoFile">
 <button id="removePhoto">Remove photo</button><p role="status" id="photoStatus"></p></details>
 <small>Saving five enables lineup tracking for this game. The five at the end of each possession get credit.</small>`,current.team+' · Offense & defense');
 function draw(){
  const card=p=>`<button data-j="${esc(p.jersey)}" class="${out===p.jersey?'leaving':incoming===p.jersey?'entering':''}">${portrait(p.jersey)}<b>#${esc(p.jersey)}</b><span>${esc(p.name)}</span></button>`;
  const bench=players.filter(p=>!selected.has(p.jersey));
  $('subs').innerHTML=`<h3>On court · ${selected.size}/5</h3><div class="unit-grid">${players.filter(p=>selected.has(p.jersey)).map(card).join('')}</div>
  <p aria-live="polite">${starting?'Tap five players, then save.':out?'Replacing '+esc(C.playerLabel(current,'us',out))+' · tap a bench player to sub in now.':incoming?esc(C.playerLabel(current,'us',incoming))+' coming in · tap who leaves.':'Tap one player from each group in either order, or drag a sub onto the floor.'}</p>
  <h3>Bench</h3><div class="unit-grid">${bench.map(card).join('')||'Add a jersey number below.'}</div>`;
  $('saveFive').disabled=selected.size!==5;
  $('saveFive').textContent=starting?'Save five · '+selected.size+'/5':'Done';
  const pick=$('photoPlayer'),prior=pick.value;
  pick.innerHTML=players.map(p=>`<option value="${esc(p.jersey)}">#${esc(p.jersey)} ${esc(p.name)}</option>`).join('');
  if(prior)pick.value=prior;
 }
 async function save(unit){
  if(busy)return;
  busy=true;
  const panel=$('subs'),stay=out&&$('multiSub')?.checked;
  const change=out?C.playerLabel(current,'us',out)+' out → '+C.playerLabel(current,'us',unit.find(j=>!selected.has(j)))+' in':'';
  if(await mutate(g=>B.saveUnit(g,unit,players.map(p=>p.jersey)))&&panel===$('subs')&&$('modal').open){
   if(stay){
    addedNumber=false;
    original.splice(0,original.length,...unit);
    selected.clear();
    unit.forEach(j=>selected.add(j));
    incoming=out='';
    $('subSaved').textContent='Saved · '+change;
    draw();
   }else{
    close();
    if(change)toast(change);
   }
  }
  busy=false;
 }
 function choose(j){
  if(busy||!j)return;
  if(starting){
   if(selected.has(j))selected.delete(j);
   else if(selected.size<5)selected.add(j);
   else return toast('Tap a starter to remove them first.');
  }else if(selected.has(j)){
   if(incoming){out=j;return save([...selected].map(n=>n===j?incoming:n));}
   out=out===j?'':j;
  }
  else if(out)return save([...selected].map(n=>n===out?j:n));
  else incoming=incoming===j?'':j;
  draw();
 }
 const subs=$('subs');
 subs.onpointerdown=e=>{
  const card=e.target.closest('[data-j]'),j=card?.dataset.j;
  if(starting||!j||selected.has(j)||!e.isPrimary)return;
  drag={j,x:e.clientX,y:e.clientY};
  card.setPointerCapture(e.pointerId);
 };
 subs.onpointercancel=()=>{drag=null;};
 subs.onpointerup=e=>{
  const start=drag;drag=null;
  if(!start||Math.hypot(start.x-e.clientX,start.y-e.clientY)<8)return;
  const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-j]')?.dataset.j;
  if(selected.has(target)){out=target;choose(start.j);}
  else draw();
 };
 subs.onclick=e=>choose(e.target.closest('[data-j]')?.dataset.j);
 $('addSub').onclick=()=>{
  const j=$('subNumber').value.trim();
  if(!/^\d{1,3}$/.test(j))return toast('Enter a jersey number.');
  if(busy)return;
  if(!players.some(p=>p.jersey===j)){players.push({jersey:j,name:''});addedNumber=true;}
  $('subNumber').value='';
  if(!selected.has(j))choose(j);else draw();
 };
 $('subs').backToGame=()=>{
  if(busy)return;
  const changed=addedNumber||original.length!==selected.size||original.some(j=>!selected.has(j));
  if(!changed||confirm('Leave without saving this lineup?'))close();
 };
 $('saveFive').onclick=()=>{if(busy)return;if(!starting&&!addedNumber)return close();out='';save([...selected]);};
 async function update(file){
  const j=$('photoPlayer').value,status=$('photoStatus');
  if(!j)return status.textContent='Add a player first.';
  status.textContent='Saving…';
  try{await storePortrait(B.photoKey(current,j),file);status.textContent='#'+j+(file?' photo saved':' photo removed');}
  catch{status.textContent='Could not save. Try a JPEG or PNG and check available storage.';}
 }
 $('photoFile').onchange=e=>{const file=e.target.files[0];if(file)update(file);e.target.value='';};
 $('removePhoto').onclick=()=>update(null);
 draw();
 $('modal').scrollTop=0;
}
async function adjustments(){
 const id='HUDDLE-'+current.id,prior=await getGame(id);
 modal('Three adjustments',[0,1,2].map(i=>`<label>Priority ${i+1}<input id="priority${i}" maxlength="140" value="${esc(prior?.items[i]||'')}"></label>`).join('')+'<button id="present">Save and present</button>');
 $('present').onclick=async()=>{
  const items=[0,1,2].map(i=>$('priority'+i).value.trim());
  try{
   await putGame({id,items},prior?.revision||0);
   modal('Our priorities',items.filter(Boolean).map(t=>'<h1>'+esc(t)+'</h1>').join('')+button('Edit','adjustments'),current.team);
  }catch(err){error(err);}
 };
}
async function nextPractice(){
 const id='PRACTICE-'+current.id,prior=await getGame(id),library=(await listDrillRecords()).filter(d=>d.format==='coachiq-drill-template');
 const needs=B.practiceNeeds(...breakdown(current));
 const suggestions=needs.map(([topic,why,pattern])=>{
  const drill=library.find(d=>pattern.test([d.name,d.folder,...d.tags].join(' ')));
  return '10 min · '+(drill?.name||topic)+' — '+why;
 });
 modal('Next practice',`<p>Starting points from the full game. Edit the minutes and drills before saving on this iPad.</p>
 <textarea rows="9" id="practiceText">${esc(prior?.plan??suggestions.join('\n'))}</textarea>
 <label>Saved drills<select id="libraryChoice"><option value="">Add a drill…</option>${library.map(d=>'<option>'+esc(d.name)+'</option>').join('')}</select></label>
 <button id="savePractice">Save practice plan</button>`);
 $('libraryChoice').onchange=e=>{if(e.target.value)$('practiceText').value+='\n10 min · '+e.target.value;e.target.value='';};
 $('savePractice').onclick=async()=>{
  try{await putGame({id,plan:$('practiceText').value},prior?.revision||0);close();toast('Practice saved with this report on this iPad');}catch(err){error(err);}
 };
}

function simpleZero(g){
 const cfg=B.config(g);
 return g.tracking&&!cfg.chart&&!cfg.players&&!cfg.quality&&!cfg.rebounds;
}

function liveTags(g){
 const tags=M.focusForSide(g);
 if(ftBoard(g)||liveBoard(g)||!B.showManualBoard(g))return tags.filter(t=>t.type!=='offensiveRebound');
 return tags.some(t=>t.type==='offensiveRebound')?tags:[...tags,{type:'offensiveRebound',label:'OREB'}];
}
