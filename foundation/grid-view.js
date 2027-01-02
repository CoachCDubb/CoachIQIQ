import {bindLive,keyOf,tasks,creditQueue,playerStrip} from './grid-live.js';
import {quickPlay,bindField,touchField} from './grid-fast.js';
import {scoreStrip} from './score-strip.js';
import {footballCheck} from './grid-check.js';
import {bindCall,callForm} from './grid-call.js';
import {ledger,callName,resolveCall} from './grid-analysis.js';
import {analysisView} from './grid-analysis-view.js';
import {footballIcon} from './football-art.js';
import {coachBoard} from './grid-coach.js';
import {tagsForm,readTags} from './grid-intel.js';
import {slots,boxScore} from './grid-players.js';
import {bindPlayers,creditsText,boxView,playerDetail} from './grid-box.js';
import {spotInput,bindSpot} from './grid-spot.js';
import {footballRoles} from './football.js';
import {timeoutsUsed,replay,spot,series,period,roles,snaps,tries,flips} from './gridiron.js';
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const button=(key,label=key,cls='')=>'<button type="button" data-g="'+esc(key)+'" class="'+cls+'">'+esc(label)+'</button>';
const row=html=>'<div class="gd-row">'+html+'</div>';
const select=(key,label,options,value)=>'<label>'+label+'<select name="'+key+'">'+options.map(([id,name])=>'<option value="'+esc(id)+'" '+(id===value?'selected':'')+'>'+esc(name)+'</option>').join('')+'</select></label>';
const num=(key,label,value,min=0,max=99)=>'<label>'+label+'<input name="'+key+'" type="number" required min="'+min+'" max="'+max+'" value="'+value+'"></label>';
const yards=(v=25)=>row(select('half','Side of field',[['own','Own'],['opp','Opponent']],v>50?'opp':'own')+num('yard','Yard line',Math.min(v,100-v),1,50));
const tabs=['Track','Coach','Drives','Stats','Players','Staff'];
const summary=s=>s.phase==='Play'?series(s)+' · '+spot(s.ball):s.phase;
export function gridView({uid,p,game,save,onClose,onHome,roster=[],program='preview',local=null,readFace=null,library=null,calls={}}){
 const panel=document.createElement('dialog');panel.className='gd';
 const owner=p.owner===uid,names=[game.team,game.opponent],team=i=>esc(names[i]);
 let analysis,qb='',offset46=0;
 function updateReport(){
  if(analysis&&record&&state)analysis.update(ledger(game,record.log,calls,state),roster);
 }
 const coach=coachBoard({uid,program,role:p.staff?.[uid]?.role,names,game,school:p.name,button,brief:local?.brief});
 const eligible=p.members.filter(id=>id===p.owner||footballRoles.slice(0,-1).includes(p.staff?.[id]?.role));
 const person=id=>!eligible.includes(id)?'Reassign staff':id===uid?'You':id===p.owner?'Head coach':p.staff?.[id]?.name||'Staff '+id.slice(-5);
 const sides=(side,label='Possession')=>select('side',label,names.map((n,i)=>[i,n]),side);
 let box,playerBox,quarter=0,selectedSide=0,focus=null;
 let record,state,offline,busy=false,tab='Track',sheet,notice='',closed=false;
 panel.innerHTML='<div class="gd-bar"><strong><span>Football</span></strong><small></small>'+(onHome?button('home45','Home'):'')+button('close',local&&owner?'Add iPads · Devices':local?'Devices':'Close')+'</div><div class="gd-body">Connecting to the game…</div>';
 document.body.append(panel);panel.showModal();
 const root=panel.querySelector('.gd-body'),status=panel.querySelector('small');
 status.insertAdjacentHTML('afterend',button('return44','Back to play')+button('check44','Game check'));
 const back=panel.querySelector('[data-g=return44]'),check=panel.querySelector('[data-g=check44]');
 back.hidden=check.hidden=true;
 function shortcuts(){
  check.hidden=!state||!record;
  back.hidden=check.hidden||record.final||tab==='Track'&&panel.scrollTop<280;
 }
 panel.addEventListener('scroll',shortcuts,{passive:true});
 root.onchange=e=>{
  const el=e.target;
  if(!busy&&tab==='Coach'&&el.dataset.gi){coach.change(el.dataset.gi,el.value);render();}
 };
 function dismiss(){sheet?.remove();sheet=null;}
 function close(){
  window.removeEventListener('blur',cancelDrag);
  window.removeEventListener('resize',cancelDrag);
  closed=true;analysis?.close();dismiss();panel.remove();}
 function fail(msg){entry=null;analysis?.close();dismiss();record=null;shortcuts();root.textContent=msg;status.textContent='Unavailable';}
 panel.oncancel=e=>{e.preventDefault();if(!busy)onClose();};
 panel.onclick=e=>{
  if(busy)return;
  const el=e.target.closest('[data-g]');
  if(el)action(el.dataset.g);

 };
 function refresh(data,disconnected){
  if(closed)return;
  if(record&&record.version>data.version)return;
  const changed=record&&record.version!==data.version;
  const sameTurn=local&&changed&&state&&!data.final&&record.log.length===data.log.length&&data.snapEpoch!=null&&data.snapEpoch===(record.snapEpoch??record.version)&&
   (record.editEpoch||0)===(data.editEpoch||0)&&record.creditSeat===data.creditSeat&&record.crew.every((v,i)=>v===data.crew[i]);
  if(sameTurn&&entry?.pending()&&!busy&&!sheet)entry.version=data.version;
  const draft=root.querySelector('[data-queue]'),number=draft?.querySelector('input')?.value;
  const inspecting=sheet?.classList.contains('check44');
  const logOpen=inspecting&&sheet.querySelector('details')?.open;
  const offset=inspecting&&sheet.scrollTop;
  if(!inspecting&&(disconnected||changed)){
   if(sheet&&!busy)notice='Entry closed without saving. Check the last play before trying again.';
   dismiss();
  }
  const previousPlayer=playerBox?.teams[selectedSide][focus];
  if(local&&!owner){
   const assigned=data.crew.indexOf(uid);
   if(assigned>=0&&record?.crew.indexOf(uid)!==assigned)coach.change('unit',assigned);
  }
  record=data;offline=disconnected;
  state=data.log.length?replay(data.log):null;
  box=state?boxScore(data.log,state):null;updateReport();
  if(!state||quarter>state.q)quarter=0;
  playerBox=quarter?boxScore(record.log,state,quarter):box;
  if(changed&&focus!==null){
   const key=previousPlayer?.key;
   focus=playerBox?.teams[selectedSide].findIndex(a=>a.key===key)??-1;
   if(focus<0)focus=null;
  }
  const focused=draft?.querySelector('input')===document.activeElement;
  if(draft&&!changed&&!disconnected&&!busy&&!notice&&record.creditSeat===uid&&tab==='Track'&&!inspecting){
   status.textContent=local.status();return;
  }
  render();
  const current=root.querySelector('[data-queue]');
  if(current&&number&&current.dataset.queue===draft.dataset.queue&&current.dataset.role===draft.dataset.role&&record.creditSeat===uid){
   current.querySelector('input').value=number;
   if(focused)current.querySelector('input').focus({preventScroll:true});
  }
  if(inspecting){
   if(!state)return dismiss();
   checkGame();
   const details=sheet.querySelector('details');
   if(details)details.open=!!logOpen;
   sheet.scrollTop=offset;
  }
 }
 const locked=()=>offline||record.final||game.us!=null;
 const canTrack=()=>!locked()&&(owner||eligible.includes(uid)&&record.crew[state?.turn]===uid);
 function crewForm(){
  return '<p>Keep all three on one device or split the work. Staff take over when possession changes. Only the head coach can undo, correct or finish.</p>'+
   roles.map((role,i)=>select('crew'+i,role,eligible.map(id=>[id,person(id)]),record.crew[i])).join('')+
   (local?select('creditSeat','Player credit · optional',[['','Lead handles players'],...eligible.filter(id=>id!==p.owner).map(id=>[id,person(id)])],record.creditSeat||'')+'<p>Give a helper jersey entry while you keep spotting plays. Names and photos stay on the lead.</p>':'')+
   '<p>Special teams records kickoffs and conversions. The active offense or defense scorer records punts and field goals.</p>';
 }
 function board(){
  const s=state;
  const used=timeoutsUsed(s);
  const caption=s.phase==='Play'?team(0)+(s.side?' on DEFENSE · '+team(1)+' ball':' on OFFENSE'):team(s.side)+' · '+(s.phase==='Kickoff'?'Receiving':s.phase==='Try'?'Conversion':'OT possession');
  const score=i=>'<div class="'+(!record.final&&s.side===i?'gd-ball':'')+'"><strong>'+s.scores[i]+'</strong><b>'+team(i)+'</b>'+(!record.final?'<small class="gd-used41">'+used[i]+' timeouts used '+(s.q>4?'this OT':'this half')+'</small>':'')+'</div>';
  const pos=v=>s.side?100-v:v;
  const field=!record.final&&tab==='Track'&&s.phase==='Play'&&!canTrack()?'<div class="gd-field"><div class="gd-gain" style="left:'+pos(s.line)+'%"></div><div class="gd-scrim" style="left:'+pos(s.ball)+'%"></div>'+[10,20,30,40,50,40,30,20,10].map((v,i)=>'<span style="left:'+(10+i*10)+'%">'+v+'</span>').join('')+'</div>':'';
  return '<div class="gd-board"><small class="gd-game">'+esc([p.name,game.team,game.day].filter(Boolean).join(' · '))+'</small><div class="gd-score">'+score(0)+'<div><small>'+(record.final?'FINAL':period(s.q)+(s.clock?' · Last clock '+esc(s.clock):''))+'</small><h2>'+(record.final?'Game report':esc(summary(s)))+'</h2></div>'+score(1)+'</div>'+
   (record.final||tab!=='Track'?'':'<div class="gd-banner '+(s.phase!=='Play'?'gd-special':s.side?'gd-defense':'')+'">'+(s.side?'← ':'')+caption+(s.side?'':' →')+'</div>'+field+(field?'<div class="gd-key"><span>Ball</span><span>'+(s.line===100?'Goal line':'First down · '+spot(s.line))+'</span>'+'</div>':''))+'</div>';
 }
 function line(h,edit=true){
  const i=h.index,e=record.log[i];
  const extra=[callName(resolveCall(e,h.before.side,calls)),creditsText(e,roster,h.before.side),...Object.values(readTags(e.tags||{}))].filter(Boolean).join(' · ');
  const change=edit&&owner&&!locked()&&slots(e.type,h.before.side).flat().length?button('credit'+i,extra?'Edit players & tags':'Add players & tags'):'';

  return '<div class="gd-line"><small>'+period(h.before.q)+' '+esc(h.before.clock)+' · '+team(h.team)+' · '+esc(h.before.phase==='Start'?'Start':summary(h.before))+'</small><b>'+esc(h.type)+' '+esc(h.detail)+'</b>'+esc(h.note||'')+(extra?'<span>'+esc(extra)+'</span>':'')+change+'</div>';
 }
 function driveStrip(d){
  if(!d||d.result!=='In progress'||!d.plays)return '';
  const recent=state.history.filter(h=>h.driveNo===d.index&&snaps.includes(h.type)).slice(-5);
  return '<div class="gd-recent"><b>Last plays</b>'+recent.map(h=>{
   const gain=record.log[h.index].yards||0;
   return '<button type="button" data-g="review'+h.index+'" class="'+(gain<0?'loss':gain>0?'gain':'')+'">'+
    (h.type==='Incomplete'?'Incomplete':h.type+' '+(gain>0?'+':'')+gain)+'</button>';
  }).join('')+'</div>';
 }
 function fastBar(last){
  const q=roster.find(p=>keyOf(p)===qb);
  const field=touchField(state.side?'<small>OUR DEFENSE</small>':button('qb46',q?'QB · #'+q.number+' '+q.name:qb?'QB · #'+qb:'Set QB'));
  return '<section class="fast45" aria-label="Quick team plays">'+field+
   '<div class="receipt45" role="status">'+(last.index?'<b>Last · '+team(last.before.side)+' · '+esc(last.type)+' '+esc(last.detail)+esc(Object.keys(record.log[last.index].credit||{}).length?' · '+creditsText(record.log[last.index],roster,last.before.side):'')+'</b>'+(owner?button('undo45','Undo last play'):''):'Choose a player after Run or Pass. Drag directly for team stats.')+'</div></section>';
 }
 let nextTap=0,entry;
 const cancelDrag=()=>entry?.cancel();
 window.addEventListener('blur',cancelDrag);
 window.addEventListener('resize',cancelDrag);
 function track(){
  const s=state,last=s.history.at(-1),drive=s.drives.at(-1);
  const controls=s.phase==='Play'?'<details class="detail46"><summary>Detailed play · Players, playbook & tags</summary>'+row(snaps.map(t=>button(t,t,'gd-main')).join(''))+'</details>'+
   row(flips.map(t=>button(t)).join(''))+row(button('Field goal','Field goal +3')+button('Safety')+button('Penalty')+button('Timeout')):
   s.phase==='Try'?row(tries.map(t=>button(t,t,'gd-main')).join('')):
   row(button(s.phase,s.phase==='Kickoff'?'Record kick return':'Start OT possession','gd-main'));
  const {missing}=footballCheck(s,box);
  const queue=owner&&!locked()&&missing.length?button('credit'+missing[0].index,'Add our players · '+missing.length+' '+(missing.length===1?'play':'plays'),'gd-queue41'):'';
  const halftime=s.q===3&&last.type==='Period'?button('half','Open halftime report','gd-active'):'';
  const credit=local&&record.creditSeat===uid&&!locked(),items=credit?tasks(record.log,s):[];
  const helper=credit?(items.length?creditQueue(items,offset46):'<div class="crew46">Player credit · All caught up</div>'):'';
  const work=local&&owner&&record.creditSeat?' · '+esc(person(record.creditSeat))+' · '+tasks(record.log,s).length+' player credits left':'';
  return helper+halftime+'<div class="gd-turn"><b>'+roles[s.turn]+' · '+esc(person(record.crew[s.turn]))+work+'</b>'+
   (s.phase==='Play'?'Drive '+drive.index+' · '+drive.plays+(drive.plays===1?' play':' plays')+' · '+drive.yards+' yd':s.phase==='Try'?'Choose the conversion result':s.phase==='Kickoff'?'Enter the spot after the kick':'Choose the starting spot')+'</div>'+
   (offline?'':canTrack()?(s.phase==='Play'?fastBar(last)+button('fast41','Quick spot · enter yard line','gd-fast41'):'')+controls:'<p>Following live. '+esc(person(record.crew[s.turn]))+' enters this play.</p>')+
   (owner&&!locked()&&['Run','Complete','Sack'].includes(last.type)?button('respot','Fix last spot','gd-respot41'):'')+
   queue+driveStrip(drive)+(last&&s.history.length>1?line(last):'')+
   (owner&&!locked()?row((record.log.length>1?button('undo','Undo last'):'')+button('Correction','Correct game')+button('Period','End period')+button('finish','Finish game')):'');
 }
 function report(){
  const s=state;
  const scoring=s.history.map((h,i)=>{
   const prior=s.history[i-1]?.scores||[0,0];
   if(prior.every((n,j)=>n===h.scores[j]))return '';
   const scorer=h.scores[0]!==prior[0]?0:1;
   return '<div class="gd-line"><b>'+period(h.before.q)+' · '+(h.type==='Correction'?'Correction':team(scorer)+' · '+esc(h.type))+'</b>'+esc(h.note)+'<strong>'+h.scores.join(' – ')+'</strong></div>';
  }).join('');
  const table=items=>'<table><thead><tr><th>Team totals</th><th>'+team(0)+'</th><th>'+team(1)+'</th></tr></thead><tbody>'+items.map(([key,a,b])=>'<tr><th>'+esc(key)+'</th><td>'+a+'</td><td>'+b+'</td></tr>').join('')+'</tbody></table>';
  const totals=[['Plays','plays'],['Net yards','yards'],['Run yards','rush'],['Pass yards','pass'],['Sacks taken','sacks'],['Sack yards (net)','sackYards'],['Completions / attempts',a=>a.completions+' / '+a.attempts],['First downs','first'],['Third downs',a=>a.converted+' / '+a.third],['Fourth downs',a=>a.fourthMade+' / '+a.fourth],['Giveaways','lost']];
  return button('analysis','Play effectiveness','gd-active')+table([...s.quarters.map((v,i)=>[period(i+1),...v]),['Score',...s.scores],['Timeouts used · '+(s.q>4?period(s.q):'this half'),...timeoutsUsed(s)],...totals.map(([n,k])=>[n,...s.stats.map(a=>typeof k==='function'?k(a):a[k])])])+
   '<p>Tracking totals only. Net yards include sacks. Returns, penalty yards and yardage before lost fumbles are excluded. Score corrections apply to the current period.</p><h3>Scoring summary</h3>'+(scoring||'<p>No scores yet.</p>');
 }
 function drives(){
  const groups=new Map(state.drives.map(d=>[d.index,[]]));
  for(const h of state.history)groups.get(h.driveNo)?.push(h);
  return state.drives.slice().reverse().map(d=>'<details data-fold="drive'+d.index+'"><summary>'+d.index+' · '+team(d.side)+' · '+esc(record.final&&d.result==='In progress'?'End of game':d.result)+'<span>'+period(d.q)+' · '+spot(d.start)+' · '+d.plays+(d.plays===1?' play':' plays')+' · '+d.yards+' yd</span></summary>'+groups.get(d.index).map(h=>line(h)).join('')+'</details>').join('')+
   '<h3>Every entry · latest first</h3>'+state.history.slice().reverse().map(h=>line(h)).join('');
 }
 function players(){
  const player=playerBox.teams[selectedSide][focus];
  const periods='<div class="gd-row gd-lens41">'+Array.from({length:state.q+1},(_,i)=>button('period41-'+i,i?period(i):'Whole game',i===quarter?'gd-active':'')).join('')+'</div>';
  const directory=selectedSide?[]:roster;
  return periods+(player?playerDetail(player,directory,state.history,line,button,names[selectedSide]):boxView(playerBox,selectedSide,names,directory,line,state.history,button,owner&&!locked()));
 }
 function render(){
  if(closed||!record)return;
  shortcuts();
  status.textContent=busy?'Saving…':local?local.status():offline?'Offline · entry paused':record.final?'Final':record.version?'Synced':'Connected';
  // A same-revision heartbeat must not replace a captured pointer.
  if(entry?.pending()&&state&&canTrack()&&!busy&&!sheet&&tab==='Track'&&entry.version===record.version&&!notice)return;
  entry=null;
  const pregame=local&&owner&&!state;
  const intro='<p>'+esc(game.day)+' · '+team(0)+' vs '+team(1)+'</p>';
  const info=local?.note()||(offline?'Reconnect to enter plays. Showing the last confirmed game.':'');
  const note='<div class="notice44'+(offline||notice?' attention':'')+'" role="status">'+esc([notice,info].filter(Boolean).join(' '))+'</div>';
  if(!state){
   root.innerHTML=intro+note+(game.us!=null?'<h2>Final · '+game.us+' – '+game.them+'</h2><p>Manual score. No plays tracked.</p>':owner&&!offline?'<h2>Ready for kickoff?</h2><p>Choose who receives, then start at kickoff or enter the first spot after the return. '+(local?'Saved on this iPad.':'Keep this device online.')+'</p>'+row(button('Start','Start game','gd-main'))+(pregame?'<section class="pilot45"><b>'+(local.paired?.()?'Helpers paired · Choose assignments in Start game':'Using 2–8 iPads?')+'</b><p>Pair each helper before kickoff. On the other iPad, open Football and enter the nine-digit code under Assistant iPad.</p>'+button('close45','Add iPads')+'<p>Then choose Start game → Assign staff to split offense, defense and special teams.</p></section>':'<p>Choose Assign staff in Start game for online scoring. For nearby iPads, start from the CoachSense app instead.</p>'):'<p>Waiting for the lead to start football.</p>');return;
  }
  if(record.final&&tab==='Track')tab='Stats';
  const nav=tabs.filter(t=>!record.final||t!=='Track').map(t=>button(t,t,t===tab?'gd-active':'').replace('>',()=> '>'+footballIcon(t))).join('');
  const expanded=new Set([...root.querySelectorAll('[data-fold][open]')].map(el=>el.dataset.fold));
  const top=tab==='Coach'?'<div class="gi-score">'+team(0)+' '+state.scores[0]+' · '+(record.final?'Final':period(state.q))+' · '+state.scores[1]+' '+team(1)+'</div>':board();
  root.innerHTML=top+'<div class="gd-row gd-nav">'+nav+'</div>'+note+
   (tab==='Coach'?button('analysis','Play effectiveness','gd-active')+coach.html(record.log,state,roster,record.final,calls):tab==='Track'?track():tab==='Stats'?report():tab==='Drives'?drives():tab==='Players'?players():
    (local?'<p>Player credit · <b>'+esc(person(record.creditSeat||p.owner))+'</b></p>':'')+roles.map((t,i)=>'<p>'+t+' · <b>'+esc(person(record.crew[i]))+'</b></p>').join('')+(owner&&!locked()?button('assign','Change assignments','gd-main'):'')+(local?(owner?button('close45','Add iPads'):'')+'<p>Assign offense, defense and kicks. Choose Player credit for a helper who enters jersey numbers while you keep spotting plays.</p>':'<p>Anyone on program staff can follow this game. Assignments apply to this matchup only.</p>'))+
   (tab==='Stats'||tab==='Drives'||tab==='Players'?(local?'':button('print','Print or save PDF')):'');
  root.querySelector('.gd-nav .gd-active')?.setAttribute('aria-current','page');
  for(const el of root.querySelectorAll('[data-fold]'))el.open=expanded.has(el.dataset.fold);
  const queue=root.querySelector('[data-queue]');
  if(queue)root.querySelector('.keys46').onclick=e=>{
   const digit=e.target.closest('button')?.dataset.digit;
   if(!digit||busy)return;
   const input=queue.querySelector('input');
   input.value=digit==='Clear'?'':(input.value+digit).slice(0,3);
  };
  if(queue)queue.onsubmit=e=>{
   e.preventDefault();
   if(busy||locked()||!queue.isConnected||record.creditSeat!==uid)return;
   const fill={index:Number(queue.dataset.queue),role:queue.dataset.role,number:queue.querySelector('input').value};
   commit(record.log,record.crew,false,{fill});
  };
  if(root.querySelector('[data-spot]')){
   const live=bindLive(root,{roster,photos:local?.photos,readFace,log:record.log,state,qb});
   const version=record.version;
   const bound=bindField(root,state,(type,gain)=>{
    if(busy||sheet||closed||!record||bound!==entry||bound.version!==record.version||tab!=='Track'||!canTrack()||performance.now()<nextTap)return;
    const play=quickPlay(state,type,gain);
    if(!play)return;
    play.credit=live.credit(type,state.ball+gain);
    nextTap=performance.now()+450;
    commit([...record.log,play]);
   },live.show);
   entry=bound;
   entry.version=version;
  }
 }
 function quickSpot(end){
  const s=state,base=record;
  const d=form('Where did the play end?', '<div class="gd-fastEntry"><b>'+team(s.side)+' · '+esc(summary(s))+'</b>'+spotInput+
   '<p>Save a team play now. The lead can add players from Track or Drives.</p>'+
   row(['Run','Complete','Sack'].map(t=>button('quick'+t,'Save '+(t==='Complete'?'completion':t.toLowerCase()),'gd-fastSave')).join(''))+
   '<p>Or add players before saving</p>'+row(['Run','Complete','Sack'].map(t=>button(t)).join(''))+'</div>',null);
  const read=bindSpot(d,s,'Run',end);
  const formNode=d.querySelector('form');
  const yard=formNode.elements.yard;
  if(end==null){yard.value='';yard.dispatchEvent(new Event('input'));yard.focus();}
  function guard(){
   let n;
   try{n=read();}catch{}
   for(const b of d.querySelectorAll('.gd-fastEntry [data-g]'))b.disabled=n==null||(b.dataset.g.endsWith('Sack')&&n>s.ball);
  }
  d.addEventListener('input',guard);d.addEventListener('click',guard);d.addEventListener('keyup',guard);guard();
  for(const b of d.querySelectorAll('.gd-fastEntry [data-g]')){
   b.onclick=()=>{
    if(busy||sheet!==d||locked()||!canTrack()||base.version!==record.version)return;
    const fast=b.dataset.g.startsWith('quick'),type=b.dataset.g.replace(/^quick/,'');
    try{
     const n=read();
     if(type==='Sack'&&n>s.ball)throw Error('A sack cannot gain yards. Check the spot.');
     if(!fast)return action(type,n);
     commit([...base.log,{type,yards:n-s.ball,credit:{},tags:{},note:'',clock:''}]);
    }catch(e){d.querySelector('[role=alert]').textContent=e.message;}
   };
  }
 }
 function form(title,html,submit,label='Save play'){
  dismiss();const d=sheet=document.createElement('dialog');d.className='gd-sheet';
  d.innerHTML='<h2>'+esc(title)+'</h2><form>'+html+'<p role="alert"></p>'+row((submit?'<button class="gd-main">'+label+'</button>':'')+button('cancel','Cancel'))+'</form>';
  d.oncancel=e=>{e.preventDefault();if(!busy)dismiss();};
  d.onclick=e=>{
   const r=d.getBoundingClientRect();
   if(!busy&&(e.target.closest('[data-g=cancel]')||e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)))dismiss();
  };
  d.querySelector('form').onsubmit=e=>{
   e.preventDefault();if(sheet!==d||!submit||busy||locked())return;
   const data=Object.fromEntries(new FormData(e.target));
   try{submit(data);}catch(err){d.querySelector('[role=alert]').textContent=err.message;}
  };
  document.body.append(d);d.showModal();return d;
 }
 async function commit(log,crew=record.crew,final=false,attachment={}){
  if(busy||locked())return;
  const version=record.version;
  try{
   replay(log);busy=true;status.textContent='Saving…';
   if(sheet)sheet.inert=true;
   await save({log,crew,version,final,...attachment});
   dismiss();notice='';
  }catch(e){
   const msg=e.code?'Save failed. Check the connection, staff assignments and last play.':e.message;
   if(sheet)sheet.querySelector('[role=alert]').textContent=msg;else notice=msg;
  }finally{busy=false;if(sheet)sheet.inert=false;render();}
 }
 function checkGame(){
  const s=state,{changes,missing,balanced,adjusted}=footballCheck(s,box);
  const item=(title,text,warn=false)=>'<div class="item44'+(warn?' attention':'')+'"><b>'+esc(title)+'</b>'+esc(text)+'</div>';
  const card=scoreStrip(names,s.scores,s.quarters,period).outerHTML;
  const sync=local?.readiness?.();
  const used=timeoutsUsed(s);
  const current=record.final?'Final':period(s.q)+' · '+summary(s);
  const description=record.final?'Compare each period with the official book.':roles[s.turn]+' · '+(record.crew[s.turn]===uid?'You record the next play.':person(record.crew[s.turn])+' records the next play.');
  const stats=names.map((n,i)=>n+' '+used[i]).join(' · ');
  const jumps=[button('Drives','Review plays')];
  if(!record.final&&owner&&!locked()&&missing.length)jumps.push(button('credit'+missing[0].index,'Add our players · '+missing.length));
  if(!record.final&&owner&&!locked()){
   jumps.push(button('Correction','Correct game'),button('assign','Change assignments'));
   if(s.phase!=='Try')jumps.push(button('Period','End period'),button('finish','Review final'));
  }
  if(local)jumps.push(button('close','Open devices'));
  const scoring=changes.slice().reverse().map(c=>{
   const detail=c.delta.map((n,i)=>n?team(i)+' '+(n>0?'+':'')+n:'').filter(Boolean).join(' · ');
   return '<li><b>'+period(c.q)+' · '+detail+'</b><span>'+esc(c.type)+' · '+c.scores.join('–')+'</span></li>';
  }).join('');
  const content=card+item(current,description)+
   (sync?item(sync.title,sync.text,sync.warn):item(offline?'Entry paused':'School game',offline?'Reconnect to see the latest plays.':'Only confirmed plays are shown.',offline))+
   (!record.final?item('Timeouts used '+(s.q>4?'this overtime':'this half'),stats):'')+
   (!balanced?item('Totals disagree','Check the score with the official book.',true):'')+
   (s.phase==='Try'?item('Conversion pending','Record the try or choose No try before ending the period.',true):'')+
   (adjusted?item('Score adjusted','Corrections count in the period they were entered. Compare the scoring log below.',true):'')+
   '<div class="jump44">'+jumps.join('')+'</div>'+
   (scoring?'<details><summary>Scoring log · latest first</summary><ol class="points44">'+scoring+'</ol></details>':'');
  const d=sheet?.classList.contains('check44')?sheet:form('Game check','<div class="checkBody44"></div>',null);
  const body=d.querySelector('.checkBody44');
  if(body.innerHTML!==content)body.innerHTML=content;
  d.classList.add('check44');
  d.querySelector('[data-g=cancel]').textContent='Back to game';
  d.querySelector('.jump44').onclick=e=>{
   const target=e.target.closest('[data-g]');
   if(!target||busy||sheet!==d)return;
   dismiss();action(target.dataset.g);
  };
 }
 function action(t,preset){
  if(t==="passSack"||t==="passInterception")t=t.slice(4);
  if(t==='home45')return onHome?.();
  if(t==='close'||t==='close45')return onClose(t==='close45'||!!(local&&owner&&!record?.final));
  if(!record)return;
  if(t==='check44'&&state)return checkGame();
  if(t==='return44'){if(!record.final)return action('Track');return;}
  if(t==='analysis'){
   analysis=analysisView({title:game.team+' vs '+game.opponent,access:library!==null,onClose:()=>{analysis=null;}});
   updateReport();return;
  }
  if(t==='half'){tab='Coach';coach.change('unit',3);render();panel.scrollTop=0;return;}
  if(t.startsWith('gi:')){
   const [,key,v]=t.split(':');coach.change(key,v);render();
   if(key==='unit')panel.scrollTop=0;
   return;
  }
  if(t.startsWith('period41-')){
   quarter=Number(t.split('-')[1]);focus=null;
   playerBox=quarter?boxScore(record.log,state,quarter):box;
   render();panel.scrollTop=0;return;
  }
  if(t==='team0'||t==='team1'){selectedSide=Number(t.at(-1));focus=null;render();return;}
  if(t.startsWith('focus')){focus=Number(t.slice(5));render();panel.scrollTop=0;return;}
  if(tabs.includes(t)){if(t!=='Players'){quarter=0;playerBox=box;}tab=t;focus=null;notice='';render();panel.scrollTop=0;return;}
  if(t==='print'){window.print();return;}
  if(t.startsWith('review')){
   const h=state.history[+t.slice(6)];
   const d=form('Play review',line(h)+'<p>Next · '+team(h.after.side)+' · '+esc(summary(h.after))+'</p>',null);
   const edit=d.querySelector('[data-g^=credit]');
   if(edit)edit.onclick=()=>action(edit.dataset.g);
   d.querySelector('[data-g=cancel]').textContent='Close';
   return;
  }
  if(locked())return;
  const s=state,log=record.log,crew=d=>roles.map((_,i)=>d['crew'+i]);
  const yard=d=>d.half==='opp'?100-Number(d.yard):Number(d.yard);
  if(t==='assign'&&owner)return form('Assign this game',crewForm(),d=>commit(log,crew(d),false,local?{creditSeat:d.creditSeat}:{}),'Save staff');
  if(t==='Start'&&owner){
   const d=form('Opening possession',sides(0,'Receiving team')+'<label><input type="checkbox" name="kick" checked> Start with kickoff</label><div hidden>'+yards()+'</div><details '+(local?.paired?.()?'open':'')+'><summary>Assign staff · optional</summary>'+crewForm()+'</details>',v=>commit([{type:t,side:+v.side,kick:!!v.kick,spot:v.kick?25:yard(v)}],crew(v),false,local?{creditSeat:v.creditSeat}:{}),'Start game');
   const kick=d.querySelector('[name=kick]');
   kick.onchange=()=>{
    kick.parentElement.nextElementSibling.hidden=kick.checked;
    d.querySelector('[name=yard]').disabled=kick.checked;
   };
   kick.onchange();return;
  }
  if(t==='later46'){offset46++;render();return;}
  if(!canTrack())return;
  if(t==='qb46'){
   const d=form('Our quarterback','<p>Applies to quick passes until you change it or close the game. Team only clears the selection.</p>'+
    (roster.length?'':'<label>Quarterback jersey<input name="quarterback" required inputmode="numeric" pattern="[0-9]{1,3}" maxlength="3"></label>')+
    playerStrip(roster,local?.photos,'qb',qb,null,[]),roster.length?null:data=>{
     qb=data.quarterback;entry=null;dismiss();render();
    },'Set quarterback');
   d.classList.add('qb46');
   if(readFace)for(const img of d.querySelectorAll('[data-live-face]'))readFace(img.dataset.liveFace).then(src=>{if(src&&img.isConnected){img.src=src;img.hidden=false;}});
   d.querySelector('.strip46').onclick=e=>{
    const el=e.target.closest('[data-pick]');if(!el)return;
    qb=el.dataset.pick;entry=null;dismiss();render();
   };
   return;
  }
  if(t==='respot'&&owner){
   const e=log.at(-1),h=s.history.at(-1);
   if(!['Run','Complete','Sack'].includes(e.type))return;
   const d=form('Fix last spot · '+e.type,'<p>'+team(h.before.side)+' · '+esc(summary(h.before))+'</p>'+spotInput+
    '<p>Recalculates the score, down, distance and player yards. Keeps the play and credits.</p>',()=>{
     const replacement={...e,yards:read()-h.before.ball};
     commit([...log.slice(0,-1),replacement]);
    },'Save corrected spot');
   const read=bindSpot(d,h.before,e.type,h.before.ball+e.yards);
   return;
  }
  if(t==='fast41'&&s.phase==='Play')return quickSpot();
  if(t.startsWith('credit')&&owner){
   const i=Number(t.slice(6)),e=log[i],h=s.history[i];
   const d=form('Players and play tags',line(h,false)+callForm(e.type,h.before.side,library,calls,e)+'<div class="gd-credit"></div>'+tagsForm(e.type,e.tags),data=>{
    const next=log.slice(),credit=read();
    const a=attachment();
    next[i]={...e,credit,tags:readTags(data)};
    if(a.link)next[i].call=a.link;else delete next[i].call;
    commit(next,record.crew,false,a);
   },'Save players');
   const attachment=bindCall(d,h.before.side,library,calls,e);
   const read=bindPlayers(d,e.type,h.before.side,roster,names,log,s,e.credit);
   return;
  }
  if(t==='undo45'&&owner)return action('undo');
  if(t==='undo')return form('Undo last entry?',line(s.history.at(-1),false),()=>commit(log.slice(0,-1)),'Undo');
  if((t==='finish'||t==='Period')&&s.phase==='Try'){notice='Record the try first, or choose No try.';render();return;}
  if(t==='finish'&&!footballCheck(s,box).balanced){notice='Check the scoring totals before finishing.';render();return;}
  if(t==='finish')return form('Confirm final score',(s.scores[0]===s.scores[1]?'<p class="tie44">Tie game. If overtime is required, cancel and choose End period.</p>':'')+'<div class="gd-final">'+team(0)+' '+s.scores[0]+' – '+s.scores[1]+' '+team(1)+'</div><div class="gd-splits">'+s.quarters.map(([a,b],i)=>'<span>'+period(i+1)+'<b>'+a+' – '+b+'</b></span>').join('')+'</div>'+(s.q<4?'<p><strong>Still in '+period(s.q)+'.</strong> If play continues, cancel and choose End period.</p>':'')+(box.missing.length?'<p>'+box.missing.length+' plays have missing credits across both teams. To fill them in, cancel and open Players.</p>':'')+(local?.school?'<p>Lock this game and send its plays, credits, calls and notes to the school when online. Wait for Final saved to school before clearing.</p>':local?'<p>This locks the local game. Check both iPads for waiting plays. Export from Devices after finishing.</p>':'<p>This locks the play log and updates your schedule. Review both scores first.</p>'),()=>commit(log,record.crew,true),'Lock final');
  const opt=callForm(t,s.side,library,calls,{},log)+'<div class="gd-credit"></div>'+tagsForm(t)+'<details><summary>Note or clock</summary><label>Play note<input maxlength="100" name="note"></label><label>Time left (optional)<input name="clock" placeholder="8:42" maxlength="5"></label></details>';
  let credits=()=>({});
  let attachment=()=>({});
  function withPlayers(d){attachment=bindCall(d,s.side,library,calls);credits=bindPlayers(d,t,s.side,roster,names,log,s);}
  function add(e,d={}){
   if(e.td&&e.onside)throw Error('Choose either a return touchdown or a recovery by the kicking team.');
   const a=attachment();
   return commit([...log,{type:t,...e,...(a.link?{call:a.link}:{}),credit:credits(),tags:readTags(d),clock:d.clock||'',note:(d.note||'').trim()}],record.crew,false,a);
  }
  if(t==='Period'){
   const d=form('Start '+period(s.q+1),'<label><input name="reset" type="checkbox" '+(s.q===2||s.q>=4?'checked':'')+'> Start a new possession</label>'+sides(1-log[0].side,s.q>=4?'First possession in overtime':'Next receiver if changing possession')+'<p>Leave unchecked to carry the down and spot over.</p>',d=>add({reset:!!d.reset,side:+d.side}),'Next period');
   const resetBox=d.querySelector('[name=reset]'),side=d.querySelector('[name=side]');
   resetBox.onchange=()=>{side.parentElement.hidden=!resetBox.checked;};
   resetBox.onchange();return;
  }
  if(t==='Correction')return form('Correct game',(s.phase==='Play'?'':'<p><strong>This skips the pending '+esc(s.phase)+' and starts a new drive.</strong></p>')+sides(s.side)+yards(s.phase==='Play'?s.ball:s.phase==='OT possession'?75:25)+row(num('down','Down',s.phase==='Play'?s.down:1,1,4)+num('distance','To go',s.phase==='Play'?s.line-s.ball:10,1,99))+row(num('us',team(0),s.scores[0],0,999)+num('them',team(1),s.scores[1],0,999))+'<p>Resumes scrimmage at this spot. Use Undo for play stats.</p>',d=>add({side:+d.side,spot:yard(d),down:+d.down,distance:+d.distance,scores:[+d.us,+d.them]}),'Apply correction');
  if(t==='Penalty'){
   const options=[-15,-10,-5,5,10,15].filter(n=>s.ball+n>0&&s.ball+n<100);
   const quick=options.map(n=>'<button type="button" data-delta="'+n+'">'+(n>0?'+':'')+n+'</button>').join('');
   const penalty=v=>({spot:yard(v),rule:v.rule});
   const d=form('Official spot after penalty','<p>'+team(s.side)+' · '+summary(s)+'</p><div class="gd-presets">'+quick+'</div>'+yards(s.ball)+
    select('rule','Ruling',['Replay down','First down','Loss of down'].map(x=>[x,x]))+'<div role="status" class="gd-next"></div>'+opt,v=>add(penalty(v),v));
   const formNode=d.querySelector('form'),f=formNode.elements;
   function preview(){
    const msg=d.querySelector('.gd-next');
    if(!f.yard.validity.valid){msg.textContent='Enter a yard line from 1 to 50';return;}
    const v=Object.fromEntries(new FormData(formNode));
    const next=replay([...log,{type:t,...penalty(v)}]);
    msg.textContent=(s.side!==next.side?'Turnover on downs · ':'')+names[next.side]+' · '+summary(next);
   }
   for(const b of d.querySelectorAll('[data-delta]'))b.onclick=()=>{
    const n=s.ball+Number(b.dataset.delta);
    f.half.value=n>50?'opp':'own';f.yard.value=Math.min(n,100-n);preview();
   };
   for(const input of [f.yard,f.half,f.rule])input.oninput=preview;
   preview();return;
  }
  if(t==='Timeout')return form(t,'<p>Used '+(s.q>4?'in '+period(s.q):'this half')+' · '+timeoutsUsed(s).map((n,i)=>team(i)+' '+n).join(' · ')+'</p>'+sides(s.side,'Timeout charged to')+opt,d=>add({side:+d.side},d));
  if(flips.includes(t)||['Kickoff','OT possession'].includes(t)){
   const receiving=flips.includes(t)?1-s.side:s.side;
   const ot=t==='OT possession';
   const d=form(t,'<div class="gd-next" role="status"></div><div class="gd-landing">'+yards(ot?75:25)+
    '<div class="gd-presets">'+(ot?[90,75,50]:[20,25,35,50]).map(n=>'<button type="button" data-at="'+n+'">'+spot(n)+'</button>').join('')+'</div></div>'+
    (!ot?'<label><input type="checkbox" name="td"> Return touchdown</label>':'')+(t==='Kickoff'?'<label><input type="checkbox" name="onside"> Kicking team recovered (use their spot)</label>':'')+opt,
    v=>add({spot:v.td?1:yard(v),td:!!v.td,onside:!!v.onside},v));
   const f=d.querySelector('form').elements;
   function preview(){
    const side=f.onside?.checked?1-receiving:receiving;
    const td=!!f.td?.checked;
    d.querySelector('.gd-landing').hidden=td;f.yard.disabled=td;
    const ball=yard({half:f.half.value,yard:f.yard.value});
    d.querySelector('.gd-next').textContent=td&&f.onside?.checked?'Choose only one result':names[side]+' · '+(td?'Return touchdown':!f.yard.validity.valid?'Enter a yard line from 1 to 50':spot(ball)+' · '+(ball>=90?'1st & goal':'1st & 10'));
   }
   for(const b of d.querySelectorAll('[data-at]'))b.onclick=()=>{
    const n=Number(b.dataset.at);f.half.value=n>50?'opp':'own';f.yard.value=Math.min(n,100-n);preview();
   };
   d.addEventListener('input',preview);preview();withPlayers(d);return;
  }
  if(snaps.includes(t)&&t!=='Incomplete'){
   const d=form(t+' · '+summary(s),spotInput+opt,v=>add({yards:read()-s.ball},v));
   const read=bindSpot(d,s,t,preset);withPlayers(d);return;
  }
  withPlayers(form(t,'<p>'+team(s.side)+' · '+summary(s)+'</p>'+opt,d=>add({},d)));
 }
 function setLibrary(list){
  library=list;
  if(list===null){
   calls={};analysis?.close();
   if(sheet?.querySelector('.ga-call')){
    dismiss();notice='Playbook unavailable. Review the last play before entering it again.';
   }
   if(record)render();
  }
 }
 function setCalls(values){calls=library===null?{}:values;updateReport();if(record&&!sheet)render();}
 function setRoster(list){roster=list;updateReport();if(record&&!sheet)render();}
 return {refresh,close,fail,setRoster,setCalls,setLibrary};
}
