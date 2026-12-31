import {bindCall,callForm} from './grid-call.js';
import {ledger,callName,resolveCall} from './grid-analysis.js';
import {analysisView} from './grid-analysis-view.js';
import {footballIcon} from './football-art.js';
import {coachBoard} from './grid-coach.js';
import {tagsForm,readTags} from './grid-intel.js';
import {slots,boxScore} from './grid-players.js';
import {bindPlayers,creditsText,boxView,playerDetail} from './grid-box.js';
import {fromField,spotInput,bindSpot} from './grid-spot.js';
import {footballRoles} from './football.js';
import {replay,spot,series,period,roles,snaps,tries,flips} from './gridiron.js';
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const button=(key,label=key,cls='')=>'<button type="button" data-g="'+esc(key)+'" class="'+cls+'">'+esc(label)+'</button>';
const row=html=>'<div class="gd-row">'+html+'</div>';
const select=(key,label,options,value)=>'<label>'+label+'<select name="'+key+'">'+options.map(([id,name])=>'<option value="'+esc(id)+'" '+(id===value?'selected':'')+'>'+esc(name)+'</option>').join('')+'</select></label>';
const num=(key,label,value,min=0,max=99)=>'<label>'+label+'<input name="'+key+'" type="number" required min="'+min+'" max="'+max+'" value="'+value+'"></label>';
const yards=(v=25)=>row(select('half','Side of field',[['own','Own'],['opp','Opponent']],v>50?'opp':'own')+num('yard','Yard line',Math.min(v,100-v),1,50));
const tabs=['Track','Coach','Drives','Stats','Players','Staff'];
const summary=s=>s.phase==='Play'?series(s)+' · '+spot(s.ball):s.phase;
export function gridView({uid,p,game,save,onClose,roster=[],program='preview',library=null,calls={}}){
 const panel=document.createElement('dialog');panel.className='gd';
 const owner=p.owner===uid,names=[game.team,game.opponent],team=i=>esc(names[i]);
 let analysis;
 function updateReport(){
  if(analysis&&record&&state)analysis.update(ledger(game,record.log,calls,state),roster);
 }
 const coach=coachBoard({uid,program,role:p.staff?.[uid]?.role,names,game,school:p.name,button});
 const eligible=p.members.filter(id=>id===p.owner||footballRoles.slice(0,-1).includes(p.staff?.[id]?.role));
 const person=id=>!eligible.includes(id)?'Reassign staff':id===uid?'You':id===p.owner?'Head coach':p.staff?.[id]?.name||'Staff '+id.slice(-5);
 const sides=(side,label='Possession')=>select('side',label,names.map((n,i)=>[i,n]),side);
 let box,selectedSide=0,focus=null;
 let record,state,offline,busy=false,tab='Track',sheet,notice='',closed=false;
 panel.innerHTML='<div class="gd-bar"><strong>CoachSense <span>GameDay</span></strong><small></small>'+button('close','Close')+'</div><div class="gd-body">Connecting to the game…</div>';
 document.body.append(panel);panel.showModal();
 const root=panel.querySelector('.gd-body'),status=panel.querySelector('small');
 root.onchange=e=>{
  const el=e.target;
  if(!busy&&tab==='Coach'&&el.dataset.gi){coach.change(el.dataset.gi,el.value);render();}
 };
 function dismiss(){sheet?.remove();sheet=null;}
 function close(){closed=true;analysis?.close();dismiss();panel.remove();}
 function fail(msg){analysis?.close();dismiss();record=null;root.textContent=msg;status.textContent='Unavailable';}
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
  if(changed||disconnected){dismiss();notice=busy?'':'Updated · check the latest play.';}
  const previousPlayer=box?.teams[selectedSide][focus];
  record=data;offline=disconnected;
  state=data.log.length?replay(data.log):null;
  box=state?boxScore(data.log,state):null;updateReport();
  if(changed&&focus!==null){
   const key=previousPlayer?.key;
   focus=box?.teams[selectedSide].findIndex(a=>a.key===key)??-1;
   if(focus<0)focus=null;
  }
  render();
 }
 const locked=()=>offline||record.final||game.us!=null;
 const canTrack=()=>!locked()&&(owner||eligible.includes(uid)&&record.crew[state?.turn]===uid);
 function crewForm(){
  return '<p>Keep all three on one device or split the work. Staff take over when possession changes. Only the head coach can undo, correct or finish.</p>'+
   roles.map((role,i)=>select('crew'+i,role,eligible.map(id=>[id,person(id)]),record.crew[i])).join('')+
   '<p>Special teams records kickoffs and conversions. The active offense or defense scorer records punts and field goals.</p>';
 }
 function board(){
  const s=state;
  const caption=s.phase==='Play'?team(0)+' · '+(s.side?'DEFENSE':'OFFENSE'):team(s.side)+' · '+(s.phase==='Kickoff'?'Receiving':s.phase==='Try'?'Conversion':'OT possession');
  const score=i=>'<div class="'+(!record.final&&s.side===i?'gd-ball':'')+'"><strong>'+s.scores[i]+'</strong><b>'+team(i)+'</b></div>';
  const pos=v=>s.side?100-v:v;
  const field=s.phase==='Play'?'<div class="gd-field" '+(canTrack()?'data-spot role="button" tabindex="0" aria-label="Choose end spot"':'')+'><div class="gd-gain" style="left:'+pos(s.line)+'%"></div><div class="gd-scrim" style="left:'+pos(s.ball)+'%"></div>'+[10,20,30,40,50,40,30,20,10].map((v,i)=>'<span style="left:'+(10+i*10)+'%">'+v+'</span>').join('')+'</div>':'';
  return '<div class="gd-board"><small class="gd-game">'+esc([p.name,game.team,game.day].filter(Boolean).join(' · '))+'</small><div class="gd-score">'+score(0)+'<div><small>'+(record.final?'FINAL':period(s.q)+(s.clock?' · Last clock '+esc(s.clock):''))+'</small><h2>'+(record.final?'Game report':esc(summary(s)))+'</h2></div>'+score(1)+'</div>'+
   (record.final?'':'<div class="gd-banner '+(s.phase!=='Play'?'gd-special':s.side?'gd-defense':'')+'">'+(s.side?'← ':'')+caption+(s.side?'':' →')+'</div>'+field+(field&&canTrack()?'<small class="gd-hint">Tap the new yard line or choose a play below</small>':''))+'</div>';
 }
 function line(h,edit=true){
  const i=state.history.indexOf(h),e=record.log[i];
  const extra=[callName(resolveCall(e,h.before.side,calls)),creditsText(e,roster),...Object.values(readTags(e.tags||{}))].filter(Boolean).join(' · ');
  const change=edit&&owner&&!locked()&&slots(e.type,h.before.side).flat().length?button('credit'+i,extra?'Edit players & tags':'Add players & tags'):'';

  return '<div class="gd-line"><small>'+period(h.before.q)+' '+esc(h.before.clock)+' · '+team(h.team)+' · '+esc(h.before.phase==='Start'?'Start':summary(h.before))+'</small><b>'+esc(h.type)+' '+esc(h.detail)+'</b>'+esc(h.note||'')+(extra?'<span>'+esc(extra)+'</span>':'')+change+'</div>';
 }
 function track(){
  const s=state,last=s.history.at(-1),drive=s.drives.at(-1);
  const controls=s.phase==='Play'?row(snaps.map(t=>button(t,t,'gd-main')).join(''))+
   row(flips.map(t=>button(t)).join(''))+row(button('Field goal','Field goal +3')+button('Safety')+button('Penalty')+button('Timeout')):
   s.phase==='Try'?row(tries.map(t=>button(t,t,'gd-main')).join('')):
   row(button(s.phase,s.phase==='Kickoff'?'Record kick return':'Start OT possession','gd-main'));
  const halftime=s.q===3&&last.type==='Period'?button('half','Open halftime report','gd-active'):'';
  return halftime+'<div class="gd-turn"><b>'+roles[s.turn]+' · '+esc(person(record.crew[s.turn]))+'</b>'+
   (drive?'Drive '+drive.index+' · '+drive.plays+' plays · '+drive.yards+' yd':'Opening possession')+'</div>'+
   (offline?'':canTrack()?controls:'<p>Following live. '+esc(person(record.crew[s.turn]))+' enters this play.</p>')+
   (last&&s.history.length>1?line(last):'')+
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
  const totals=[['Plays','plays'],['Net yards','yards'],['Run yards','rush'],['Pass yards','pass'],['Sacks taken','sacks'],['Completions / attempts',a=>a.completions+' / '+a.attempts],['First downs','first'],['Third downs',a=>a.converted+' / '+a.third],['Giveaways','lost']];
  return button('analysis','Play effectiveness','gd-active')+table([...s.quarters.map((v,i)=>[period(i+1),...v]),['Score',...s.scores],...totals.map(([n,k])=>[n,...s.stats.map(a=>typeof k==='function'?k(a):a[k])])])+
   '<p>Tracking totals only. Net yards include sacks. Returns, penalty yards and yardage before lost fumbles are excluded. Score corrections apply to the current period.</p><h3>Scoring summary</h3>'+(scoring||'<p>No scores yet.</p>');
 }
 function drives(){
  return state.drives.slice().reverse().map(d=>'<details><summary>'+d.index+' · '+team(d.side)+' · '+esc(d.result)+'<span>'+period(d.q)+' · '+spot(d.start)+' · '+d.plays+' plays · '+d.yards+' yd</span></summary>'+state.history.filter(h=>h.driveNo===d.index).map(h=>line(h)).join('')+'</details>').join('')+
   '<h3>Every entry · latest first</h3>'+state.history.slice().reverse().map(h=>line(h)).join('');
 }
 function players(){
  const player=box.teams[selectedSide][focus];
  return player?playerDetail(player,roster,state.history,line,button,names[selectedSide]):boxView(box,selectedSide,names,roster,line,state.history,button,owner&&!locked());
 }
 function render(){
  if(closed||!record)return;
  status.textContent=busy?'Saving…':offline?'Offline · entry paused':record.final?'Final':record.version?'Synced · '+record.version:'Connected';
  const intro='<p>'+esc(game.day)+' · '+team(0)+' vs '+team(1)+'</p>';
  const note='<div role="status">'+esc(offline?'Reconnect to enter plays. Showing the last confirmed game.':notice)+'</div>';
  if(!state){
   root.innerHTML=intro+note+(game.us!=null?'<h2>Final · '+game.us+' – '+game.them+'</h2><p>Manual score. No plays tracked.</p>':owner&&!offline?'<h2>Who gets the ball?</h2><p>Start at kickoff or enter the first spot after the return. Keep this device online.</p>'+row(button('Start','Set up game','gd-main')):'<p>Waiting for the head coach to start GameDay.</p>');return;
  }
  if(record.final&&tab==='Track')tab='Stats';
  const nav=tabs.filter(t=>!record.final||t!=='Track').map(t=>button(t,t,t===tab?'gd-active':'').replace('>',()=> '>'+footballIcon(t))).join('');
  const expanded=new Set([...root.querySelectorAll('[data-fold][open]')].map(el=>el.dataset.fold));
  const top=tab==='Coach'?'<div class="gi-score">'+team(0)+' '+state.scores[0]+' · '+(record.final?'Final':period(state.q))+' · '+state.scores[1]+' '+team(1)+'</div>':board();
  root.innerHTML=top+'<div class="gd-row gd-nav">'+nav+'</div>'+note+
   (tab==='Coach'?button('analysis','Play effectiveness','gd-active')+coach.html(record.log,state,roster,record.final,calls):tab==='Track'?track():tab==='Stats'?report():tab==='Drives'?drives():tab==='Players'?players():
    roles.map((t,i)=>'<p>'+t+' · <b>'+esc(person(record.crew[i]))+'</b></p>').join('')+(owner&&!locked()?button('assign','Change assignments','gd-main'):'')+'<p>Anyone on program staff can follow this game. Assignments apply to this matchup only.</p>')+
   (tab==='Stats'||tab==='Drives'||tab==='Players'?button('print','Print or save PDF'):'');
  for(const el of root.querySelectorAll('[data-fold]'))el.open=expanded.has(el.dataset.fold);
  const field=root.querySelector('[data-spot]');
  if(field){
   field.onclick=e=>{
    if(busy)return;
    const r=field.getBoundingClientRect(),end=fromField((e.clientX-r.left)/r.width,state.side);
    const options=['Run','Complete',...(end<=state.ball?['Sack']:[])];
    const d=form('End spot · '+spot(end),row(options.map(t=>button(t,t,'gd-main')).join('')),null);
    for(const b of d.querySelectorAll('[data-g]:not([data-g=cancel])'))b.onclick=()=>action(b.dataset.g,end);
   };
   field.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();action('Run');}};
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
   e.preventDefault();if(!submit||busy||locked())return;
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
 function action(t,preset){
  if(t==='close')return onClose();
  if(!record)return;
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
  if(t==='team0'||t==='team1'){selectedSide=Number(t.at(-1));focus=null;render();return;}
  if(t.startsWith('focus')){focus=Number(t.slice(5));render();panel.scrollTop=0;return;}
  if(tabs.includes(t)){tab=t;focus=null;notice='';render();panel.scrollTop=0;return;}
  if(t==='print'){window.print();return;}
  if(locked())return;
  const s=state,log=record.log,crew=d=>roles.map((_,i)=>d['crew'+i]);
  const yard=d=>d.half==='opp'?100-Number(d.yard):Number(d.yard);
  if(t==='assign'&&owner)return form('Assign this game',crewForm(),d=>commit(log,crew(d)),'Save staff');
  if(t==='Start'&&owner){
   const d=form('Opening possession',sides(0,'Receiving team')+'<label><input type="checkbox" name="kick" checked> Start with kickoff</label><div hidden>'+yards()+'</div><details><summary>Assign staff · optional</summary>'+crewForm()+'</details>',v=>commit([{type:t,side:+v.side,kick:!!v.kick,spot:v.kick?25:yard(v)}],crew(v)),'Start game');
   const kick=d.querySelector('[name=kick]');
   kick.onchange=()=>{
    kick.parentElement.nextElementSibling.hidden=kick.checked;
    d.querySelector('[name=yard]').disabled=kick.checked;
   };
   kick.onchange();return;
  }
  if(!canTrack())return;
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
  if(t==='undo')return form('Undo last entry?',line(s.history.at(-1),false),()=>commit(log.slice(0,-1)),'Undo');
  if((t==='finish'||t==='Period')&&s.phase==='Try'){notice='Record the try first, or choose No try.';render();return;}
  if(t==='finish')return form('Confirm final score',team(0)+' '+s.scores[0]+' – '+s.scores[1]+' '+team(1)+(box.missing.length?'<p>'+box.missing.length+' plays have missing credits across both teams. To fill them in, cancel and open Players.</p>':'')+'<p>This locks the play log and updates your schedule. Review both scores first.</p>',()=>commit(log,record.crew,true),'Lock final');
  const opt=callForm(t,s.side,library,calls,{},log)+'<div class="gd-credit"></div>'+tagsForm(t)+'<details><summary>Note or clock</summary><label>Play note<input maxlength="100" name="note"></label><label>Time left (optional)<input name="clock" placeholder="8:42" maxlength="5"></label></details>';
  let credits=()=>({});
  let attachment=()=>({});
  function withPlayers(d){attachment=bindCall(d,s.side,library,calls);credits=bindPlayers(d,t,s.side,roster,names,log,s);}
  function add(e,d={}){
   if(e.td&&e.onside)throw Error('Choose either a return touchdown or a recovery by the kicking team.');
   const a=attachment();
   return commit([...log,{type:t,...e,...(a.link?{call:a.link}:{}),credit:credits(),tags:readTags(d),clock:d.clock||'',note:(d.note||'').trim()}],record.crew,false,a);
  }
  if(t==='Period')return form('Start '+period(s.q+1),'<label><input name="reset" type="checkbox" '+(s.q===2||s.q>=4?'checked':'')+'> Start a new possession</label>'+sides(1-log[0].side,'Next receiver if changing possession')+'<p>Leave unchecked to carry the down and spot over.</p>',d=>add({reset:!!d.reset,side:+d.side}),'Next period');
  if(t==='Correction')return form('Correct game',sides(s.side)+yards(s.phase==='Play'?s.ball:25)+row(num('down','Down',s.phase==='Play'?s.down:1,1,4)+num('distance','To go',s.phase==='Play'?s.line-s.ball:10,1,99))+row(num('us',team(0),s.scores[0],0,999)+num('them',team(1),s.scores[1],0,999))+'<p>Resumes scrimmage at this spot. Use Undo for play stats.</p>',d=>add({side:+d.side,spot:yard(d),down:+d.down,distance:+d.distance,scores:[+d.us,+d.them]}),'Apply correction');
  if(t==='Penalty')return form('Official spot after penalty',yards(s.ball)+select('rule','Ruling',['Replay down','First down','Loss of down'].map(x=>[x,x]))+opt,d=>add({spot:yard(d),rule:d.rule},d));
  if(t==='Timeout')return form(t,sides(s.side,'Timeout charged to')+opt,d=>add({side:+d.side},d));
  if(flips.includes(t)||['Kickoff','OT possession'].includes(t)){
   const receiving=flips.includes(t)?1-s.side:s.side;
   return withPlayers(form(t,'<p>Next spot from '+team(receiving)+'’s own goal after the return.</p>'+yards(25)+(t!=='OT possession'?'<label><input type="checkbox" name="td"> Return touchdown</label>':'')+(t==='Kickoff'?'<label><input type="checkbox" name="onside"> Kicking team recovered (use their spot)</label>':'')+opt,d=>add({spot:yard(d),td:!!d.td,onside:!!d.onside},d)));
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
