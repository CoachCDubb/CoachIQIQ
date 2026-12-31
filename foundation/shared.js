import {faceReader,sharedFaces} from './faces.js';
import {doc as programDoc} from 'firebase/firestore';
import {gameRoster} from './rotation.js';
import {gameBreak} from './game-break.js';
import {preferences} from '../offline-app/src/boards.js';
import {boardDefaults} from './board-settings.js';
import {openBrief,stint} from './bench-brief.js';
import {finalArt} from './final-art.js';
import {clubMarks} from './identity.js';
import {creditLabel,creditSummary,editable,editPlay,periodName,overtime} from './correction.js';
import {largeControls} from './coach-help.js';
import {stationTips} from './competition-data.js';
import {creditLine} from './court-status.js';
import {brand,applyBrand} from './branding.js';
import {openBook,bookReminder} from './book.js';
import {openStationCheck,watchWake} from './station-check.js';
import {gameCheck,checkPanel,pendingSummary} from './game-check.js';
import {boardReader} from './outbox.js';
import {screenControl} from './screen.js';
import {locationQueueKey,rapidRepeat,canUndoPeriod,logSlice,lineupKey,swapAllowed,needsLocation,undoTarget,quickSwap} from './bench.js';
import {mountRecap} from '../offline-app/dist/recap-view.js';
import {sharedData} from './shared-recap.js';
import {courtside} from './courtside.js';
import {rotation,tags,duration,signed} from './rotation.js';
import {evaluate} from './objectives.js';
import {cards,huddle} from './objective-view.js';
import {counters,categories,contributor,describe,summarize} from './shared-data.js';
import {connectBoard} from './shared-store.js';
import {court} from '../offline-app/dist/court.js';
import {allowed} from './pilot-data.js';
import {lineup,readDirectory} from './roster-data.js';

import {reboundRequest,reboundPanel} from './rebound-prompt.js';
function add(parent,tag,text,cls){
 const node=document.createElement(tag);
 if(text!=null)node.textContent=text;
 if(cls)node.className=cls;
 parent.append(node);
 return node;
}
function tap(parent,text,fn,cls){
 const b=add(parent,'button',text,cls);
 b.onclick=fn;return b;
}
function jersey(parent,title){
 const input=add(parent,'input');
 input.placeholder=title;input.maxLength=3;input.inputMode='numeric';
 input.setAttribute('aria-label',title);
 return input;
}
function players(team,tracked){
 const rows=new Map(team.players);
 for(const j of tracked.keys())if(!rows.has(j))rows.set(j,counters());
 return [...rows].sort(([a],[b])=>Number(a)-Number(b));
}
function box(parent,state,names,roster,live){
 const tracked=rotation(state.log);
 const headings=['Player','MIN','±','PTS','FG','3PT','FT','OR','DR','PF','AST','TO','STL','BLK','DEF','CHG','LB','Paint'];
 for(const [side,t] of state.teams.entries()){
  add(parent,'h3',names[side]);
  const scroll=add(parent,'div',null,'box-scroll');
  const table=add(scroll,'table'),head=add(table,'tr');
  for(const h of headings)add(head,'th',h);
  function line(label,c,j){
   const row=add(table,'tr');
   add(row,'td',label);
   const minutes=add(row,'td','—'),net=add(row,'td','—');
   if(j)live(r=>{
    const p=r.teams[side].players.get(j);
    if(p){minutes.textContent=duration(p.ms);net.textContent=signed(p.net);}
   });
   for(const v of [c.pts,c.fg+'/'+c.fga,c.three+'/'+c.threes,c.ft+'/'+c.fta,c.oreb,c.dreb,c.foul,c.ast,c.to,c.stl,c.blk,c.deflection,c.charge,c.loose,c.paint])
    add(row,'td',v);
  }
  line('Team',t.total);
  for(const [j,c] of players(t,tracked.teams[side].players))line('#'+j+(side?'':' '+(roster.find(p=>p.jersey===j)?.name||'')),c,j);
  add(parent,'p','Team fouls '+(t.total.teamFoul+t.total.foul)+' · Rebounds '+(t.total.oreb+t.total.dreb)+' · By period '+Array.from({length:Math.max(state.period,...Object.keys(t.periods).map(Number))},(_,i)=>t.periods[i+1]||0).join(' / '));
 }
 add(parent,'small','DEF · Deflections    CHG · Charges taken    LB · Loose balls');
}
function chart(state,side){
 const shots=[];
 for(const e of state.log){
  const spot=state.spots.get(e.id);
  if(e.side===side&&e.kind==='fg'&&!e.void&&spot)shots.push({type:e.made?'made':'miss',spot:{x:Number(spot.x)*5,y:Number(spot.y)*4.2}});
 }
 return court(shots);
}
export function openShared(db,program,game,p,uid,assign,initialSide=0){
 const panel=add(document.body,'dialog',null,'shared-board');
 panel.setAttribute('aria-label','Shared stats');
 const names=[game.team,game.opponent],crew=game.crew;
 const boardStore=preferences([uid,program],game.id,boardDefaults(db,uid,program,p.owner===uid));
 if(!p.owner&&crew.colors)applyBrand(panel,crew.colors);
 const can=key=>!crew.ipad&&game.us==null&&crew[['clock','timeout'].includes(key)?'period':key]===uid&&contributor(p,uid);
 const lead=()=>can('period')&&allowed(p,uid,'results');
 const keys=Object.keys(categories).filter(can);
 const goals=crew.goals||[],mine=goals.filter((g,i)=>can('goal'+i));
 const operator=keys.length||lead()||mine.length;
 const describePlay=e=>e.kind.startsWith('goal')?(goals[Number(e.kind.slice(4))]?.label||'Objective')+' · '+e.answer:describe(e);
 const top=add(panel,'div',null,'device-head');
 const score=add(top,'div',null,'shared-score');
 const heading=add(score,'small');
 const line=add(score,'div',null,'score-line');
 function badge(i){
  const node=add(line,'b',names[i]);node.title=names[i];
  const img=new Image();img.alt='';img.hidden=true;node.prepend(img);
  return img;
 }
 const first=badge(0);
 const points=add(line,'strong');
 points.setAttribute('aria-live','polite');points.setAttribute('aria-atomic','true');
 const second=badge(1);
 const fouls=add(score,'small');
 function scoreboard(final,data){
  const text=(node,value)=>{if(node.textContent!==value)node.textContent=value;};
  text(heading,(final?'FINAL':'SHARED STATS  /  '+periodName(state))+'   ·   Plan '+crew.version+'   ·   Rev '+data.revision);
  const marks=p.owner?clubMarks(game.team,game.opponent):[];
  for(const [i,img] of [first,second].entries()){
   if(!marks[i]){img.hidden=true;img.removeAttribute('src');}
   else if(img.getAttribute('src')!==marks[i]){img.src=marks[i];img.hidden=false;}
  }
  text(points,state.teams.map(t=>t.total.pts).join(' – '));
  text(fouls,'Period fouls  '+state.teams.map(t=>t.fouls[state.period]||0).join(' – '));
 }

 let wakeStatus='';
 const sync=tap(top,'Connecting…',()=>openStationCheck(panel,add,tap,program,game,()=>({source,state}),store.verify,duties,()=>{wakeStatus='';paintSync();}),'device-feed');
 sync.title='Compare iPads and check server';
 sync.setAttribute('aria-haspopup','dialog');
 const pendingLink=tap(panel,'Review pending plays',()=>{
  if(!source?.pending.length)return;
  const dlg=add(panel,'dialog',null,'pending-sheet');
  dlg.setAttribute('aria-label','Pending plays');
  const items=source.pending;
  const text=pendingSummary(game,items);
  tap(dlg,'Back to game',()=>dlg.close());
  add(dlg,'h3','Pending snapshot · '+items.length);
  tap(dlg,'Save pending list',()=>{
   const a=document.createElement('a');
   a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
   a.download='GameDay-pending-'+game.day+'.txt';a.click();
   setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  },'primary');
  add(dlg,'pre',text);
  dlg.onclose=()=>dlg.remove();dlg.showModal();
 },'pending-link');
 pendingLink.hidden=true;
 const connection=add(panel,'div',null,'connection-note');
 connection.setAttribute('role','status');
 connection.hidden=true;
 let recovering=false,backOnline=false;
 const receipt=add(panel,'div',null,'play-receipt');
 const warning=add(receipt,'div',null,'stat-warning');
 warning.setAttribute('role','status');
 const content=add(panel,'div',null,'shared-content');
 const nav=add(content,'div',null,'device-tools board-nav');
 nav.setAttribute('role','group');nav.setAttribute('aria-label','Game views');
 const entry=add(content,'div',null,'shared-entry');
 const feed=add(content,'div',null,'shared-feed');
 const info=add(content,'div');
 const reports=allowed(p,uid,'results');
 const completed=reports?'Report':'Box score';
 const tabs=[...(reports?['Report']:[]),'Entry','Rotation',...(keys.some(k=>tags[k])?['Tactics']:[]),'Coach',...(goals.length?['Game plan']:[]),'Box score','Shot charts','Play log'];
 const tacticsOnly=keys.length&&keys.every(k=>tags[k])&&!lead()&&!mine.length;
 const initialTab=tacticsOnly?'Tactics':operator?'Entry':'Box score';
 let side=initialSide,tab=game.us!=null?completed:initialTab,state,source,roster=crew.roster||[],locked=false;
 const draftBook=new Map();
 let last=null,half=0,lastPlay='',lastLineup='',defer=false;
 let creditSide=null,splitOpen=false,splitPeriod=true;
 let periodOnly=false,filter='All',logLimit=30,playerFilter='',focusMode=false;
 const hint='Tap the team, then the jersey number, then the stat. Skip the number to count it for the team only.';
 const undoLast=tap(receipt,'Undo last',()=>{
  const e=undoTarget(state,lastPlay,source.pending,uid,can);
  if(e)undo(e);
 });
 undoLast.hidden=true;
 receipt.hidden=true;
 function note(text){
  receipt.classList.remove('just-recorded');
  warning.textContent=text;
  receipt.hidden=!text&&undoLast.hidden;
  if(game.us!=null)receipt.hidden=true;
 }
 function undo(e){
  if(locked||game.us!=null||e.void||source.pending.some(q=>q.entry.id===e.id))return;
  if(!confirm('Undo '+describePlay(e)+' · '+names[e.side]+' for every station?'))return;
  if(e.kind==='period')return changePeriod(e,true);
  try{
   store.submit(e,true);
   if(lastPlay===e.id)lastPlay='';
   last=null;note('Undid '+describePlay(e)+' · '+names[e.side]);
  }catch{note('Undo did not save. Check the play log before trying again.');}
 }
 async function changePeriod(entry,undo=false){
  if(locked||!source?.data||source.pending.length||source.failed||source.cached||!navigator.onLine)
   return note('Reconnect and wait for Synced on every iPad before changing periods.');
  locked=true;
  note('Checking the period with the server…');
  try{
   await store.period(entry,undo,source.data.revision);
   lastPlay='';last=null;
   note(undo?'Period change undone.':'Period '+entry.period+' · Ready to start');
  }catch{note('Check the score, clock and sync status. Verify the current period before trying again.');}
  finally{locked=false;}
 }
 const readBoard=boardReader(summarize);
 const store=connectBoard(db,program,game,uid,s=>{source=s;render();});
 function paintSync(){
  if(!source?.data)return;
  const {failed,cached,pending}=source;
  sync.textContent=(failed?'Check sync':cached||!navigator.onLine?'Offline':pending.length||source.busy?'Syncing':wakeStatus||'Synced')+(pending.length?' · '+pending.length+' pending':'');
  sync.dataset.synced=String(sync.textContent==='Synced');
  sync.dataset.health=failed||wakeStatus==='Check sync'?'review':cached||!navigator.onLine?'offline':pending.length||source.busy?'pending':'ready';
  panel.querySelector('.bench-brief[open]')?.refresh();
 }
 watchWake(panel,()=>source,store.verify,crew.version,status=>{wakeStatus=status;paintSync();});
 panel.refreshMatch=(next,games)=>{
  const updated=games.find(g=>g.id===game.id);
  if(!next||!updated||!updated.crew||
   JSON.stringify([next.staff,next.members])!==JSON.stringify([p.staff,p.members])){
   panel.close();return;
  }
  if(updated.crew.version!==crew.version){
   panel.close();
   return openShared(db,program,updated,next,uid,assign,side);
  }
  if(updated.us!==game.us||updated.them!==game.them||updated.revision!==game.revision){game=updated;tab=completed;content.scrollTop=0;nav.querySelector('[data-assign]')?.remove();render();}
 };
 const atRisk=()=>locked||source?.pending.length||source?.busy||source?.failed;
 const mayClose=()=>!atRisk()||confirm('Some changes may still need to send. Keep this screen open until it says Synced. Close anyway?');
 tap(top,'Close',()=>{if(mayClose())panel.close();});
 panel.oncancel=e=>{if(!mayClose())e.preventDefault();};
 function warnExit(e){
  if(atRisk()){e.preventDefault();e.returnValue=true;}
 }
 window.addEventListener('beforeunload',warnExit);
 panel.onclose=()=>{window.removeEventListener('beforeunload',warnExit);store.close();panel.remove();};
 panel.showModal();
 const gameSettings=add(content,'div',null,'live-preferences');
 nav.after(gameSettings);gameSettings.hidden=true;
 const config=tap(nav,'Game settings',()=>{
  gameSettings.hidden=!gameSettings.hidden;
  config.setAttribute('aria-expanded',String(!gameSettings.hidden));
  content.scrollTop=0;
  if(!gameSettings.hidden&&state&&reviewScore){reviewScore(gameCheck(state,crew),names,source);refreshBook();}
 });
 let stopScreen=game.us==null?screenControl(panel,gameSettings):null;
 config.hidden=!(stopScreen||lead()||can('playClock')||!crew.ipad&&assign&&p.owner===uid&&game.us==null);
 config.setAttribute('aria-expanded','false');
 if(!crew.ipad&&assign&&p.owner===uid&&game.us==null)tap(gameSettings,'Assign stats',()=>{
  if(atRisk()||!source?.data||source.cached||!navigator.onLine){note('Reconnect and sync before reassigning stats.');return;}
  panel.close();assign();
 }).dataset.assign='yes';

 const buttons=tabs.filter(t=>t!=='Entry'||operator&&!tacticsOnly).map(t=>tap(nav,t,()=>{gameSettings.hidden=true;config.setAttribute('aria-expanded','false');tab=t;render();content.scrollTop=0;if(t===initialTab)nav.scrollLeft=0;}));
 // Entry always leads, with coach information and scores beside it.
 const priority=[initialTab,'Coach','Box score','Play log','Rotation','Shot charts','Game plan','Tactics'];
 for(const label of new Set(priority)){
  const view=buttons.find(b=>b.textContent===label);
  if(view)nav.append(view);
 }
 const returnButton=buttons.find(b=>b.textContent===initialTab);
 if(returnButton&&operator)returnButton.dataset.entry='true';
 nav.append(config);
 const views=tap(nav,'Views',()=>{
  const sheet=add(panel,'dialog',null,'view-picker');
  sheet.setAttribute('aria-label','Game views');
  tap(sheet,'Cancel',()=>sheet.close());
  const grid=add(sheet,'div');
  for(const item of nav.querySelectorAll('button')){
   if(item.hidden||item===views)continue;
   const b=tap(grid,item.textContent,()=>{sheet.close();item.click();item.focus({preventScroll:true});});
   b.setAttribute('aria-pressed',String(item.textContent===tab));
  }
  sheet.onclose=()=>sheet.remove();sheet.showModal();
 },'all-views');
 views.setAttribute('aria-haspopup','dialog');
 if(reports&&game.us==null){
  const brief=tap(receipt,'Huddle',()=>{
   if(!state||game.us!=null)return;
   openBrief({boardStore,panel,add,tap,names,crew,read:()=>({state,source,roster,wakeStatus}),go:label=>{
    if(label==='Play log'){creditSide=null;filter='All';periodOnly=false;playerFilter='';logLimit=30;}
    buttons.find(b=>b.textContent===label)?.click();
   }});
  },'open-brief');
  brief.setAttribute('aria-haspopup','dialog');
 }
 const manual=[new Set(),new Set()];
 const headshots=reports?faceReader(programDoc(db,'programs',program),'portraits'):null;
 let linked=[];
 const showFace=(card,j)=>{if(headshots)sharedFaces(panel,headshots,linked,j,card);};
 const drawCourt=courtside({showFace,manual,boardStore,add,tap,jersey,can,lead,gameSettings,playClock:!!crew.playClock,crew,names,submit,render,note,panel,nav});
 // Keep navigation accessible even far down the play log.
 panel.insertBefore(nav,receipt);
 const tools=add(entry,'div',null,'entry-tools');
 const summary=add(tools,'details',null,'my-stats');
 const duties=[...(lead()?['Clock, period and final']:[]),...keys.map(k=>categories[k]),...mine.map(g=>g.label)];
 add(summary,'summary','My assignments · '+duties.length);
 add(summary,'div',duties.join(' · '));
 const guide=add(summary,'ul',null,'station-tips');
 for(const tip of stationTips(crew,uid))add(guide,'li',tip);
 add(guide,'li','A mistake? Use Undo last for your latest entry. For an older play, check Play log with the lead scorer.');
 add(guide,'li','If an iPad goes offline, leave its board open. Tap the sync badge to check uploads before repeating a play.');
 const size=tap(summary,'',()=>largeControls(!document.body.classList.contains('coach-large')));
 size.dataset.coachSize='';
 const large=document.body.classList.contains('coach-large');
 size.textContent='Larger controls · '+(large?'On':'Off');
 size.setAttribute('aria-pressed',String(large));
 const shortcuts=add(tools,'div',null,'entry-shortcuts');
 const focusButton=tap(shortcuts,'Focus',()=>{
  const active=panel.classList.toggle('court-focus');focusMode=active;
  focusButton.textContent=active?'Exit focus':'Focus';
  focusButton.setAttribute('aria-pressed',String(active));
  content.scrollTop=0;
 });
 focusButton.setAttribute('aria-pressed','false');
 const swap=can('sub')?tap(shortcuts,'Quick sub',openSwap):null;
 const backlog=can('fg')&&can('spot')?tap(shortcuts,'Locations',()=>{
  const next=needsLocation(state).at(-1);
  if(next)pickShot(next);
 }):null;
 if(backlog){
  const mode=tap(shortcuts,'Map later',()=>{
   defer=!defer;mode.setAttribute('aria-pressed',String(defer));
   render();note(defer?'Shots saved now · Map from Locations during a break.':'The court will open after every field goal.');
  });
  mode.setAttribute('aria-pressed','false');
 }
 const assigned=add(entry,'div');
 const promptHost=add(entry,'div');
 let dismissedMiss='',promptKey='';
 function showRebound(){
  const request=reboundRequest(state,can,dismissedMiss);
  const key=request?JSON.stringify([request.shot,[...state.teams[0].five],request.choices]):'';
  if(promptKey===key)return;
  promptKey=key;promptHost.replaceChildren();promptHost.hidden=!request;
  if(!request)return;
  const shot=request.shot;
  reboundPanel({root:promptHost,request,names,five:state.teams[0].five,button:tap,add,
   skip(){dismissedMiss=shot.id;showRebound();},
   record({kind,side:team},jersey){
    const latest=reboundRequest(state,can,dismissedMiss);
    if(latest?.shot.id!==shot.id||!latest.choices.some(c=>c.kind===kind&&c.side===team))return;
    const previous=side;side=team;
    if(!submit(kind,{player:jersey})){side=previous;return;}
    render();
   }});
 }
 promptHost.hidden=true;
 const controls=add(entry,'div',null,'credit-controls');
 const teamBar=add(controls,'div',null,'device-tools');
 const teams=names.map((n,i)=>tap(teamBar,n,()=>{side=i;player.value='';if(out)out.value='';render();}));
 const fields=add(controls,'div',null,'stat-fields');
 const player=jersey(fields,'Jersey #');
 const out=can('sub')?jersey(fields,'Sub out #'):null;
 const benchVisible=[false,false];
 const strip=add(entry,'div',null,'credit-line');
 const credit=add(strip,'strong');
 const figures=Array.from({length:5},()=>add(strip,'span'));
 strip.hidden=!keys.some(k=>!tags[k]&&!['sub','spot','playClock'].includes(k));
 const picks=add(entry,'div',null,'stat-picks');
 function highlight(){
  if(state&&!strip.hidden){
   const number=player.value.trim();
   const team=state.teams[side];
   const off=number&&team.five.size===5&&!team.five.has(number);
   credit.textContent=names[side]+(number?' · '+label(number)+(off?' · Off floor':''):' · Team');
   strip.dataset.credit=off?'check':number?'player':'team';
   credit.title=credit.textContent;
   creditLine(team,number).forEach(([label,n],i)=>{
    figures[i].textContent=label+' '+n;
    figures[i].classList.toggle('foul-alert',label==='PF'&&n>=4);
   });
   for(const b of picks.querySelectorAll('[data-jersey]')){
    const stats=team.players.get(b.dataset.jersey);
    const fouls=stats?.foul||0;
    const line=(stats?.pts||0)+' PTS · '+fouls+' PF';
    if(b.dataset.line!==line)b.dataset.line=line;
    if(fouls>=4)b.dataset.fouls=fouls;
    else delete b.dataset.fouls;
   }
  }
  for(const button of picks.querySelectorAll('button')){
   const number=button.closest('.sub-out')?out.value:player.value;
   const selected=button.textContent.split(' ')[0]==='#'+number;
   button.classList.toggle('selected',selected);
   button.setAttribute('aria-pressed',String(selected));
  }
 }
 player.oninput=highlight;
 if(out)out.oninput=highlight;
 const actions=add(entry,'div',null,'stat-actions');
 const scoring=can('fg')||can('ft')?add(actions,'div',null,'scoring-pad'):null;
 let locationKey='',expandedShots=false;
 const locations=add(entry,'div',null,'shot-queue');
 const latest=can('spot')&&!can('fg')&&!strip.hidden?tap(shortcuts,'Map latest',()=>{
  const shot=needsLocation(state)[0];
  if(shot)pickShot(shot);
 }):null;
 locations.hidden=!can('spot');
 const finishArea=add(gameSettings,'div',null,'finish-area');
 gameSettings.prepend(finishArea);
 finishArea.hidden=!lead();
 const reviewScore=lead()?checkPanel(finishArea,add):null;
 const periodBar=add(finishArea,'div',null,'device-tools');
 function compare(review=false){
  openBook(panel,()=>({state,game,source}),draftBook,refreshBook,review===true);
 }
 const bookButton=lead()?tap(periodBar,'Check scorebook',compare):null;
 function refreshBook(){
  if(!bookButton||!state)return;
  const reminder=bookReminder(state,draftBook);
  bookButton.classList.toggle('review-book',!!reminder);
  bookButton.textContent=reminder?'Review scorebook':draftBook.size&&[...draftBook.values()].some(pair=>pair.some(Boolean))?'Scorebook matches':'Check scorebook';
 }
 if(reports||(!crew.roster&&allowed(p,uid,'practice'))){
  readDirectory(db,program,p.teams).then(data=>{
   if(!panel.open)return;
   const ours=lineup(data.players,game.team);
   if(!crew.roster)roster=ours;
   linked=crew.roster?ours.filter(row=>crew.roster.some(p=>p.jersey===row.jersey&&p.name===gameRoster([row])[0].name)):ours;
   render();
  }).catch(()=>{});
 }
 if(!keys.some(k=>!tags[k]&&!["spot","playClock"].includes(k)))for(const el of [teamBar,fields,picks,actions])el.hidden=true;
 function label(n){
  const name=side?'':roster.find(r=>r.jersey===n)?.name;
  return '#'+n+(name?' '+name:'');
 }
 function openSwap(){
  const team=state.teams[side];
  if(team.five.size!==5)return note('Set the starting five in Rotation first.');
  const numbers=new Set([...(side?[]:roster.map(p=>p.jersey)),...team.players.keys(),...manual[side]]);
  const dialog=quickSwap({showFace:side?null:showFace,panel,add,tap,jersey,name:names[side],five:team.five,numbers,label,apply(off,on){
   const current=state.teams[side].five;
   if(!can('sub')||!swapAllowed(current,off,on)||[...team.five].some(j=>!current.has(j))){
    dialog.close();note('Lineup changed. Check the new five and retry.');return false;
   }
   return submit('sub',{player:on,out:off});
  }});
 }
 function submit(kind,extra={}){
  if(locked){note('Waiting for server confirmation. This tap was not recorded.');return false;}
  if(!state||!can(kind))return false;
  const number=extra.answer||extra.five||tags[kind]||['timeout','clock','playClock','teamFoul','period','spot'].includes(kind)?'':extra.player??player.value.trim();
  if(!/^\d{0,3}$/.test(number))return note('Use a jersey number or leave it blank for a team stat.');
  if(number&&editable({kind})&&state.teams[side].five.size===5&&!state.teams[side].five.has(number)){
   if(!confirm(names[side]+' · #'+number+' is outside the recorded five. Credit this stat to #'+number+' anyway? Cancel to check the lineup.'))return false;
  }
  if(kind==='sub'&&!extra.five){
   const five=state.teams[side].five,off=extra.out??out.value.trim();
   if(!number||five.has(number)||off&&!five.has(off)||!off&&five.size>=5)
    return note('Enter a new jersey and select an on-court player to come off. Leave Sub out blank to add a starter.');
   extra.out=off;
  }
  const now=Date.now(),signature=JSON.stringify([kind,side,extra,kind==='sub'?number:'']);
  if(rapidRepeat(last,signature,number,now))return note('Double tap ignored. Tap again to add a second play.');
  const e={id:crypto.randomUUID(),by:uid,time:now,period:state.period,kind,side,player:number,void:false,...extra};
  const stat=Object.hasOwn(categories,kind)&&!['playClock','spot'].includes(kind);
  const previous=lastPlay;
  if(stat||extra.answer)lastPlay=e.id;
  else if(kind!=='spot')lastPlay='';
  try{store.submit(e);}catch{lastPlay=previous;note('Local storage unavailable. Entry was not saved.');return false;}
  last={signature,time:now};
  // The store already rendered the optimistic play. Only refresh jersey highlighting.
  if(stat){
   player.value='';if(out)out.value='';highlight();
   if(kind==='sub'){
    benchVisible[side]=false;
    const bench=picks.querySelector('.bench-list');
    if(bench)bench.open=false;
   }
  }
  if(kind==='spot'){
   const shot=state.log.find(row=>row.id===e.shot);
   note('Location marked · '+names[e.side]+(shot?' · '+describePlay(shot):''));
  }
  else note(describePlay(e)+(e.answer||['timeout','clock','playClock'].includes(kind)?'':' · '+names[e.side]));
  if(stat||extra.answer){
   receipt.classList.add('just-recorded');
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
    receipt.animate?.([{opacity:.65},{opacity:1}],{duration:190});
  }
  if(kind==='fg'&&can('spot')&&!defer)pickShot(e);
  return true;
 }
 for(const k of keys){
  if(k==='fg'||k==='ft'){
   for(const value of k==='fg'?[2,3]:[1]){
    for(const made of [true,false]){
     const label=value===1?'FT':value+' PT';
     const shot=tap(scoring,(made?'Make ':'Miss ')+label,()=>submit(k,{value,made}),made?'stat-make':'stat-miss');
     shot.style.gridRow=made?'1':'2';
    }
   }
  }else if(!['spot','playClock'].includes(k)&&!tags[k])tap(actions,categories[k],()=>{
   if(k==='sub'&&!player.value&&state.teams[side].five.size===5)return openSwap();
   submit(k);
  });
 }
 let extraTime;
 if(lead()){
  function advance(seconds){
   if(seconds&&!overtime(state,seconds))return note('Check the current score and period first.');
   if(!state||!source?.data||source.pending.length||source.failed||source.cached||!navigator.onLine||locked)
    return note('Reconnect and wait for Synced on every iPad before changing periods.');
   if(rotation(state.log).running)return note('Pause the game clock before changing periods.');
   if(state.period>=30)return note('Period limit reached.');
   const score=state.teams.map(t=>t.total.pts).join(' – ');
   const target=seconds?seconds/60+' minute overtime':'period '+(state.period+1);
   if(confirm('End period '+state.period+' at '+score+'? Check that every iPad shows Synced before starting '+target+'.'))
    changePeriod({id:crypto.randomUUID(),by:uid,time:Date.now(),period:state.period+1,kind:'period',side,player:'',void:false,
     ...(seconds?{action:'overtime',seconds}:{})});
  }
  tap(periodBar,'Next period',()=>advance());
  extraTime=add(finishArea,'div',null,'extra-time');
  periodBar.before(extraTime);extraTime.hidden=true;
  add(extraTime,'strong','Tied · If regulation has ended, choose overtime');
  const options=add(extraTime,'div',null,'device-tools');
  for(const n of [4,5])tap(options,n+' min OT',()=>advance(n*60));
  tap(periodBar,'Post final',async()=>{
   if(source.pending.length||source.busy||source.failed||source.cached||!navigator.onLine||locked||wakeStatus)return note('Tap the sync badge and confirm the server before posting.');
   const audit=gameCheck(state,crew);
   if(audit.sides[0].score===audit.sides[1].score)audit.notes.unshift('Tied score. Cancel if overtime is required.');
   if(audit.issues.length)return note('Check the play log · '+audit.issues.join(' · '));
   if(audit.running)return note('Pause the game clock before posting the final.');
   const reminder=bookReminder(state,draftBook);
   if(reminder)return compare(true);
   const revision=source.data.revision;
   if(!confirm((audit.notes.length?audit.notes.join('\n')+'\n\n':'')+'Post this final score?\n'+names.map((name,i)=>name+'  '+audit.sides[i].score).join('\n')+'\n\nCheck every iPad shows Synced. After posting, you cannot add plays.\nPlan '+crew.version+' · Revision '+revision))return;
   locked=true;entry.inert=true;
   try{await store.finish(revision);note('Final posted.');}
   catch(error){note(error.message==='Other tab'?'Check other tabs for pending plays. Reopen this game online before posting.':'Could not post. Check for new plays, access or connection changes. Review the score and retry.');}
   finally{locked=false;entry.inert=false;}
  });
 }
 function pickShot(e){
  const picker=add(panel,'dialog',null,'spot-picker');
  picker.setAttribute('aria-label','Shot location');
  add(picker,'h3',names[e.side]+' · '+describePlay(e));
  add(picker,'p','Tap or drag and release at the shot location. The attempt is already recorded.');
  const surface=add(picker,'div');surface.innerHTML=chart(state,e.side);
  const svg=surface.querySelector('svg');
  let pointer=null;
  // The dialog closes on release. Suppress the compatibility click that
  // would otherwise land on the stat button underneath it.
  svg.addEventListener('touchstart',ev=>ev.preventDefault(),{passive:false});
  svg.ondragstart=ev=>ev.preventDefault();
  svg.onpointerdown=ev=>{
   if(!ev.isPrimary||ev.button!==0||pointer!==null)return;
   svg.setPointerCapture(ev.pointerId);
   pointer=ev.pointerId;
  };
  svg.onpointercancel=svg.onlostpointercapture=svg.onpointerup=ev=>{
   if(ev.pointerId!==pointer)return;
   pointer=null;
   if(ev.type==='pointerup')mark(ev);
  };
  svg.onclick=ev=>{if(ev.detail===0)mark(ev);};
  function mark(ev){
   if(!picker.open)return;
   const rect=svg.getBoundingClientRect();
   if(ev.clientX<rect.left||ev.clientX>rect.right||ev.clientY<rect.top||ev.clientY>rect.bottom)return;
   const coord=(v,min,size)=>Math.max(0,Math.min(100,Math.round(100*(v-min)/size)));
   if(!state.spots.has(e.id)&&state.log.some(row=>row.id===e.id&&!row.void&&row.side===e.side&&row.edits?.length===e.edits?.length)){
    submit('spot',{shot:e.id,side:e.side,period:e.period,x:coord(ev.clientX,rect.left,rect.width),y:coord(ev.clientY,rect.top,rect.height)});
   }else note('Shot changed on another station. Review the play log.');
   picker.close();
  }
  tap(picker,'Mark later',()=>picker.close());
  picker.onclose=()=>picker.remove();picker.showModal();
 }
 function showLog(parent,list){
  for(const e of list){
   const row=add(parent,'div',null,'stat-line');
   const author=crew.managers?.[e.by]||(e.by===p.owner?'Head coach':p.staff?.[e.by]?.name||'Staff');
   if(e.void)row.classList.add('play-void');
   else if(e.made&&['fg','ft'].includes(e.kind)){
    row.dataset.side=String(e.side);
   }
   const text=add(row,'div');
   const title=add(text,'strong',(e.void?'Voided · ':'')+describePlay(e));
   if(row.dataset.side)title.dataset.points='+'+e.value;
   add(text,'div','P'+e.period+' · '+(['period','timeout','clock','playClock'].includes(e.kind)||e.answer?'':names[e.side]+' · ')+author);
   if(e.edits?.length){
    const trail=add(text,'details',null,'edit-history');
    add(trail,'summary','Corrected · '+e.edits.length);
    for(const old of e.edits)add(trail,'p','Previous · '+names[old.side]+' · '+describe({...e,...old}));
   }
   if(tab==='Play log'&&lead()&&editable(e))tap(row,'Correct',()=>{
    if(locked||source.failed||source.cached||source.pending.length||!navigator.onLine)
     return note('Reconnect and finish syncing before correcting a play.');
    const revision=source.data.revision;
    editPlay({panel,add,tap,event:e,state,names,describe,uid,save:async patch=>{
     if(locked||game.us!=null||source.data.revision!==revision)throw Error('Game changed');
     locked=true;
     try{await store.correct(e.id,patch,revision);last=null;note('Corrected · P'+e.period+' · '+describe(patch));}
     finally{locked=false;}
    }});
   });
   if(!e.void&&canUndoPeriod(state,e)&&(can(e.kind)||lead())&&!source.pending.some(q=>q.entry.id===e.id))
    tap(row,'Undo',()=>undo(e));
  }
 }
 function render(){
  pendingLink.hidden=!source?.pending.length||(!source.failed&&!source.cached&&navigator.onLine&&game.us==null&&source.pending.every(q=>q.version===crew.version));
  if(!source?.data){
   panel.querySelector('.station-check')?.refresh();
   panel.querySelector('.bench-brief[open]')?.close();
   panel.querySelector('.book-sheet')?.refresh();
   undoLast.hidden=true;receipt.hidden=true;
   sync.textContent=source?.failed?'Board unavailable':source?.cached?'Waiting for connection':'Connecting…';entry.hidden=true;return;
  }
  const {pending,data,cached,failed}=source;
  state=readBoard(source,game);
  panel.querySelector('.station-check')?.refresh();
  panel.querySelector('.book-sheet')?.refresh();
  const final=game.us!=null;
  if(extraTime)extraTime.hidden=final||!overtime(state,240);
  if(!navigator.onLine||cached){recovering=true;backOnline=false;}
  const recovered=recovering&&navigator.onLine&&!cached&&!failed&&!pending.length&&!source.busy;
  if(recovered){recovering=false;backOnline=true;}
  if(pending.length||failed||cached)backOnline=false;
  connection.hidden=final||!recovering&&!failed&&!backOnline;
  connection.dataset.ready=String(backOnline);
  const message=failed?'Check sync · Review the play log and pending entries before leaving.':
   backOnline&&wakeStatus?'Back online · Tap the sync badge to compare iPads.':
   backOnline?'Back online · No pending plays here. Tap Synced to compare iPads.':
   navigator.onLine?'Reconnecting · Keep this tab open until uploads finish.':
   'Offline · Keep this tab open. Don’t repeat plays on another iPad. Wait to change periods or assignments.';
  if(connection.firstChild?.textContent!==message)connection.textContent=message;
  if(backOnline&&!connection.querySelector('button')){
   const done=tap(connection,'Dismiss',()=>{backOnline=false;connection.hidden=true;});
   done.setAttribute('aria-label','Dismiss sync message');
  }

  if(!gameSettings.hidden&&reviewScore){reviewScore(gameCheck(state,crew),names,source);refreshBook();}
  const target=undoTarget(state,lastPlay,pending,uid,can);
  undoLast.hidden=!target||final||failed;
  if(target)undoLast.title=describePlay(target)+' · '+names[target.side];
  if(!target&&lastPlay&&state.log.some(e=>e.id===lastPlay&&e.void)){
   lastPlay='';warning.textContent='Play voided · Check the play log.';
  }
  receipt.hidden=final||(!warning.textContent&&undoLast.hidden);
  if(tab==='Entry'&&operator&&!final){
   receipt.hidden=false;
   if(!warning.textContent)warning.textContent=teamBar.hidden?'Ready for your assignments':hint;
  }else if(reports&&!final&&(tab==='Box score'||(tacticsOnly&&tab==='Tactics'))){
   if(warning.textContent===hint)warning.textContent='';
   receipt.hidden=false;
  }else if(warning.textContent===hint)receipt.hidden=true;
  if(final)for(const modal of panel.querySelectorAll('dialog[open]:not(.pending-sheet):not(.station-check):not(.book-sheet)'))modal.close();
  if(final){stopScreen?.();stopScreen=null;config.hidden=true;gameSettings.hidden=true;}
  paintSync();
  scoreboard(final,data);
  buttons.forEach(b=>{b.setAttribute('aria-pressed',String(b.textContent===tab));b.className=b.textContent===tab?'primary':'';b.hidden=b.textContent==='Report'?!final:['Entry','Tactics'].includes(b.textContent)&&final;});
  entry.hidden=tab!=='Entry'||final;
  const focus=document.activeElement;
  info.replaceChildren();feed.replaceChildren();
  if(source.unreadable)add(feed,'p','Local storage needs review. A saved entry could not be read. Keep this browser open, compare the play log with the scorebook and contact the lead.');
  if(source.canArchive)tap(feed,'Set aside unreadable entries',()=>{
   if(!confirm('Compare the play log with the official scorebook first. Keep unreadable plays only in this browser? They will never send automatically.'))return;
   try{if(store.archive())return;}catch{}
   alert('Unable to set aside all entries. Check browser storage and reopen the board online.');
  });
  if(source.listenerFailed)add(feed,'p','Board connection stopped. Check your access and reopen this board online.');
  if(pending.length&&(failed||final||pending.some(q=>q.version!==crew.version))){
   add(feed,'p','These plays haven’t been sent. Check your assignments and compare the play log before removing anything.');
   if(!final&&!source.listenerFailed)tap(feed,'Retry sync',store.retry);
   for(const q of pending.filter(q=>final||q.version!==crew.version||source.rejected.has(q.id)))tap(feed,'Discard local '+(q.undo?'undo · ':'')+describe(q.entry),()=>{
    if(confirm('Discard this unsynced change from this browser?'))store.discard(q.id);
   });
  }
  const live=drawCourt(info,tab,state,roster,final);
  if(focus?.isConnected&&focus.tagName==='INPUT')focus.focus({preventScroll:true});
  const grades=evaluate(crew,state);
  assigned.replaceChildren();
  if(mine.length&&!entry.hidden){
   if(!teamBar.hidden)feed.append(assigned);
   cards(assigned,grades.filter(g=>can(g.key)),(kind,answer)=>submit(kind,{answer}));
  }

  if(tab==='Game plan'){
   const controls=add(info,'div',null,'device-tools');
   for(const [label,n] of [[final?'Final':'Timeout',0],['Halftime · 2 quarters',2],['Halftime · 1 half',1]]){
    tap(controls,label,()=>{half=n;render();},half===n?'primary':'');
   }
   if(half){
    const first=summarize(state.log.filter(e=>e.period<=half));
    add(info,'p','First half · '+first.teams.map(t=>t.total.pts).join(' – ')+' · Recorded plays through period '+half);
    huddle(info,evaluate(crew,first),false,true);
   }else huddle(info,grades,final);
  }
  if(tab==='Report'&&final&&reports){
   if(data.revision!==game.revision)add(info,'p','Waiting for the final play log. Reconnect to load the report.');
   else if(state.teams[0].total.pts!==game.us||state.teams[1].total.pts!==game.them)
    add(info,'p','The posted score and recorded plays disagree. Compare Box score with the official scorebook before sharing.','connection-note');
   else {
    mountRecap(info,sharedData(game,state),brand(p));
    if(p.owner)tap(info,'Score graphic',()=>finalArt(game,p));
   }
  }
  if(tab==='Box score'){
   if(reports)tap(info,'Compare scorebook',compare);
   if(!final&&lead())tap(info,'Review final',()=>{
    if(gameSettings.hidden)config.click();
    finishArea.scrollIntoView({block:'nearest'});
    bookButton.focus({preventScroll:true});
   });
   if(final&&grades.length)huddle(info,grades,true);
   if(lead()&&!final){
    creditSummary(state.log).forEach((summary,i)=>{
     if(!summary.count)return;
     tap(info,'Review '+creditLabel(names[i],summary),()=>{
      filter='No jersey';creditSide=i;periodOnly=false;playerFilter='';logLimit=30;
      buttons.find(b=>b.textContent==='Play log').click();
     },'credit-review');
    });
   }
   const split=add(info,'details',null,'period-review');
   add(split,'summary','Compare this period and the whole game');
   split.open=splitOpen;
   if(splitOpen)gameBreak(split,state,names,add,splitPeriod,v=>{splitPeriod=v;});
   split.ontoggle=()=>{
    if(!split.isConnected)return;
    splitOpen=split.open;
    if(split.open&&!split.querySelector('.break-card'))gameBreak(split,state,names,add,splitPeriod,v=>{splitPeriod=v;});
   };
   box(info,state,names,roster,live);
   if(allowed(p,uid,'results'))tap(info,'Export box score CSV',()=>{
    const tracked=rotation(state.log);
    const rows=[['Team','Player','PTS','FGM','FGA','3PM','3PA','FTM','FTA','ORB','DRB','PF','Team only','AST','TO','STL','BLK','DEF','CHG','LB','Paint','MIN','PlusMinus']];
    for(const [side,t] of state.teams.entries()){
     for(const [j,c] of [['Total',t.total],...players(t,tracked.teams[side].players)]){
      const stats=tracked.teams[side].players.get(j);
      rows.push([names[side],j==='Total'?j:'#'+j,c.pts,c.fg,c.fga,c.three,c.threes,c.ft,c.fta,c.oreb,c.dreb,c.foul,c.teamFoul,c.ast,c.to,c.stl,c.blk,c.deflection,c.charge,c.loose,c.paint,stats?duration(stats.ms):'',stats?.net??'']);
     }
    }
    const quote=v=>typeof v==='number'?'"'+v+'"':'"'+String(v).replace(/^\s*[=+@-]/,m=>"'"+m).replaceAll('"','""')+'"';
    const csv=rows.map(r=>r.map(quote).join(',')).join('\r\n');
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv'}));
    link.download='GameDay-'+game.day+'.csv';link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
   });
  }
  if(tab==='Shot charts'){
   const grid=add(info,'div',null,'device-grid');
   names.forEach((n,i)=>{const card=add(grid,'div');add(card,'h3',n);add(card,'div').innerHTML=chart(state,i);});
  }
  if(tab==='Play log'){
   const options=add(info,'div',null,'device-tools log-options');
   function choice(label,active,change){
    const b=tap(options,label,()=>{
     change();logLimit=30;render();content.scrollTop=0;
     [...info.querySelectorAll('.log-options button')].find(el=>el.textContent===label)?.focus({preventScroll:true});
    },active?'primary':'');
    b.setAttribute('aria-pressed',String(active));
   }
   for(const name of ['All','Mine','Shots','Fouls','Subs','No jersey','Corrected','Voided'])choice(name,filter===name,()=>{
    filter=name;creditSide=null;if(name==='No jersey')playerFilter='';
   });
   choice('This period',periodOnly,()=>{periodOnly=!periodOnly;});
   const who=add(options,'select');
   who.setAttribute('aria-label','Filter plays by player');
   who.add(new Option('All players',''));
   const playersSeen=new Set();
   for(const e of state.log){
    if(!e.player)continue;
    const key=e.side+'/'+e.player;
    if(playersSeen.has(key))continue;
    playersSeen.add(key);
    const name=e.side?'':roster.find(x=>x.jersey===e.player)?.name;
    who.add(new Option(names[e.side]+' · #'+e.player+(name?' '+name:''),key));
   }
   if(!playersSeen.has(playerFilter))playerFilter='';
   if(filter==='No jersey'){
    who.hidden=true;
    for(const i of [0,1])choice(names[i],creditSide===i,()=>{creditSide=creditSide===i?null:i;});
    add(info,'p','Team totals already include these plays. Use Correct to add a jersey, or leave a team stat as it is.');
   }
   who.value=playerFilter;
   who.onchange=()=>{playerFilter=who.value;logLimit=30;render();content.scrollTop=0;};
   const rows=logSlice(state,filter,uid,periodOnly).filter(e=>creditSide===null||e.side===creditSide).filter(e=>!playerFilter||e.side+'/'+e.player===playerFilter);
   add(info,'p',rows.length?Math.min(rows.length,logLimit)+' of '+rows.length+' plays · Newest first':'No plays match these filters.');
   showLog(info,rows.slice(0,logLimit));
   if(rows.length>logLimit)tap(info,'Show earlier plays',()=>{logLimit+=30;render();});
  }
  if(entry.hidden){
   panel.classList.remove('court-focus');

   return;
  }
  panel.classList.toggle('court-focus',focusMode);
  showRebound();
  teams.forEach((b,i)=>{b.className=i===side?'primary':'';b.setAttribute('aria-pressed',String(i===side));});
  const five=state.teams[side].five;
  if(swap)swap.hidden=five.size!==5;
  picks.classList.toggle('five-set',five.size===5);
  const numbers=new Set([...five,...(side?[]:roster.map(r=>r.jersey)),...state.teams[side].players.keys(),...manual[side]]);
  const fingerprint=lineupKey(side,five,numbers,roster);
  if(fingerprint!==lastLineup){
   lastLineup=fingerprint;
   picks.replaceChildren();
   add(picks,'div',names[side]+' · On court · '+([...five].map(n=>'#'+n).join('  ')||'No starters recorded'));
   const bench=five.size===5&&numbers.size>5?add(picks,'details',null,'bench-list'):null;
   if(bench){
    add(bench,'summary','Bench · '+(numbers.size-five.size));
    bench.open=benchVisible[side]||numbers.has(player.value)&&!five.has(player.value);
    const team=side;
    bench.ontoggle=()=>{if(bench.isConnected)benchVisible[team]=bench.open;};
   }
   for(const n of numbers)tap(bench&&!five.has(n)?bench:picks,label(n),()=>{
    player.value=player.value===n?'':n;
    highlight();
   },(five.has(n)?'on-floor ':'')+(player.value===n?'selected':'')).dataset.jersey=n;
   if(bench)picks.append(bench);
   if(out&&five.size){
    const off=add(bench||picks,'div','Sub out ','sub-out');
    for(const n of five)tap(off,'#'+n,()=>{out.value=out.value===n?'':n;highlight();});
   }
  }
  highlight();
  if(can('spot')){
   const missing=needsLocation(state);
   const count=state.log.filter(e=>!e.void&&e.kind==='fg').length;
   const key=locationQueueKey(count,defer,missing);
   if(locationKey!==key){
    locationKey=key;
    locations.replaceChildren();
    if(latest){
     latest.disabled=!missing.length;
     latest.textContent='Map latest · '+missing.length;
    }
    if(backlog){
     backlog.disabled=!missing.length;
     backlog.textContent='Locations · '+missing.length;
    }
    add(locations,'h3','Shot locations · '+(count-missing.length)+' of '+count+' marked');
    if(!missing.length)add(locations,'small',can('fg')?(defer?'Map later is on. Tap Locations after recording a shot.':'Tap Make or Miss for a 2 or 3. The court opens automatically.'):'Waiting for the field-goal iPad to record a make or miss. Both teams appear here.');
    // Keep live credits within reach even after a quarter of unmarked shots.
    const mark=(parent,e)=>tap(parent,'P'+e.period+' · '+names[e.side]+' · '+describe(e),()=>pickShot(e),'primary');
    if(missing.length)mark(locations,missing[0]);
    if(missing.length>1){
     const more=add(locations,'details');
     add(more,'summary','Earlier attempts · '+(missing.length-1));
     const show=()=>{
      if(!more.isConnected)return;
      expandedShots=more.open;
      if(more.open&&more.childElementCount===1)for(const e of missing.slice(1))mark(more,e);
     };
     more.ontoggle=show;
     more.open=expandedShots;
     show();
    }else expandedShots=false;
   }
  }
  if(grades.length){
   add(feed,'h3','Timeout · Game plan');
   const review=tap(feed,'Review all objectives',()=>{tab='Game plan';render();content.scrollTop=0;});
   const focus=grades.filter(g=>g.met===false);
   review.textContent=focus.length?focus.length+' off target · Review plan':'Review all objectives';
   cards(feed,(focus.length?focus:grades).filter(g=>!can(g.key)).slice(0,2));
  }
  if(reports){
   const unit=stint(state);
   if(unit){
    const marker=add(feed,'div',null,'unit-marker');
    add(marker,'small','This stint');
    add(marker,'strong',unit.points.join('–'));
   }
  }
  add(feed,'h3','Latest plays');
  showLog(feed,state.log.slice(0,6));
 }
 render();
 return panel;
}
