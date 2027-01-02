import {courtStrip} from '../../foundation/score-strip.js';
import {timeoutView} from './timeout.js';
import {recoverGame} from './recover.js';
import {rosterInput} from './rosters.js';
import {quickStats} from './quick.js';
import {courtsideTools} from './tools.js';
import {visitors} from './bench.js';
import {coaching} from './coach.js';
import {activeTag,checkNotes} from './notes.js';
import {draggable} from './drag.js';
import {court,shotPoint,shotValue,signedDistance} from '../../offline-app/src/court.js';
import {freeThrows} from './trip.js';
import {reviewTools} from './review.js';
import {available,assign,suggested,owner,seats,seatStatus,confirmations,jobs} from './crew.js';
import {gameDay} from './live.js';
import {ball,liveSettings} from './gameday.js';
import {retryApproved,fresh,age} from './link.js';
import {gameBreak,paperCheck} from '../../foundation/game-break.js';
let reselect='',periodOnly=true;
import {lesson} from './rehearsal.js';
let training,explore=false;
const guided=()=>COURT_REHEARSAL&&!explore;
import {gameCheck} from '../../foundation/game-check.js';
import {editPlay,editable} from '../../foundation/correction.js';
import {describe as statName,counters} from '../../foundation/shared-data.js';
import {repair} from './game.js';
import {matchup} from './transfer.js';
import {board,create,request,eventFor,apply,undo,receiveBoard,canFinish,duties,readStation} from './game.js';
import {bestFivePanel,sharedFives} from '../../offline-app/src/best-five.js';

const main=document.querySelector('main');
const native=(op,value='')=>COURT_REHEARSAL?Promise.resolve():window.webkit.messageHandlers.court.postMessage({op,value});
const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
let station=null,online=false,ack=null,code='',message='',side=0,player='',view='Entry',compare='',problem='',started=false;
let schoolNote="",wake,logFilter='All plays';
let inFlight=null,received=false,lastContact=0,lastAttempt=0;
let blocked=false,backup=null,booted=false,singleCopy=false;
const solo=()=>station?.role==='lead'&&station.game?.solo===true;
const peers=new Map();
let portraits={},sharedNames=[];
function playerName(side,n){
 if(!n)return '';
 if(!host())return sharedNames[side]?.[n]||'';
 return (!side&&leadRoster()?.roster?.find(r=>r.jersey===n)?.name)||station.names?.[side]?.[n]||'';
}
function namesForCrew(){
 return [Object.fromEntries(station.game.roster.map(n=>[n,playerName(0,n)])),station.names?.[1]||{}];
}

const seat=()=>host()?1:station.seat||2;
const owns=k=>available(station.game,k)&&owner(station.game,k)===seat();
const channel=(n,op,value='')=>window.webkit.messageHandlers.court.postMessage({op,value,seat:String(n)});
const matchedNow=()=>COURT_REHEARSAL||solo()||(host()?confirmations(station.game,peers)?.pending===0:
 online&&station?.game&&fresh(lastContact,18000)&&received&&!station.pending.length);
async function openSeat(n){
 const p={online:false,at:0,ack:null};
 peers.set(n,p);
 p.code=await channel(n,'host');
}
async function toSeat(n,packet){
 const p=peers.get(n);
 if(!p?.online)return;
 try{await channel(n,'send',JSON.stringify(packet));}
 catch{await retrySeat(n);}
}
async function retrySeat(n){
 const p=peers.get(n);
 p.online=false;p.ack=null;
 if(await channel(n,'reconnect').catch(()=>'')!=='retrying')p.code='';
}
async function broadcast(n){
 const p=peers.get(n);
 if(!p?.online)return;
 const game=station.game;
 await toSeat(n,{type:'board',game,seat:n});
 const share=!!p.authorized;
 if(p.shared!==share&&p.online){
  await toSeat(n,{type:'photos',game:game.id,faces:share?leadRoster()?.faces:{},names:share?namesForCrew():[]});
  if(p.online)p.shared=share;
 }
}
async function hostEvent(n,type,value){
 const p=peers.get(n);
 if(!p)return;
 if(type==='connected'){
  Object.assign(p,{online:true,at:Date.now(),ack:null,proof:'',shared:false});
  await broadcast(n);
 }else if(type==='lost'||type==='failed'){
  p.authorized=false;p.online=false;p.ack=null;p.proof='';
  if(type==='failed'){p.code='';message=value;}
 }else if(type==='approve')p.proof=value;
 else if(type==='data'&&p.online){
  if(await handle(JSON.parse(value),n)===false)return;
 }
 render();
}

let chain=Promise.resolve(),ui={open:true},activeSheet;
function job(fn,wait=false){
 const work=chain.then(fn);
 chain=work.catch(error=>{message=error.message||'Check storage and reconnect.';render();});
 if(wait)return work;
}
const host=()=>station?.role==='lead';
async function save(next){
 let result;
 try{result=await native('save',next?JSON.stringify(next):'');}
 catch{throw Error('Could not save this change. Check iPad storage and the play log before trying again.');}
 singleCopy=result==='single';
 station=next;
 if(next?.binding&&next.published!==next.game.rev){
  clearTimeout(wake);
  wake=setTimeout(()=>native('sync').catch(()=>{}),400);
 }
}
function offline(){
 peers.clear();portraits={};sharedNames=[];online=false;received=false;ack=null;inFlight=null;compare='';
}
async function reconnect(){
 offline();
 started=await retryApproved(native);
 if(!started)code='';
 message=started?'Reconnecting to the approved iPad. Keep both apps open. Saved plays will retry.':'No reply. Open Sync details on both iPads and choose Pair again.';
}
async function send(packet){
 if(!online)return;
 try{await native('send',JSON.stringify(packet));}
 catch{await reconnect();}
}
async function sync(){
 const g=station?.game;
 if(COURT_REHEARSAL){ack={game:g.id,rev:g.rev,pending:0,ready:true};return;}
 if(!g)return;
 if(host())await Promise.all(seats(g).map(broadcast));
 else if(!online||!received)return;
 else {
  await send({type:'ack',game:g.id,rev:g.rev,pending:station.pending.length,ready:station.ready===g.rev});
  const first=station.pending[0];
  if(online&&first&&!problem&&inFlight!==first.id){
   inFlight=first.id;lastAttempt=Date.now();
   await send({type:'play',request:first});
  }
 }
}
async function pair(role,pin=''){
 offline();message='';lastContact=0;started=false;code='';
 await native('stop');
 if(role==='lead'){for(const n of seats(station.game))await openSeat(n);}
 else code=await native('join',pin);
 started=true;
}
async function handle(packet,n){
 const g=station.game;
 if(host()){
  const peer=peers.get(n);
  if(packet.type==='refresh'){await broadcast(n);return false;}
  if(packet.type==='ack'&&packet.game===g.id&&packet.rev===g.rev&&Number.isSafeInteger(packet.pending)&&packet.pending>=0){
   const prior=peer.ack;
   peer.at=Date.now();peer.ack=packet;
   return prior?.rev!==g.rev||prior.pending!==packet.pending||prior.ready!==packet.ready;
  }
  if(packet.type==='resume'&&peer.ack?.ready&&packet.game===g.id&&packet.rev===g.rev&&!g.final){
   await save({...station,game:{...g,rev:g.rev+1}});
   await sync();return;
  }
  if(packet.type!=='play')return;
  let next;
  try{next=apply(g,packet.request,n);}
  catch(e){await toSeat(n,{type:'review',id:packet.request?.id,text:e.message});return;}
  if(next!==g)await save({...station,game:next});
  await sync();
 }else if(packet.type==='released'&&packet.game===g?.id){
  offline();started=false;await native('stop');
  await save({...station,released:true,ready:null});
  message='The lead removed this iPad. Stop tracking and compare any waiting plays.';
 }else if(packet.type==='photos'&&received&&packet.game===g?.id){
  portraits=packet.faces||{};
  sharedNames=[0,1].map(i=>Object.fromEntries(Object.entries(packet.names?.[i]||{}).filter(([n,v])=>/^\d{1,3}$/.test(n)&&typeof v==='string'&&v.length<=80)));
 }else if(packet.type==='pulse'){
  if(received&&g&&packet.game===g.id&&packet.rev===g.rev){lastContact=Date.now();await sync();}
  else await send({type:'refresh'});
  return false;
 }else if(packet.type==='board'){
  const next=receiveBoard(station,packet.game);
  next.seat=packet.seat??2;
  if(!seats(next.game).includes(next.seat)||station.pending.length&&seat()!==next.seat)throw Error('Rejoin your original iPad number to send waiting plays.');
  if(next.pending[0]?.id!==station.pending[0]?.id)problem='';
  delete next.released;
  if(station.released||!g||seat()!==next.seat||g.rev!==next.game.rev||station.pending.length!==next.pending.length)await save(next);
  if(g&&g.plan!==next.game.plan)view='Entry';
  if(g&&(g.line!==next.game.line||g.period!==next.game.period||g.plan!==next.game.plan)){
   if(player||activeSheet?.open){
    reselect='The lead changed '+(g.period!==next.game.period?'the period':g.line!==next.game.line?'the lineup':'your assignments')+'. Choose a jersey or Team only before the next stat.';
    player='';activeSheet?.close();
   }
  }
  received=true;lastContact=Date.now();
  await sync();
 }else if(packet.type==='review'&&packet.id===station.pending[0]?.id){
  problem=String(packet.text);
 }
}
// Keep each scorebook and its school binding together. Only the active
// game can be broadcast or published. Save the whole switch atomically.
const sameFixture=(s,b)=>!!s?.binding&&!!b&&['uid','program','fixture'].every(k=>s.binding[k]===b[k])&&(!b.game||s.game.id===b.game);
const gameTitle=s=>s.game.team+' vs '+s.game.opponent+' · '+s.game.day;
function resetCourt(){
 offline();started=false;periodOnly=true;reselect=lastTap=dismissedMiss='';
 logFilter='All plays';schoolNote=message=problem=code=player='';view='Entry';side=0;ui={open:true};
}
async function activate(next,keep=true){
 const paused=(station?.paused||[]).filter(s=>s.game.id!==next.game.id);
 if(keep&&station?.game&&station.game.id!==next.game.id){
  if(!host()||station.pending.length)throw Error('Check waiting plays with the lead before switching games.');
  const {paused:others,...old}=station;
  paused.push(old);
 }
 // Reserve space for the live scorebook. Never discard an older save
 // automatically to make space for a new one.
 if(keep&&new Blob([JSON.stringify(paused)]).size>2000000)throw Error('Saved games are full. Export and clear an old completed game before starting another.');
 await save({...next,paused});
 await native('stop');
 resetCourt();
 activeSheet?.close();
 render();
 if(!solo()&&!station.game.final){await pair('lead');render();}
 if(station.binding&&!station.game.final)await native('rosterCheck').catch(()=>{});
}
async function updateFaces(refresh){
 const b=station?.binding;
 if(!host()||!sameFixture(station,refresh)||station.game.final)return;
 const faces={...b.faces};
 for(const [i,r] of b.roster.entries()){
  const j=refresh.roster.findIndex((x,k)=>x.jersey===r.jersey&&(b.ids?b.ids[i]===refresh.ids?.[k]:x.name===r.name));
  if(j<0)continue;
  const src=refresh.faces?.[r.jersey];
  if(src)faces[r.jersey]=src;
 }
 if(JSON.stringify(faces)===JSON.stringify(b.faces||{}))return;
 await save({...station,binding:{...b,faces}});
 for(const [n,p] of peers)if(p.authorized&&p.online){
  await toSeat(n,{type:'photos',game:station.game.id,faces,names:namesForCrew()});
 }
 render();
}
function switchPrompt(title,go){
 const current=station.game.id;
 const d=sheet('Switch games?');
 add(d,'p','Open now · '+gameTitle(station));
 add(d,'strong','Next · '+title);
 add(d,'p','Your current game will stay on this iPad. Return from Game options → Saved games.'+
  (solo()?'':' Check waiting plays first. Helpers will need to reconnect when you return.'));
 if(station.binding&&station.published!==station.game.rev)add(d,'p','School sync will pause. Resume this game online to finish sending your plays.','notice');
 const bar=row(d);
 button(bar,'Stay here',()=>d.close());
 button(bar,'Pause and switch',async()=>{
  if(station.game.id!==current||[...peers.values()].some(p=>p.online&&p.ack?.pending))throw Error('Check waiting plays before switching.');
  d.close();await go();
 },'primary');
}
async function openSchedule(payload){
 const {data,binding,one=false,color,resume}=payload;
 const target=resume||binding;
 if(sameFixture(station,target)){
  activeSheet?.close();view='Entry';message='';render();
  if(binding)await updateFaces(binding);
  return;
 }
 const old=station?.paused?.find(s=>sameFixture(s,target));
 if(resume&&!old)throw Error('This school game belongs to another lead iPad. Open it there to continue.');
 if([station,...(station?.paused||[])].some(s=>s?.binding&&s.binding.uid!==target.uid))throw Error('This iPad has another coach’s game. Ask that coach to save and close it first.');
 if(station&&!host()&&(station.game||station.pending.length))throw Error('This is a helper iPad. Check waiting plays with the lead and leave the helper game in Game options first.');
 const fixture=old?null:matchup(data);
 async function open(){
  if(old){await activate(old);if(binding)await updateFaces(binding);return;}
  async function start(plan){
   let game=create(id(),fixture.team,fixture.opponent,fixture.roster,[]);
   if(binding.effort)game.effort=true;
   if(binding.layout)game.layout=binding.layout;
   if(binding.coaching)game.coaching=true;
   if(!one)game=assign(game,plan);
   game.solo=one;game.maps=!!binding.maps;if(color)game.color=color;game.day=fixture.day;game.time=fixture.time;
   await activate({role:'lead',game,binding,pending:[],ready:null});
  }
  if(one)return start();
  const d=sheet(fixture.team+' vs '+fixture.opponent);
  add(d,'p',fixture.day+' · '+fixture.roster.length+' players · Saves to your school');
  if(binding.roster.length)add(d,'small',Object.values(binding.faces||{}).filter(Boolean).length+' of '+binding.roster.length+' roster photos loaded');
  const selected=planner(d,null,!!binding.effort),bar=row(d);
  button(bar,'Cancel',()=>d.close());
  button(bar,'Show join code',async()=>{if(activeSheet===d)await start(selected().plan);},'primary');
 }
 if(station?.game)return switchPrompt(old?gameTitle(old):fixture.team+' vs '+fixture.opponent,open);
 return open();
}
if(!COURT_REHEARSAL)window.receive=(type,value)=>job(async()=>{
 // Protected files can be unavailable until iPadOS unlocks. Retry the
 // original only. Never auto-confirm a potentially older recovery copy.
 if(type==='wake'&&blocked&&!backup&&!activeSheet?.open)return loadStation();
 if(blocked||!booted)return;
 if(type==='wake'){await checkLink(true);return;}
 if(type==='photos')return updateFaces(JSON.parse(value));
 if(type==='schedule'){
  const payload=JSON.parse(value);
  if(payload.photos)return updateFaces(payload.photos);
  return openSchedule(payload);
 }
 if(type==='receipt'||type==='notice'){
  const data=JSON.parse(value);
  if(!station?.binding||station.game.id!==data.id)return;
  if(type==='notice')schoolNote=data.value;
  else {
   const revision=Number(data.rev);
   if(!Number.isSafeInteger(revision)||revision>station.game.rev||revision<=(station.published??-1))return;
   await save({...station,published:revision});schoolNote='';
  }
  render();return;
 }
 if(!station)return;
 if(solo()&&['connected','lost','failed','data','approve','compare'].includes(type))return;
 if(host()){
  const parts=type.split('.');
  return hostEvent(parts.length===2?Number(parts[0]):2,parts.at(-1),value);
 }
 if(type==='connected'){
  offline();online=true;lastContact=Date.now();lastAttempt=0;message='';
  if(station.ready!=null)await save({...station,ready:null});
 }else if(type==='lost'||type==='failed'){
  if(type==='failed'){started=false;code='';}
  offline();message=value||'Disconnected. Keep both apps open. Retrying nearby…';
 }else if(type==='compare')compare=value;
 else if(type==='data'){
  if(!online)return;
  try{if(await handle(JSON.parse(value))===false)return;}
  catch(e){offline();started=false;code='';await native('stop');throw e;}
 }
 render();
});
// A lost board or receipt must not require another stat tap. Only retry
// the saved request ID. Never loop over a play that needs human review.
async function checkLink(wake=false){
 if(!booted||blocked||!station)return;
 if(wake&&station.binding&&station.published!==station.game.rev)await native('sync');
 const now=Date.now(),g=station.game;
 if(host()){
  let redraw=false;
  for(const [n,p] of peers){
   if(!p.online)continue;
   if(!fresh(p.at,18000,now)){await retrySeat(n);redraw=true;}
   else if(p.ack?.rev!==g.rev)await broadcast(n);
   else if(wake||now-p.at>=4500)await toSeat(n,{type:'pulse',game:g.id,rev:g.rev});
   if(!p.online)redraw=true;
  }
  if(redraw)render();
  return;
 }
 if(!online)return;
 if(!fresh(lastContact,18000,now)){
  await reconnect();render();return;
 }
 if(!received)await send({type:'refresh'});
 else if(!problem&&station.pending.length&&(wake||now-lastAttempt>=4500)){
  inFlight=null;await sync();
 }else if(wake)await sync();
 if(!online)render();
}
if(!COURT_REHEARSAL)setInterval(()=>job(()=>checkLink()),5000);

function add(root,tag,text,cls){
 const node=document.createElement(tag);
 if(text!=null)node.textContent=text;
 if(cls)node.className=cls;
 root.append(node);return node;
}
const row=(root,cls='row')=>add(root,'div',null,cls);
function button(root,label,fn,cls){
 const b=add(root,'button',label,cls);b.type='button';
 b.onclick=()=>{if(b.disabled)return;b.disabled=true;job(async()=>{try{await fn();}finally{b.disabled=false;}});};
 return b;
}
function field(root,title,value='',numeric=false){
 const label=add(root,'label',title),input=add(label,'input');
 input.value=value;input.maxLength=80;if(numeric)input.inputMode='numeric';
 return input;
}
function sheet(title){
 activeSheet?.close();
 const d=activeSheet=add(document.body,'dialog');
 add(d,'h2',title);
 d.onclose=()=>{if(activeSheet===d)activeSheet=null;d.remove();};
 d.onclick=e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}};
 d.showModal();return d;
}
function decision(title,text,action,fn){
 const d=sheet(title);add(d,'p',text);
 const bar=row(d);button(bar,'Cancel',()=>d.close());button(bar,action,async()=>{d.close();await fn();},'primary');
}
function seatName(n){return n===1?'Lead':'iPad '+n;}
function tasks(g,n){
 return Object.keys(jobs).filter(k=>available(g,k)&&owner(g,k)===n).map(k=>jobs[k]).join(' · ')||'Coach Board only';
}
function planner(root,g,extended=g?!!g.effort:true){
 let plan=g?.crew?structuredClone(g.crew):suggested(g?.solo?1:2);
 if(g&&!g.crew&&!g.solo)plan.owners=Object.fromEntries(g.manager.map(k=>[k,2]));
 const photos=new Set([...peers].filter(([,p])=>p.authorized).map(([n])=>n));
 const area=add(root,'div',null,'plan35');
 function draw(){
  area.replaceChildren();
  add(area,'h3','How many iPads, including the lead?');
  const counts=row(area,'count35');
  for(let i=g?1:2;i<=8;i++)button(counts,String(i),()=>{
   if(i===plan.seats.length+1)return;
   if(!g)plan=suggested(i);
   else{
    while(plan.seats.length+1<i)plan.seats.push([2,3,4,5,6,7,8].find(n=>!plan.seats.includes(n)));
    while(plan.seats.length+1>i)remove(plan.seats.at(-1));
   }
   draw();
  }).setAttribute('aria-pressed',String(i===plan.seats.length+1));
  if(g&&plan.seats.length)button(row(area),'Suggest assignments',()=>{
   const draft=suggested(plan.seats.length+1);
   plan.owners=Object.fromEntries(Object.entries(draft.owners).map(([k,n])=>[k,plan.seats[n-2]]));draw();
  });
  const cards=row(area,'seats35');
  for(const n of [1,...plan.seats]){
   const box=add(cards,'div');
   add(box,'strong',seatName(n));
   add(box,'small',tasks({crew:plan,manager:[],effort:extended},n));
   if(g&&n!==1){
    if(peers.get(n)?.online){
     const label=add(box,'label',null,'duty'),c=add(label,'input');
     c.type='checkbox';c.checked=photos.has(n);
     c.onchange=()=>c.checked?photos.add(n):photos.delete(n);
     add(label,'span','Allow photos on iPad '+n+' and share player names');
    }
    button(box,'Remove iPad '+n,()=>{remove(n);draw();});
   }
  }

  if(!plan.seats.length)return;
  const details=add(area,'details',null,'splits35');
  add(details,'summary','Choose who tracks each stat');
  const grid=row(details,'roles35');
  for(const [k,title] of Object.entries(jobs)){
   if(!available({effort:extended},k))continue;
   const label=add(grid,'label',title),select=add(label,'select');
   select.setAttribute('aria-label',title);
   for(const n of [1,...plan.seats])add(select,'option',seatName(n)).value=n;
   select.value=plan.owners[k]||1;
   select.onchange=()=>{
    if(select.value==='1')delete plan.owners[k];else plan.owners[k]=Number(select.value);
    [1,...plan.seats].forEach((n,i)=>cards.children[i].querySelector('small').textContent=tasks({crew:plan,manager:[],effort:extended},n));
   };
  }
 }
 function remove(n){
  photos.delete(n);plan.seats=plan.seats.filter(i=>i!==n);
  for(const k in plan.owners)if(plan.owners[k]===n)delete plan.owners[k];
 }
 draw();
 return ()=>({plan,photos:[...photos]});
}
function editCrew(){
 const g=station.game,d=sheet('iPads & assignments');
 add(d,'p','Choose the total, including this iPad. Save assignments. On each helper open Basketball → Join game and enter its own code.');
 add(d,'p','Removing an iPad returns its stats to the lead. Check waiting plays first. Only share player names and photos with approved staff. Helpers lose them on disconnect.');
 const read=planner(d,g),bar=row(d);
 button(bar,'Cancel',()=>d.close());
 button(bar,'Save assignments',async()=>{
  const {plan,photos}=read();
  const removed=seats(g).filter(n=>!plan.seats.includes(n));
  async function commit(){
   if(station.game.id!==g.id||station.game.plan!==g.plan)throw Error('Game changed. Open assignments again.');
   if(seats(g).some(n=>peers.get(n)?.online&&peers.get(n)?.ack?.pending))throw Error('Send or review waiting plays before changing assignments.');
   await save({...station,game:assign(station.game,plan)});
   player='';reselect='';
   for(const n of removed){
    await toSeat(n,{type:'released',game:g.id});
    peers.delete(n);await channel(n,'stop');
   }
   for(const n of plan.seats)if(!peers.has(n))await openSeat(n);
   for(const n of plan.seats)peers.get(n).authorized=photos.includes(n);
   started=!!plan.seats.length;
   await sync();render();
  }
  d.close();
  if(removed.length||!matchedNow())decision('Check waiting plays','Check the play log with each helper first. A removed iPad cannot send waiting plays. Record missing plays once on the lead.','I checked the log',commit);
  else await commit();
 },'primary');
}
function join(){
 const d=sheet('Join nearby game');
 add(d,'p','Enter the nine digits shown on the lead iPad.');
 const pin=field(d,'Game code','',true);pin.maxLength=9;
 const feedback=add(d,'p');
 const bar=row(d);button(bar,'Cancel',()=>d.close());
 button(bar,'Join',async()=>{
  if(!/^\d{9}$/.test(pin.value)){feedback.textContent='Enter all nine digits.';return;}
  d.close();
  if(!station)await save({role:'manager',game:null,pending:[],ready:null});
  await pair('manager',pin.value);render();
 },'primary');
}
function setup(one=false){
 const d=sheet('Host game');
 const file=field(d,'Optional · Load a saved CoachSense matchup');
 file.type='file';file.accept='.json,application/json';
 const date=add(d,'small');
 let details;
 file.onchange=async()=>{
  const f=file.files[0];if(!f)return;
  try{
   if(f.size>65536)throw Error();
   details=matchup(JSON.parse(await f.text()));
   team.value=details.team;opponent.value=details.opponent;roster.value=details.roster.join(' ');
   date.textContent=[details.day,details.time].filter(Boolean).join(' · ');
   feedback.textContent='';
  }catch{details=null;date.textContent='';file.value='';feedback.textContent='Choose a matchup file from Game Day → More → Save for nearby iPads.';}
 };
 const team=field(d,'Our team'),opponent=field(d,'Opponent');
 const roster=field(d,'Our jerseys, separated by spaces');roster.placeholder='00 1 2 3 4 5';
 const selection=one?null:planner(d);
 const feedback=add(d,'p'),bar=row(d);
 button(bar,'Cancel',()=>d.close());
 button(bar,'Start game',async()=>{
  let game;
  try{game=create(id(),team.value.trim(),opponent.value.trim(),roster.value.trim().split(/[ ,]+/).filter(Boolean),[]);if(!one)game=assign(game,selection().plan);}
  catch(error){feedback.textContent=error.message;return;}
  game.solo=one;game.effort=true;
  if(details){game.day=details.day;game.time=details.time;}
  else game.day=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
  if(station?.game)return switchPrompt(game.team+' vs '+game.opponent,()=>activate({role:'lead',game,pending:[],ready:null}));
  await save({role:'lead',game,pending:[],ready:null});d.close();
  if(!one)await pair('lead');render();
 },'primary');
}
function resume(){
 return host()?pair('lead').then(render):join();
}
async function leave(){
 if(station.paused?.length)return activate(station.paused.at(-1),false);
 await native('stop');await save(null);offline();started=false;
 periodOnly=true;reselect=lastTap='';logFilter='All plays';
 schoolNote=message=problem=code=player='';view='Entry';side=0;ui={open:true};render();
}
function exportGame(){
 const {binding,paused,names,scout,...local}=station;
 return native('export',JSON.stringify({format:'CoachIQ Nearby 1',...local}));
}
const bench=courtsideTools({add,row,button,field,sheet,change,enter:async()=>{
 if(!host()||station.game.final)return;
 await save({...station,quick:true});player='';reselect='';view='Entry';
 message='Add the missing stat to the current period. Check the team first. Then check who has the ball.';
 render();
},go:key=>{
 logFilter=key;view='Play log';render();
}});
function restoreFile(){
 const d=sheet('Restore a local copy');
 add(d,'p','Choose a game file saved by the lead iPad. This creates a separate local game. It cannot replace a school game or send a final to school.');
 const file=field(d,'CoachSense game file');file.type='file';file.accept='.json,application/json';
 const summary=add(d,'div'),error=add(d,'p');error.setAttribute('role','alert');
 file.onchange=async()=>{
  const chosen=file.files[0];summary.replaceChildren();error.textContent='';
  if(!chosen)return;
  try{
   if(chosen.size>2000000)throw Error('Choose a game smaller than 2 MB.');
   const next=recoverGame(await chosen.text(),id());
   if(!d.open||chosen!==file.files[0])return;
   const game=next.game;
   add(summary,'strong',gameTitle(next));
   add(summary,'p',(game.final?'Final':'Period '+game.period)+' · '+board(game).teams.map(t=>t.total.pts).join(' – ')+' · '+game.events.filter(e=>!e.void).length+' recorded entries');
   add(summary,'small','Check the score before restoring. Names, photos, helper connections and private notes are excluded.');
   button(row(summary),'Restore local copy',async()=>{
    if(!d.open||station||chosen!==file.files[0])return;
    await activate(next);
   },'primary');
  }catch{error.textContent='Choose an intact JSON game file from the lead iPad. No data was replaced.';}
 };
 button(row(d),'Cancel',()=>d.close());
}
function scout(g){
 const d=sheet(g.opponent+' · Scouting');
 add(d,'small','Private to this lead iPad for this game. Excluded from shared reports and game files.');
 const past=(station.binding?.finals||[]).filter(x=>x.opponent.trim().toLowerCase()===g.opponent.trim().toLowerCase()).sort((a,b)=>b.day.localeCompare(a.day));
 if(past.length){
  add(d,'h3','Previous meetings');
  for(const x of past.slice(0,5))add(d,'p',x.day+' · '+g.team+' '+x.us+' – '+x.them+' '+g.opponent);
 }
 const notes=add(d,'textarea');notes.className='scout39';notes.maxLength=1200;notes.value=station.scout||'';
 notes.placeholder='Matchups, coverages and reminders';notes.setAttribute('aria-label','Scouting notes');
 notes.readOnly=g.final;
 if(!g.final)button(row(d),'Save scouting notes',async()=>{
  if(!host()||station.game.id!==g.id||station.game.final)throw Error('Game changed. Reopen scouting.');
  await save({...station,scout:notes.value.trim()});d.close();render();
 },'primary');
 button(row(d),'Close',()=>d.close());
 const away=board(g).teams[1].players;
 for(const n of visitors(g)){
  const x=away.get(n);
  add(d,'p','#'+n+' '+playerName(1,n)+(x?' · '+x.pts+' PTS · '+x.foul+' PF':''),'record38');
 }
}
function gamesHome(){
 const s=station,g=s.game,d=sheet('My games');
 add(d,'strong',gameTitle(s));
 add(d,'p',(g.final?'Final':'Period '+g.period)+' · '+board(g).teams.map(t=>t.total.pts).join(' – '));
 button(row(d),g.final?'View final':g.events.length?'Resume game':'Start game',()=>{
  d.close();view=g.final?'Box score':'Entry';render();window.scrollTo(0,0);
 },'primary');
 for(const old of s.paused||[])button(row(d),(old.game.final?'Final · ':'Resume · ')+gameTitle(old),()=>switchPrompt(gameTitle(old),()=>activate(old)));
 button(row(d),'Open school schedule',()=>{d.close();return native('scheduleHome');});
 if(!s.test)button(row(d),'Start another local game',()=>setup(true));
 button(row(d),'Close',()=>d.close());
}
function manage(){
 const d=sheet('Game options');
 if(station.game){
  add(d,'strong',[station.game.day,station.game.time,station.game.team+' vs '+station.game.opponent].filter(Boolean).join(' · '));
  add(d,'p',station.binding?'Open Program and stay signed in to your school to finish syncing.':'This game is stored on this iPad. Export before leaving. Check with the lead for school sync.');
  if(station.binding&&!station.game.final)add(d,'p',Object.values(station.binding.faces||{}).filter(Boolean).length+' of '+station.binding.roster.length+' roster photos loaded. Photos update automatically when you resume from Program online.');
  if(host()&&station.paused?.length){
   add(d,'h2','Saved games');
   for(const old of station.paused)button(row(d),'Resume '+gameTitle(old),()=>switchPrompt(gameTitle(old),()=>activate(old)));
  }
  if(host()&&!station.test&&!station.paused?.some(s=>s.source===station.game.id))button(row(d),'One-iPad test game',()=>switchPrompt('Local test · No school stats',async()=>{
   const g=station.game;
   const game=create(id(),g.team,'Test opponent',g.roster,[]);
   game.solo=true;game.effort=true;game.day=new Date().toISOString().slice(0,10);
   await activate({role:'lead',game,pending:[],ready:null,test:true,source:g.id});
  }));
  button(row(d),'Save game file',exportGame);
  const display=row(d);
  for(const [key,title] of [['large','Larger buttons'],['contrast','High contrast']]){
   const toggle=button(display,title,async()=>{
    await save({...station,[key]:!station[key]});
    toggle.setAttribute('aria-pressed',String(!!station[key]));render();
   });
   toggle.setAttribute('aria-pressed',String(!!station[key]));
  }
  add(d,'small','Display changes apply to this game on this iPad.');

 }
 if(host()&&!station.game.final){
  const uploads=row(d);
  button(uploads,'Upload opponent roster',()=>uploadRoster(1),'primary');
  if(!station.binding&&!station.test)button(uploads,'Upload our roster',()=>uploadRoster(0));
  bench.controls(d,station.game);coach.shortcuts(row(d),station.game);}
 if(host()&&!station.game.final&&!station.test){
  live.clockSettings(d,station.game);
  button(row(d),'iPads & assignments',editCrew,'primary');
  if(!solo()&&![...peers.values()].some(p=>p.online)){
   button(row(d),'Score on one iPad',()=>decision('Move all stats to this iPad?','Check any waiting plays with your helpers first. This keeps the score, lineup and play log and stops all helper connections.','Move all stats here',async()=>{
    if([...peers.values()].some(p=>p.online)||station.game.final)throw Error('A helper reconnected. Check Sync details before changing assignments.');
    await save({...station,game:assign(station.game,suggested(1))});
    await native('stop');resetCourt();side=ball(station.game).side??0;render();
   }));
  }
  if(solo())button(row(d),'Add a second iPad',async()=>{
   d.close();
   await save({...station,game:assign(station.game,suggested(2))});
   await pair('lead');render();
  });
 }
 const bar=row(d);
 button(bar,'Back',()=>d.close());
 if(!solo())button(bar,host()&&seats(station.game).length>1?'Pair all again':'Pair again',()=>{d.close();return resume();});
 if(station.binding&&(!station.game.final||station.published!==station.game.rev)){
  add(d,'p','Keep this copy until the final is saved to school.');
  button(row(d),'Retry school sync',()=>{d.close();return native('sync');});
 }else if(!station.pending.length)button(row(d),'Leave and clear this iPad',()=>{
  decision('Clear this game?','This deletes this iPad’s copy. Save a game file first. It cannot be undone.','Clear local copy',async()=>{
   if(station.pending.length)throw Error('Send pending plays before leaving.');
   await leave();
  });
 });
}
function describe(e){
 if(e.kind==='spot')return 'Shot location · Check the shot chart';
 return (e.kind==='period'?'Start period '+e.period:e.kind==='sub'?'Our five · '+e.five.map(n=>'#'+n).join(' '):
  [e.side?'Opponent':'Us',e.player&&'#'+e.player,e.kind==='fg'||e.kind==='ft'?(e.made?'Made ':'Missed ')+(e.technical?'technical FT':e.value===1?'FT':e.value+' PT'):duties[e.kind]].filter(Boolean).join(' · '));
}
async function record(play,base,token=id()){
 const req=request(base,token,play),g=station.game;
 if(host())await save({...station,game:apply(g,req)});
 else{
  if(station.released||station.ready===g.rev)throw Error('Cancel ready before adding a play.');
  eventFor(g,req,seat());
  await save({...station,pending:[...station.pending,req],ready:null});
 }
 if(solo()&&['fg','to','dreb','oreb','stl'].includes(play.kind))side=ball(station.game).side??side;
 player='';message='';await sync();render();
}
function uploadRoster(side){
 const g=station.game;
 const d=sheet(side?'Upload opponent roster':'Upload our roster');
 add(d,'strong',side?g.opponent:g.team);
 const warnings=add(d,'p');warnings.setAttribute('role','alert');
 rosterInput(d,{add,button,row,group:side?'opponent':'home',apply:async(numbers,players)=>{
  if(!host()||!d.open||station.game.id!==g.id||station.game.final||!side&&station.binding)throw Error('Reopen the roster on the lead.');
  const now=station.game;
  const names=[station.names?.[0]||{},station.names?.[1]||{}];
  const credited=new Set(now.events.filter(e=>!e.void&&e.side===side).flatMap(e=>e.five||[e.player]));
  for(const n of credited)if(names[side][n]&&players[n]&&players[n]!==names[side][n]){
   warnings.textContent='Check #'+n+'. This player already has recorded plays under another name.';return;
  }
  names[side]={...Object.fromEntries(Object.entries(names[side]).filter(([n])=>credited.has(n))),...players};
  const game=liveSettings(now,side?{visitors:numbers}:{roster:numbers});
  await save({...station,names,game});
  for(const peer of peers.values())if(peer.authorized)peer.shared=false;
  d.close();message=numbers.length+' players loaded for '+(side?game.opponent:game.team)+'.';
  await sync();render();
 }});
 button(row(d),'Cancel',()=>d.close());
}
async function change(g,patch){
 if(!host()||station.game!==g)throw Error('Game changed. Check both iPads and try again.');
 if(patch.ball&&g.pendingTags?.length&&patch.ball.side!==g.pendingTags[0].side)patch.pendingTags=[];
 if(patch.ball&&g.manualSide!=null)patch.manualSide=patch.ball.side;
 const updated=liveSettings(g,patch);
 checkNotes(updated);
 await save({...station,game:updated});
 if(patch.ball){side=ball(station.game).side;player='';reselect='';}
 await sync();render();
}
const live=gameDay({playerName,owns,photos:()=>portraits,leadRoster,add,button,row,sheet,record,current:()=>station?.game,change});
const coach=coaching({add,row,field,button,sheet,change,job,id,current:()=>station?.game,season,refresh:render});
function season({binding,game}){
 const d=sheet(game.team+' · Season reports');
 const games=binding.finals||[];
 if(games.length){
  const total=games.reduce((a,x)=>[a[0]+x.us,a[1]+x.them,a[2]+Number(x.us>x.them),a[3]+Number(x.us<x.them)],[0,0,0,0]);
  const ties=games.length-total[2]-total[3];
  add(d,'strong',total[2]+'–'+total[3]+(ties?'–'+ties:'')+' · '+games.length+' saved final'+(games.length===1?'':'s'));
  add(d,'p','Per game · '+(total[0]/games.length).toFixed(1)+' scored · '+(total[1]/games.length).toFixed(1)+' allowed');
  add(d,'small','Up to 100 team finals saved at setup. Current game excluded.');
  const ordered=[...games].sort((a,b)=>b.day.localeCompare(a.day));
  for(const [label,sample] of [['Last five',ordered.slice(0,5)],['Against '+game.opponent,ordered.filter(x=>x.opponent.trim().toLowerCase()===game.opponent.trim().toLowerCase())]]){
   if(!sample.length)continue;
   const won=sample.filter(x=>x.us>x.them).length,lost=sample.filter(x=>x.us<x.them).length;
   add(d,'p',label+' · '+won+' wins · '+lost+' losses'+(won+lost<sample.length?' · '+(sample.length-won-lost)+' ties':'')+' · '+(sample.reduce((a,x)=>a+x.us,0)/sample.length).toFixed(1)+' scored per game','record38');
  }
  if(ordered.length>=2){
   const compare=add(d,'details',null,'splits35');
   add(compare,'summary','Scoring trends');
   for(const [label,sample] of [['Most recent five',ordered.slice(0,5)],['Previous five',ordered.slice(5,10)],['Decided by 5 or fewer',ordered.filter(x=>Math.abs(x.us-x.them)<=5)]]){
    if(!sample.length)continue;
    const average=k=>(sample.reduce((sum,x)=>sum+x[k],0)/sample.length).toFixed(1);
    add(compare,'p',label+' ('+sample.length+') · '+average('us')+' scored · '+average('them')+' allowed per game','record38');
   }
  }
  const history=add(d,'details',null,'splits35');
  add(history,'summary','Scores by game');
  for(const x of games)add(history,'p',x.day+' · '+x.opponent+' · '+x.us+'–'+x.them);
 }else add(d,'p','No previous scores saved with this game.');
 add(d,'p','Connect to the internet and sign in to this program for full season reports, player profiles and shot charts.');
 button(row(d),'Open season analytics',async()=>{try{await native('season',JSON.stringify({program:binding.program,team:game.team}));d.close();}catch{add(d,'p','Connect to the internet and open this team in Program first.','notice');}},'primary');
 button(row(d),'Close',()=>d.close());
}
const desk=reviewTools({add,row,button,sheet,live,leadRoster,native,crewPhotos:()=>portraits,navigate:()=>{view='Shot chart';render();}});
function lineup(g,floor){
 const d=sheet('Set our five'),picked=new Set(floor),numbers=new Set([...g.roster,...g.events.flatMap(e=>e.five||[]),...floor]);
 const hint=add(d,'p','');
 const original=new Set(floor);
 const grid=row(d,'row jerseys'),bar=row(d),extra=field(bar,'Add jersey','',true);
 extra.maxLength=3;
 button(bar,'Add',()=>{
  if(!/^\d{1,3}$/.test(extra.value)){hint.textContent='Enter a jersey number using up to three digits.';return;}
  numbers.add(extra.value);
  if(picked.size<5)picked.add(extra.value);
  extra.value='';draw();
 });
 const buttons=row(d);
 button(buttons,'Cancel',()=>d.close());
 const ok=button(buttons,'Confirm five',async()=>{
  d.close();await record({kind:'sub',five:[...picked]},g);
 },'primary');
 function draw(){
  hint.textContent=picked.size===5?'To substitute, tap the player coming out, then the player going in.':'Choose '+(5-picked.size)+' more. Highlighted jerseys are on the floor.';
  if(original.size===5){
   const label=n=>['#'+n,playerName(0,n)].filter(Boolean).join(' ');
   const off=[...original].filter(n=>!picked.has(n)),on=[...picked].filter(n=>!original.has(n));
   if(off.length)hint.textContent='Out · '+off.map(label).join(', ')+'   /   In · '+(on.map(label).join(', ')||'Choose a player');
  }
  grid.replaceChildren();
  for(const n of numbers){
   const pick=button(grid,'#'+n,()=>{if(picked.has(n))picked.delete(n);else if(picked.size<5)picked.add(n);draw();});
   live.jersey(pick,station,n);
   pick.setAttribute('aria-pressed',String(picked.has(n)));
  }
  ok.disabled=picked.size!==5;ok.textContent=ok.disabled?picked.size+' of 5 selected':'Confirm five';
 }
 draw();
}
let keysFor=null;
const shortcuts={'2':'Make 2 PT','3':'Make 3 PT',j:'Miss 2 PT',k:'Miss 3 PT',t:'Turnovers'};
document.addEventListener('keydown',e=>{
 if(!keysFor||keysFor!==station?.game?.id||!station.quick||view!=='Entry'||e.repeat||e.isComposing||e.metaKey||e.altKey||e.ctrlKey||e.shiftKey||
    document.querySelector('dialog[open]')||e.target.closest?.('input,textarea,select,[contenteditable]'))return;
 const name=shortcuts[e.key.toLowerCase()];
 if(!name)return;
 const action=[...main.querySelectorAll('section .grid button')].find(b=>b.textContent===name);
 if(action&&!action.disabled){e.preventDefault();action.click();}
});
let lastTap='',lastTime=0;
import {reboundRequest,reboundPanel} from '../../foundation/rebound-prompt.js';
let dismissedMiss='';
function leadRoster(){return station.test?station.paused?.find(s=>s.game.id===station.source)?.binding:station.binding;}
function floorCards(root,state){
 const faces=leadRoster()?.faces||portraits;
 const cards=row(root,'floor35');
 for(const n of state.teams[0].five){
  const item=button(cards,'',()=>desk.profile(station.game,state,0,n));item.setAttribute('aria-label','Player profile #'+n);
  live.image(item,faces[n]);add(item,'strong','#'+n);
  const label=playerName(0,n);
  if(label)add(item,'small',label);
  const stats=state.teams[0].players.get(n);
  add(item,'small',(stats?.pts||0)+' pts · '+(stats?.foul||0)+' fouls');
 }
}
function openTimeout(){
 const gameId=station.game.id,d=sheet('Timeout view');
 d.classList.add('timeout40');
 const top=row(d,'row scope40'),body=add(d,'div');
 let period=false,metric='margin';
 const all=button(top,'Whole game',()=>{period=false;draw();});
 const part=button(top,'This period',()=>{period=true;draw();});
 button(top,'Close',()=>d.close(),'primary');
 function draw(){
  if(!d.open)return;
  if(!station?.game||station.game.id!==gameId||station.released||blocked){d.close();return;}
  const g=station.game;
  all.setAttribute('aria-pressed',String(!period));
  part.setAttribute('aria-pressed',String(period));
  part.textContent='Period '+g.period+' only';
  body.replaceChildren();
  if(station.pending.length||!matchedNow())add(body,'p','Showing confirmed plays on this iPad. Check sync before comparing totals.','notice');
  timeoutView(body,g,board(g),period,metric,{add,playerName});
  const group=body.querySelector('.group40'),controls=row(body,'row metrics40');
  body.insertBefore(controls,group);
  const heading=add(body,'h3','Our best five');
  controls.before(heading);
  for(const [key,label] of [['margin','Scoring margin'],['offense','Offense'],['defense','Defense'],['rebounds','Rebounds']]){
   button(controls,label,()=>{metric=key;draw();}).setAttribute('aria-pressed',String(metric===key));
  }
  add(body,'small','Confirmed plays only. Lineups use recorded substitutions. Offense and defense compare points per field goal attempt.','fine40');
 }
 d.refreshTimeout=draw;draw();
}
function classic(){
 return !guided()&&host()&&owns('fg')&&!station.quick;
}
function layoutSwitch(root){
 if(guided()||!host()||!owns('fg'))return;
 button(root,classic()?'Quick Entry':'Classic GameDay',async()=>{
  await save({...station,quick:classic()});
  side=ball(station.game).side??side;player=reselect='';render();
 });
}
function classicPanel(root,g,state,floor){
 let team=ball(g).side;
 function withBall(next){
  if(team!=null)return next();
  const d=sheet('Who has the ball?');
  for(const [i,name] of [g.team,g.opponent].entries())button(row(d),name,async()=>{
   d.close();
   if(station.game!==g)throw Error('Possession changed. Try again.');
   team=i;
   await save({...station,game:liveSettings(g,{ball:{key:ball(g).key,side:i}})});
   g=station.game;side=i;player='';await sync();render();
   return next();
  },i?'':'primary');
  button(row(d),'Cancel',()=>d.close());
 }
 const tools=row(root,'row tools35');
 button(tools,'Quick stats',()=>quickStats(g,station.binding?.brief?.goals||g.localGoals,{sheet,row,add,button,playerName}));
 layoutSwitch(tools);
 button(tools,'Fast shots',async()=>{
  if(station.game.id!==g.id)return;
  await save({...station,fastShots:!station.fastShots});render();
 }).setAttribute('aria-pressed',String(!!station.fastShots));
 const goals=station.binding?.brief?.goals||g.localGoals;
 const notes=coach.notices(g,goals);
 button(tools,'Alerts'+(notes.length?' · '+notes.length:''),()=>{
  const d=sheet('Game alerts');
  coach.inbox(d,g,goals);
  button(row(d),'Close',()=>d.close());
 });
 button(tools,'Help',()=>{
  const d=sheet('Track a possession');
  add(d,'p','Choose Offense when your team has the ball. Choose Defense when the opponent has it. Switch sides corrects the team with the ball.');
  add(d,'p','Tap Make or Miss, then tap the court or choose 2 PT or 3 PT. Tap a jersey or Team only to save. Use Free throws for a trip to the line and Quick Entry for individual stats.');
  add(d,'p','Fast shots turns on four make and miss buttons. Tap a result, then the shooter. Use Add location on the last play if needed. Tap Fast shots again to return to the court. Timeout view compares both teams without recording a timeout.');
  add(d,'p','The arrows track the next alternating possession separately.');
  button(row(d),'Close',()=>d.close());
 });
 function result(title,plays){
  if(team==null)return;
  const d=sheet((team?g.opponent:g.team)+' · '+title);
  if(plays.length>1)d.classList.add('shot37');
  const options=row(d),hint=add(d,'p'),picks=row(d,'row jerseys');
  let choice;
   async function savePlay(n){
    if(!d.open)return;
    d.close();
    if(station.game.id!==g.id||ball(station.game).key!==ball(g).key||ball(station.game).side!==team)throw Error('Possession changed. Check the play log before adding this stat.');
    await record({...choice,side:team,player:n},g);
   }
  function select(play){
   d.querySelector('[data-confirm]')?.remove();
   d.querySelector('.drag-list37')?.remove();
   choice=play;
   d.querySelector('.map35')?.remove();
   for(const [i,b] of [...options.children].entries())b.setAttribute('aria-pressed',String(plays[i].value===choice.value));
   hint.textContent=(play.spot?play.value+' PT · ':'')+'Who gets the stat? Tap once to save.';
   picks.replaceChildren();
   const numbers=team?visitors(g):floor.length?floor:g.roster;
   for(const n of numbers){
    const pick=button(picks,'#'+n,()=>savePlay(n));
    live.jersey(pick,station,n,team);
   }
   button(picks,'Team only',()=>savePlay(''));
   button(picks,'Other jersey',()=>{
    const box=sheet('Credit '+title+' · '+(team?g.opponent:g.team)),number=field(box,'Jersey number','',true);
    number.maxLength=3;
    const error=add(box,'p');
    button(row(box),'Save stat',async()=>{
     if(!/^\d{1,3}$/.test(number.value)){error.textContent='Enter a jersey number.';return;}
     box.close();
     if(station.game.id!==g.id||ball(station.game).key!==ball(g).key||ball(station.game).side!==team)throw Error('Possession changed. Check the play log.');
     await record({...choice,side:team,player:number.value},g);
    },'primary');
    button(row(box),'Cancel',()=>box.close());
   });
  }
  if(plays.length>1){
   hint.textContent='Choose the shot value.';
   if(owns('spot')){
    hint.textContent='Tap the court to record a location, or choose a value above to skip it.';
    const lineup=row(d,'row jerseys drag-list37');
    const surface=add(d,'div',null,'map35 pick');
    const choices=team?visitors(g):floor.length?floor:g.roster;
    let picked;
    if(choices.length)hint.textContent='Drag a player onto the court, or tap a spot and choose a jersey. Choose 2 PT or 3 PT to skip location.';
    function place(spot,value,n=picked){
     const play={...plays[0],value,spot};
     if(n===undefined){select(play);return;}
     if(Math.abs(signedDistance(spot))>8){choice=play;job(()=>savePlay(n));return;}
     select(play);
     hint.textContent='Close to the arc · '+(n?'#'+n:'Team only')+' · '+value+' PT · Tap Save to confirm or tap another jersey.';
     const save=button(options,'Save '+title+' · '+(n?'#'+n:'Team only'),()=>savePlay(n),'primary');
     save.dataset.confirm='true';
    }
    function tile(n){
     const b=button(lineup,'#'+n,()=>{
      picked=picked===n?undefined:n;
      for(const child of lineup.children)child.setAttribute('aria-pressed',String(child===b&&picked!==undefined));
     });
     live.jersey(b,station,n,team);
     draggable(b,surface,(spot,value)=>place(spot,value,n));
    }
    choices.forEach(tile);
    const extra=team?[]:g.roster.filter(n=>!choices.includes(n));
    if(extra.length){
     const more=button(lineup,'Show full roster',()=>{
      more.remove();extra.forEach(tile);
      hint.textContent='Full roster · Check the five on court after saving.';
     });
    }
    surface.innerHTML=court([]);
    let point;
    const dot=add(surface,'i');
    function locate(e){
     point=shotPoint(surface.getBoundingClientRect(),e.clientX,e.clientY);
     point.x=Math.min(500,Math.max(0,point.x));point.y=Math.min(420,Math.max(0,point.y));
     dot.style.cssText='display:block;left:'+point.x/5+'%;top:'+point.y/4.2+'%';
    }
    // Avoid a synthetic tap landing on a jersey when the court disappears on release.
    surface.addEventListener("touchstart",e=>e.preventDefault(),{passive:false});
    surface.onpointerdown=e=>{if(e.isPrimary){surface.setPointerCapture(e.pointerId);locate(e);}};
    surface.onpointermove=e=>{if(surface.hasPointerCapture(e.pointerId))locate(e);};
    surface.onpointercancel=()=>{dot.style.display='none';};
    surface.onpointerup=e=>{
     if(!surface.hasPointerCapture(e.pointerId))return;
     locate(e);
     place(point,shotValue(point));
    };
   }
   for(const play of plays)button(options,play.value+' PT',()=>select(choice?.spot?{...play,spot:choice.spot}:play));
  }else select(plays[0]);
  button(row(d),'Cancel',()=>d.close());
 }
 const actions=row(root,'grid classic35');
 const key=(label,plays,style)=>{if(owns(plays[0].kind))button(actions,label,()=>withBall(()=>result(label,plays)),style);};
 if(station.fastShots){
  actions.classList.add('fast40');
  for(const value of [2,3])for(const made of [true,false])
   key((made?'Make ':'Miss ')+value+' PT',[{kind:'fg',made,value}],made?'make':'miss');
 }else for(const made of [true,false])key(made?'Make':'Miss',[2,3].map(value=>({kind:'fg',made,value})),made?'make':'miss');
 key('1 pt',[{kind:'ft',made:true,value:1}],'free35');
 key('Turnover',[{kind:'to'}],'danger35');
 const extra=row(root,'row secondary35');
 if(station.fastShots)for(const b of [...actions.children].slice(4))extra.append(b);
 if(owns('ft')){
  function trip(shooting,previous,foul=false){
   freeThrows({station,team:shooting,previous,foul,floor,add,row,button,sheet,live,commit:async plays=>{
    const now=station.game;
    if(!host()||now.id!==g.id||now.plan!==g.plan||now.period!==g.period||now.line!==g.line||foul&&now.rev!==g.rev||
       ball(now).key!==ball(g).key||ball(now).side!==ball(g).side||
       now.events.findLast(e=>!e.void&&e.kind==='ft')!==g.events.findLast(e=>!e.void&&e.kind==='ft'))
     throw Error('Play changed. Check the log before adding free throws.');
    let game=now;
    for(const play of plays)game=apply(game,request(game,id(),play));
    const last=game.events.at(-1);
    // Only the last attempt ends a trip. Undo or a correction replays possession.
    last.endTrip=true;
    await save({...station,game});
    side=ball(game).side;player='';message='';await sync();render();
   }});
  }
  button(extra,'Free throws',()=>withBall(()=>trip(team)));
  if(owns('foul'))button(extra,'Foul → FTs',()=>withBall(()=>trip(team,null,true)));
  const basket=g.events.findLast(e=>!e.void&&!e.technical&&['fg','ft','period','to','oreb','dreb','stl'].includes(e.kind));
  if(basket?.kind==='fg'&&basket.made)button(extra,'And-one · '+(basket.side?g.opponent:g.team),()=>trip(basket.side,basket));
 }
 if(owns('ft'))button(extra,'Miss FT',()=>withBall(()=>result('Miss FT',[{kind:'ft',value:1}])));
 if(owns('foul'))for(const i of [0,1])button(extra,(i?g.opponent:g.team)+' foul',()=>{
  const d=sheet((i?g.opponent:g.team)+' · Personal foul'),bar=row(d,'row jerseys');
  for(const n of [...(i?visitors(g):floor.length?floor:g.roster),'']){
   const b=button(bar,n?'#'+n:'Team only',async()=>{d.close();await record({side:i,kind:'foul',player:n},g);});
   if(n)live.jersey(b,station,n,i);
  }
  button(row(d),'Cancel',()=>d.close());
 });
 if(owns('paint'))button(extra,'Paint touch',()=>withBall(()=>result('Paint touch',[{kind:'paint'}])));
 if(owns('spot'))button(extra,'Map shot',()=>withBall(()=>live.chart(g,team,'',null,station)),'mapAction36');
 if(floor.length){
  const strip=row(root,'row courtFive35');
  add(strip,'strong','Our five');
  if(owns('sub'))button(strip,'Change five',()=>lineup(g,floor));
  floorCards(root,state);
 }else if(owns('sub')){
  button(row(root),'Set our starting five',()=>lineup(g,floor),'primary');
  if(Object.values(leadRoster()?.faces||{}).some(Boolean)){
   const cards=row(root,'row jerseys');
   for(const n of g.roster){
    const pick=button(cards,'#'+n,()=>lineup(g,[n]));
    live.jersey(pick,station,n);
   }
  }
 }
}
function entry(root,g,state){
 const floor=[...state.teams[0].five];
 if(!classic()&&owns('sub')&&station.pending.some(p=>p.play.kind==='sub'))add(root,'p','Lineup waiting for the lead. Check the play log before another substitution.','notice');
 else if(!classic()&&owns('sub'))button(row(root),floor.length?'Change five · '+floor.map(n=>'#'+n).join('  '):'Set our starting five',()=>lineup(g,floor));
 if(owns('spot')){
  const waiting=g.events.filter(e=>e.kind==='fg'&&!e.void&&!e.spot&&!station.pending.some(r=>r.play.shot===e.id));
  const shot=waiting.at(-1);
  if(shot&&!owns('fg')){
   button(row(root),'Map last shot · '+describe(shot),()=>live.chart(g,shot.side,shot.player,shot),'primary');
  }
 }
 if(!Object.keys(duties).some(owns)){
  if(owns('sub')){
   add(root,'h2','On the floor');
   floorCards(root,state);
   add(root,'p','Tap '+(floor.length?'Change five to substitute.':'Set our starting five to begin.'));
  }
  if(owns('spot'))add(root,'p','Shots appear here after the scorer records them. Open Play log to map an earlier shot.');
  return;
 }
 const pendingBoard=()=>station.pending?.some(r=>['fg','ft','oreb','dreb','to'].includes(r.play.kind));
 const waitingMiss=reboundRequest(state,()=>true,dismissedMiss);
 const prompt=!pendingBoard()&&!waitingMiss?.shot.technical&&reboundRequest(state,owns,dismissedMiss);
 if(prompt){
  const box=reboundPanel({root,request:prompt,names:[g.team,g.opponent],five:new Set(),button,add,
  skip(){dismissedMiss=prompt.shot.id;render();},
  async record(c,n){
   if(pendingBoard()||dismissedMiss===prompt.shot.id)return;
   await saveBoard(c,n);
  }});
  const teamButtons=box.querySelectorAll(':scope > div:first-of-type button');
  prompt.choices.forEach((c,i)=>{
   teamButtons[i].setAttribute('aria-label',teamButtons[i].textContent);
   add(teamButtons[i],'small','Team only');
  });
  const missed=playerName(prompt.shot.side,prompt.shot.player);
  if(missed)box.querySelector('span').textContent=box.querySelector('span').textContent.replace(' missed',()=> ' '+missed+' missed');
  for(const choice of prompt.choices){
   const numbers=choice.side?visitors(g):floor.length?floor:g.roster;
   if(!numbers.length)continue;
   const group=add(box,'details');
   add(group,'summary',(choice.side?g.opponent:g.team)+' · '+(choice.kind==='oreb'?'Offensive':'Defensive')+' rebound');
   group.open=!choice.side||prompt.choices.length===1;
   const picks=row(group,'row jerseys rebound39');
   for(const n of numbers){
    const label=(choice.side?'Opponent rebound #':'Rebound #')+n;
    const b=button(picks,'#'+n,async()=>{
     if(pendingBoard()||dismissedMiss===prompt.shot.id)return;
     await saveBoard(choice,n);
    });
    live.jersey(b,station,n,choice.side);b.setAttribute('aria-label',label);
   }
  }
 }
 async function saveBoard(c,n){
  await record({...c,player:n,miss:prompt.shot.id},g);
  side=c.side;reselect='';render();
 }
 if(!COURT_REHEARSAL&&!prompt&&!pendingBoard()&&waitingMiss&&!waitingMiss.shot.technical)
  add(root,'div',[...new Set(['oreb','dreb'].map(k=>seatName(owner(g,k))))].join(' / ')+' · Rebound assignment','other35');
 if(!guided()&&owns('ft')){
  const area=row(root,'row special38');
  button(area,'Technical foul',()=>{
   const d=sheet('Technical free throw');
   add(d,'p','Choose the shooting team. A technical free throw counts in the score and free throw totals. It keeps the current possession and adds no personal foul.');
   for(const [i,name] of [g.team,g.opponent].entries())button(row(d),name,()=>{
    const pick=sheet(name+' · Technical free throw'),list=row(pick,'row jerseys');
    for(const n of ['',...(i?visitors(g):g.roster)]){
     const b=button(list,n?'#'+n:'Team only',()=>{
      const confirm=sheet(name+' · '+(n?'#'+n:'Team only'));
      for(const made of [true,false])button(row(confirm),made?'Technical FT made':'Technical FT missed',async()=>{
       if(!confirm.open)return;
       confirm.close();await record({kind:'ft',side:i,player:n,value:1,made,technical:true},g);
      },made?'make':'miss');
      button(row(confirm),'Cancel',()=>confirm.close());
     });
     if(n)live.jersey(b,station,n,i);
    }
    button(row(pick),'Cancel',()=>pick.close());
   });
   button(row(d),'Cancel',()=>d.close());
  });
 }
 if(classic()){
  classicPanel(root,g,state,floor);
  const special=root.querySelector('.special38 button');
  if(special)root.querySelector('.secondary35').append(special);
  return;
 }
 const teams=row(root,'row sides35');
 [g.team,g.opponent].forEach((name,i)=>{
  button(teams,name,()=>{side=i;player='';render();}).setAttribute('aria-pressed',String(side===i));
 });
 if(reselect)add(root,'div',reselect,'notice');
 const jerseys=row(root,'row jerseys');
 button(jerseys,'Team only',()=>{reselect=player='';render();}).setAttribute('aria-pressed',String(!player&&!reselect));
 const seen=side?visitors(g):[];
 for(const n of side?seen:floor.length?floor:g.roster){
  const pick=button(jerseys,'#'+n,()=>{player=n;reselect='';render();});
  live.jersey(pick,station,n,side);
  pick.setAttribute('aria-pressed',String(n===player));
  const fouls=state.teams[side].players.get(n)?.foul||0;
  if(fouls>=4){
   pick.dataset.fouls=fouls;
   pick.setAttribute('aria-label','#'+n);
   pick.title=fouls+' personal fouls this game';
  }
 }
 button(jerseys,player?'Jersey #'+player:'Other jersey',()=>{
  const d=sheet('Jersey number'),n=field(d,'Player','',true);n.maxLength=3;
  const error=add(d,'div');error.setAttribute('role','alert');
  button(row(d),'Select',()=>{if(/^\d{1,3}$/.test(n.value)){player=n.value;reselect="";d.close();render();}
   else {error.textContent='Enter a jersey number using 1 to 3 digits.';n.focus();}
  });
  button(row(d),'Cancel',()=>d.close());
 });
 const who=playerName(side,player);
 if(!g.events.some(e=>!e.void&&editable(e)))add(root,'p','Tap a team, then a jersey, then the stat. Team only leaves the player blank.','first-tip');
 const off=player&&!side&&floor.length===5&&!floor.includes(player);
 const stats=state.teams[side].players.get(player);
 const credit=add(root,'h2',reselect?'Choose who gets the stat':'Credit to '+(side?g.opponent:g.team)+(player?' · #'+player+(who?' '+who:''):' · Team only'));
 if(player){
  add(credit,'small','  ·  '+(stats?.pts||0)+' points  ·  '+(stats?.foul||0)+' fouls');
  if(off)add(root,'div','#'+player+' is outside the recorded five. Check Change five on the lead iPad.','notice');
 }
 if(!guided()){
  credit.className='credit35';
  layoutSwitch(credit);
  if(host()&&station.quick&&owns('fg')){
   button(credit,keysFor===g.id?'Keys on':'Enable keys',()=>{keysFor=keysFor===g.id?null:g.id;render();}).setAttribute('aria-pressed',String(keysFor===g.id));
   if(keysFor===g.id)add(root,'small','Selected team and jersey · 2 / 3 make · J / K miss 2 / 3'+(owns('to')?' · T turnover':''));
  }
  const canShoot=owns('fg')&&(!g.crew||owns('spot'))&&!reselect;
  if(canShoot)button(credit,'Map shot',()=>live.chart(g,side,player,null,station),'mapAction36');
 }
 const grid=row(root,'grid');
 function stat(label,play){
  const selected={...play,side,player};
  const saveStat=async()=>{
   if(reselect)throw Error(reselect);
   const key=JSON.stringify({...play,side:selected.side});
   if(!selected.player&&lastTap===key&&performance.now()-lastTime<400)return;
   lastTap=key;lastTime=performance.now();
   await record(selected,g);
  };
  button(grid,label,()=>off?decision('Check jersey #'+selected.player,describe(selected)+' · Outside the recorded five. Cancel to change the lineup.','Credit #'+selected.player,saveStat):saveStat(),play.made?'make':play.kind==='to'?'danger35':play.kind==='fg'||play.kind==='ft'?'miss':'').disabled=!!reselect;
 }
 for(const [kind,title] of Object.entries(duties)){
  if(!owns(kind))continue;
  if(['fg','ft'].includes(kind))for(const value of kind==='fg'?[2,3]:[1])for(const made of [true,false])
   stat((made?'Make ':'Miss ')+(value===1?'FT':value+' PT'),{kind,value,made});
  else stat(title,{kind});
 }

}
function correctPlay(g,e){
 editPlay({panel:document.body,add,event:e,state:board(g),names:[g.team,g.opponent],describe:statName,uid:'lead',
  tap:(root,label,fn,cls)=>{
   const b=button(root,label,fn,cls);
   if(/^#\d+$/.test(label))live.jersey(b,station,label.slice(1),Number(root.closest('dialog')?.querySelector('select')?.value||0));
   return b;
  },
  save:async patch=>{
   if(!host()||station.game.id!==g.id)throw Error('Game changed');
   await save({...station,game:repair(station.game,e,patch)});
   await sync();render();
  }});
}
function removePlay(e){
 decision('Remove this play?',describe(e),'Undo play',async()=>{
  await save({...station,game:undo(station.game,e.id)});await sync();render();
 });
}
function log(root,g){
 const latest=g.events.findLast(e=>!e.void);
 if(!latest&&!g.events.length){add(root,'p','Plays will appear here as you record them.');return;}
 const filters={'All plays':()=>true,'Shots':e=>!e.void&&['fg','ft'].includes(e.kind),'Fouls':e=>!e.void&&e.kind==='foul','This period':e=>e.period===g.period,
  'Unmapped':e=>!e.void&&e.kind==='fg'&&!e.spot,'Technical FTs':e=>!e.void&&e.technical,'No jersey':e=>editable(e)&&!e.player,'Corrections':e=>e.void||e.edits?.length};
 const bar=row(root);
 for(const name of Object.keys(filters))button(bar,name,()=>{logFilter=name;render();}).setAttribute('aria-pressed',String(logFilter===name));
 const plays=g.events.filter(filters[logFilter]);
 if(logFilter==='No jersey'&&plays.length)add(root,'p','These plays already count for the team. '+(host()&&!g.final?'Tap Correct to add a jersey.':'Only the lead can correct a live play.'));
 if(!plays.length)add(root,'p',logFilter==='No jersey'?'Every recorded stat has a player.':'No plays in this view.');
 for(const e of plays.reverse()){
  const line=row(root,'log'),info=add(line,'div');
  add(info,'strong','P'+e.period+' · '+describe(e)+(e.void?' · Removed':''));
  const name=playerName(e.side,e.player);
  if(name)add(info,'small',name);
  const tags=(g.notes||[]).filter(n=>n.kind==='tag'&&n.play===e.id&&activeTag(n,e));
  if(tags.length)add(info,'small',tags.map(n=>n.label).join(' · '));
  if(!station.released&&station.ready!==g.rev&&owns('spot')&&e.kind==='fg'&&!e.void&&!e.spot&&!g.final&&!station.pending.some(r=>r.play.shot===e.id))
   button(line,'Add location',()=>live.chart(g,e.side,e.player,e));
  if(e.edits?.length){
   const history=add(info,'details');
   add(history,'summary','Previous credit');
   for(const old of e.edits)add(history,'p',describe({...e,...old}));
  }
  if(host()&&!g.final&&!e.void&&e.kind!=='period'&&(e.kind!=='sub'||latest===e)){
   const buttons=row(line,'log-actions');
   if(editable(e))button(buttons,'Correct',()=>correctPlay(g,e));
   button(buttons,'Undo',()=>removePlay(e));
  }
 }
}
function review(root,g,state){
 const gaps=(g.marks||[]).filter(m=>m.kind==='gap');
 for(const m of gaps)add(root,'div','P'+m.period+' · Tracking gap · '+(m.label||'Check the scorebook')+' · Review in Coach → Possessions & adjustments.','notice');
 const audit=gameCheck(state,{});
 const grid=row(root,'period-grid');
 for(const [i,s] of audit.sides.entries()){
  const box=add(grid,'div');
  add(box,'strong',(i?g.opponent:g.team)+' · '+s.score);
  add(box,'div',s.periods.map((n,j)=>'P'+(j+1)+'  '+n).join('  /  '));
 }
 for(const text of [...audit.issues,...audit.notes])add(root,'div',text,'notice');
 if(!g.final&&host()&&(audit.notes.length||audit.issues.length)){
  const missing=state.log.some(e=>editable(e)&&!e.player);
  const bar=row(root);
  if(missing)button(bar,'Find missing jerseys',()=>{activeSheet?.close();logFilter='No jersey';view='Play log';render();});
  button(bar,'Review plays',()=>{activeSheet?.close();logFilter='All plays';view='Play log';render();});
 }
 return audit;
}
function checkPaper(d,g,expected,action,blocked=false){
 const box=add(d,'details',null,'paper');
 action.parentNode.before(box);
 const title=add(box,'summary','Compare with paper scorebook');
 add(box,'p','Optional · Enter the running score for both teams. Clear both boxes to skip. This never changes a play.');
 const fields=row(box,'period-grid');
 const names=[g.team,g.opponent];
 const result=add(box,'strong');
 result.setAttribute('role','status');
 const inputs=names.map(name=>{
  const input=field(fields,name+' points','',true);
  input.maxLength=3;
  input.oninput=()=>{
   const check=paperCheck(inputs.map(n=>n.value.trim()),expected,names);
   result.textContent=check.text;result.className=check.ok?'':'notice';
   title.textContent=check.ok?'Compare with paper scorebook':'Review the two scores or clear both';
   action.disabled=blocked||!check.ok;
  };
  return input;
 });
}
function endPeriod(g,state){
 const d=sheet('End period '+g.period+'?');
 const values=state.teams.map(t=>t.total.pts);
 const grid=row(d,'period-grid');
 [g.team,g.opponent].forEach((name,i)=>{
  const tile=add(grid,'div');
  add(tile,'strong',name+' · '+values[i]+' total');
  add(tile,'div',(state.teams[i].periods[g.period]||0)+' this period');
 });
 add(d,'p','Check the score. Plays recorded next will count in period '+(g.period+1)+'.');
 const bar=row(d);
 button(bar,'Cancel',()=>d.close());
 const start=button(bar,'Start period '+(g.period+1),async()=>{
  d.close();
  if(!matchedNow()||station.game.rev!==g.rev)throw Error('Score or sync changed. Check all iPads again.');
  await record({kind:'period'},g);
 },'primary');
 checkPaper(d,g,values,start);
}
function finalReview(g,state){
 const d=sheet('Confirm final score');
 const audit=review(d,g,state);
 if(audit.sides[0].score===audit.sides[1].score)add(d,'p','Tie game. Go back and start the next period if you need overtime.','notice');
 add(d,'p',COURT_REHEARSAL?'Check the score. This ends the sample game only.':solo()?'Compare the score with the official book. Saving ends this game.':'Compare both teams with the official book. Saving closes scoring on all iPads.');
 const bar=row(d);
 button(bar,'Back',()=>d.close());
 const finish=button(bar,'Save final',async()=>{
  d.close();
  if(!canFinish(station.game,matchedNow(),COURT_REHEARSAL?ack:confirmations(station.game,peers))||station.game.rev!==g.rev)throw Error('Check all iPads again.');
  await save({...station,game:{...g,rev:g.rev+1,final:true}});await sync();render();
 },'primary');
 finish.disabled=!!audit.issues.length;
 checkPaper(d,g,audit.sides.map(t=>t.score),finish,finish.disabled);
}
function stats(root,g,state){
 if(!guided())add(root,'small','Tap a jersey for period stats and a player shot chart.');
 if(!guided())desk.report(row(root),g,state,host()&&!COURT_REHEARSAL,station.binding?.brief?.goals);
 review(root,g,state);
 state.teams.forEach((t,i)=>{
  add(root,'h2',i?g.opponent:g.team);
  const table=add(row(root,'scroll-box'),'table');
  const missing={...t.total};
  for(const x of t.players.values())for(const key of Object.keys(counters()))missing[key]-=x[key];
  const rows=[['Player',null],['Team',t.total],...[...t.players].sort(([a],[b])=>Number(a)-Number(b)).map(([n,x])=>['#'+n,x])];
  if(Object.values(missing).some(n=>n>0))rows.push(['No jersey',missing]);
  for(const [n,s] of rows){
   const tr=add(table,'tr');
   const cells=s?[n,s.pts,s.oreb+s.dreb,s.ast,s.foul,s.to,s.stl,s.blk,s.fg+'/'+s.fga,s.three+'/'+s.threes,s.ft+'/'+s.fta,s.oreb,s.dreb,...(g.effort?[s.paint,s.deflection,s.charge,s.loose]:[])]:
    [n,'PTS','REB','AST','PF','TO','STL','BLK','FG','3PT','FT','OREB','DREB',...(g.effort?['Paint touches','Deflections','Charges taken','Loose balls']:[])];
   for(const [index,value] of cells.entries()){
    const cell=add(tr,s?'td':'th');
    if(!guided()&&index===0&&n.startsWith('#')){
     const pick=button(cell,n,()=>desk.profile(g,state,i,n.slice(1)),'playerLink38');
     live.jersey(pick,station,n.slice(1),i);
     pick.setAttribute('aria-label','View '+(i?g.opponent:g.team)+' '+n);
    }else cell.textContent=value;
   }
  }
 });
 add(root,'small','Shots show makes / attempts. Team totals include plays without a jersey.');
}
function status(root){
 const g=station.game;
 if(station.test&&station.paused?.length){
  const old=station.paused.find(s=>s.game.id===station.source)||station.paused.at(-1);
  add(root,'strong','Test game · Only on this iPad','notice');
  button(row(root),'Return to '+old.game.opponent,()=>switchPrompt(gameTitle(old),()=>activate(old)));
 }
 if(station.binding){
  const published=station.published===g.rev;
  add(root,'strong',published?(g.final?'Final saved to school':'Saved to school'):schoolNote||'Saved on this iPad · Waiting for school sync',published?'saved':'notice');
 }
 if(!solo()&&!online&&!started&&!(g?.final&&!station.pending.length&&!host()))button(row(root),host()?'Resume hosting':'Reconnect to lead',resume,'primary');
 if(host()&&!solo()&&started){
  const pending=seats(g).filter(n=>!peers.get(n)?.online);
  if(pending.length){
   const boxes=row(root,'seats35');
   if(pending.length===1&&!peers.get(pending[0])?.proof&&!peers.get(pending[0])?.at)boxes.classList.add('invite35');
   for(const n of pending){
    const p=peers.get(n),box=add(boxes,'div');
    add(box,'strong',seatName(n)+' · '+(p?.proof?'Compare numbers':p?.at?'Disconnected':'Join code'));
    add(box,'small',tasks(g,n));
    if(p?.proof){
     const proof=p.proof;
     add(box,'b',proof,'code');
     button(box,'Numbers match',()=>channel(n,'approve',proof),'primary');
     button(box,'Reject',()=>channel(n,'reject'));
    }else if(p?.code&&!p.at)add(box,'b',p.code,'code');
    else button(box,'New code for iPad '+n,async()=>{await openSeat(n);render();});
   }
  }
 }
 if(compare){add(root,'b','Show this number to the lead');add(root,'div',compare,'code');}
 else if(!online&&!host()&&started)add(root,'p','Looking for the lead nearby. Check the code and Local Network access.');
 if(station.pending.length){
  add(root,'strong',station.pending.length+' waiting · Not yet in the score','notice');
  for(const p of station.pending.slice(0,2))add(root,'p',describe(p.play));
  if(station.pending.length>2)button(row(root),'See all waiting plays',syncDetails);
  if(!problem&&online&&received)button(row(root),'Retry waiting plays',async()=>{
   inFlight=null;await sync();render();
  });
  if(problem){
   const p=station.pending[0];
   add(root,'div',problem,'notice');
   button(row(root),'Review first waiting play',()=>decision('Remove from this queue?',describe(p.play)+'. Verify the play with your lead. Record it once with the correct lineup and period if it is missing.','Discard unsent play',async()=>{
    if(station.pending[0]?.id!==p.id)return;
    await save({...station,pending:station.pending.slice(1)});problem='';await sync();render();
   }));
  }
 }
 if(g&&!g.final&&online&&received&&!host()&&matchedNow()){
  const ready=station.ready===g.rev;
  button(row(root,'row period-actions'),ready?'Ready · Resume entry':'Ready for final',async()=>{
   if(station.game.rev!==g.rev||station.pending.length||!matchedNow())return;
   if(ready)return send({type:'resume',game:g.id,rev:g.rev});
   await save({...station,ready:g.rev});await sync();render();
  });
 }
}
async function startSample(g){
 if(!g){
  training=lesson();
  g=create(id(),'Emberbay','Flintvale',['00','0','2','3','4','5','6'],[]);
  if(explore)g.effort=true;
 }
 station={role:'lead',game:g,pending:[],ready:null};
 online=true;side=0;player=message=lastTap='';view='Entry';logFilter='All plays';
 await sync();render();window.scrollTo(0,0);
}
function guide(head,g){
 head.firstChild.textContent='CoachSense  /  Practice only';
 add(head,'span','No school records change');
 button(head,'Restart',()=>decision('Restart practice?','This clears only your sample plays.','Start over',()=>startSample()));
 button(head,explore?'Guided lesson':'Explore GameDay',()=>decision('Start a fresh sample?','Only sample plays will be cleared.',explore?'Start lesson':'Explore',()=>{explore=!explore;return startSample();}));
 if(explore)return;
 const step=training.update(g,view);
 const box=row(main,'guide');box.setAttribute('aria-live','polite');
 if(step.done){
  add(box,'strong','Final · 3–2. You corrected a basket, changed the lineup and checked the score.');
  add(box,'div','In a two-iPad game, wait for Synced on both screens. The manager taps Ready for final before the lead saves.');
  return;
 }
 const info=add(box,'div');
 add(info,'small','STEP '+step.number+' OF '+step.count);
 add(info,'strong',step.prompt);
 if(step.retry){
  add(info,'div','That entry doesn’t match. Retry keeps your earlier steps.');
  button(box,'Retry step',()=>startSample(training.checkpoint),'primary');
 }else if(view!=='Entry'&&step.number<10){
  button(box,'Back to entry',()=>{view='Entry';render();});
 }
 if(step.hint)add(info,'div',step.hint);
 button(box,step.hint?'Hide hint':'Show hint',()=>{training.showHint();render();});
}
// Status receipts, reconnects and new plays rebuild the DOM. Remember disclosure
// state by game, tab and section identity, including reordered Coach cards.
let screen='',opened=new Set();
function showDock(){
 const dock=main.querySelector('.dock44');
 if(dock)dock.hidden=window.scrollY<Math.max(250,window.innerHeight*.55);
}
window.addEventListener('scroll',showDock,{passive:true});
function render(){
 const key=station?.game?.id+'-'+view;
 const identity=d=>d.dataset.card||d.querySelector('summary')?.textContent;
 const scroll=screen===key?[...main.querySelectorAll('.scroll-box')].map(el=>el.scrollLeft):[];
 if(screen===key&&view==='Coach'){
  for(const d of main.querySelectorAll('section details'))if(d.open)opened.add(identity(d));else opened.delete(identity(d));
 }else opened.clear();
 screen=key;
 drawScreen();
 activeSheet?.refreshTimeout?.();
 activeSheet?.refreshCheck?.();
 if(scroll.length)main.querySelectorAll('.scroll-box').forEach((el,i)=>{el.scrollLeft=scroll[i]||0;});
 if(view==='Coach')for(const d of main.querySelectorAll('section details'))if(opened.has(identity(d)))d.open=true;
}
function drawScreen(){
 for(const b of main.querySelectorAll('.drag37'))b.dispatchEvent(new Event('dragcleanup'));
 document.body.classList.toggle('large38',!!station?.large);
 document.body.classList.toggle('contrast38',!!station?.contrast);
 main.replaceChildren();
 main.className=station?.game&&!guided()?'live35':'';
 const head=add(main,'header');add(head,'strong','CoachSense  /  Game Day');
 if(message)add(main,'div',message,'notice');
 if(blocked)return recoveryView();
 if(singleCopy)add(main,'div','Saved on this iPad. Backup copy unavailable. Free up storage before the next play.','notice');
 if(!station){
  const home=row(main,'home');
  const panel=add(home,'section');
  panel.className='launch40';
  const school=add(panel,'div',null,'school44');
  add(school,'small','COACHSENSE   /   BASKETBALL');
  add(school,'h1','GameDay');
  add(school,'p','Choose a scheduled game to save stats to school.');
  button(row(school),'Start or resume game',()=>native('scheduleHome'),'primary');
  add(panel,'h2','Score without a schedule');
  const local=row(panel);
  button(local,'One iPad · Local game',()=>setup(true));
  button(local,'Host local game',setup);
  add(panel,'small','Choose Host local game for 2–8 iPads.');
  add(panel,'p','For nearby iPads, turn on Wi-Fi and Bluetooth and allow Local Network access. No internet needed.');
  add(panel,'h2','Manager · Track assigned stats');
  add(panel,'p','Enter the nine-digit code from the lead iPad.');
  button(row(panel),'Join game',join,'primary');

  add(panel,'small','Only games started from your school schedule sync to school.');
  button(row(panel),'Restore game file',restoreFile);return;
 }
 head.firstChild.textContent=solo()?'GameDay':host()?'Lead iPad':gTitle();
 function gTitle(){return station.game?.crew?'iPad '+seat():'Manager iPad';}
 const g=station.game;
 const matched=COURT_REHEARSAL||matchedNow();
 if(COURT_REHEARSAL)guide(head,g);
 else {
  const waiting=host()&&started&&[...peers.values()].some(p=>!p.online&&!p.at&&p.code);
  const indicator=add(head,'span',waiting?'Waiting to join':solo()?'One iPad':matched?(g&&seats(g).length>1?(host()?'Synced · '+(seats(g).length+1)+' iPads':'Synced with lead'):'Synced · Both iPads'):host()&&[...peers.values()].some(p=>p.online)?'Syncing iPads…':online?'Syncing iPads…':'iPads disconnected',matched?'':'warn');
  indicator.setAttribute('role','status');
  if(g&&!station.released)button(head,'Game check',courtCheck,'checkKey44');
  if(!solo())button(head,'Sync details',syncDetails);
  if(host()){
   if(g&&!g.final&&!station.test)button(head,'Add iPads',editCrew);
   if(view!=='Entry'&&g&&!g.final)button(head,'Resume game',()=>{view='Entry';render();window.scrollTo(0,0);},'make');
   button(head,'My games',gamesHome);
  }
  button(head,'Game options',manage);
 }
 const state=g&&board(g);
 if(g&&!guided())live.score(main,station,state);
 else if(g){
  const scores=row(main,'score');
  for(const i of [0,1]){
   if(i)add(scores,'b',g.final?'FINAL':'Period '+g.period);
   const team=row(scores,'team');add(team,'span',i?g.opponent:g.team);add(team,'strong',state.teams[i].total.pts);
   if(!g.final&&!COURT_REHEARSAL)add(team,'small','Period fouls '+(state.teams[i].fouls[g.period]||0));
  }
 }
 const strip=row(main,'status');if(!COURT_REHEARSAL)status(strip);
 if(!g)return;
 if(station.recovered)add(strip,'small','Restored local copy · No school sync');
 if(station.released){
  add(main,'p','Tracking stopped. Check the play log with the lead. Use Game options to save your copy or rejoin.');
  log(main,g);return;
 }
 if(g.final&&view==='Entry')view='Box score';
 const observer=!host()&&!Object.keys(jobs).some(owns);
 if(observer&&view==='Entry')view='Coach';
 if(!g.final&&host()){
  const bar=row(strip,'row period-actions');
  button(bar,'Next period',()=>endPeriod(g,state)).disabled=!matched||g.period>=30;
  const ok=canFinish(g,matchedNow(),COURT_REHEARSAL?ack:confirmations(station.game,peers));
  if(ok)button(bar,'Finish game',()=>finalReview(g,state),'primary');
  else button(bar,'How to finish',()=>{const d=sheet('Finish together');
   add(d,'p','1. Check that all iPads show Synced and compare the scorebook.');
   add(d,'p','2. Each manager taps Ready for final.');
   add(d,'p','3. Lead taps Finish game, checks each period and saves the final.');
   button(row(d),'Back to game',()=>d.close(),'primary');
  });
 }
 const nav=add(main,'nav');
 for(const name of [...(g.final||observer?[]:['Entry']),'Coach',...(guided()?[]:['Shot chart']),'Box score','Play log'])
  button(nav,name,()=>{logFilter='All plays';view=name;render();window.scrollTo(0,0);}).setAttribute('aria-pressed',String(view===name));
 if(!guided()&&!g.final){
  const b=button(nav,'Timeout view',openTimeout,'timeoutKey40');
  b.setAttribute('aria-haspopup','dialog');
 }
 const panel=add(main,'section');
 if(!guided())panel.dataset.view=view;

 if(view==='Entry'){
  if(!guided()&&host()&&!g.final&&(!g.visitors?.length||!station.binding&&!station.test&&!station.names?.[0])&&!g.events.some(e=>!e.void&&['ft','fg','to'].includes(e.kind))){
   const setup=row(panel,'row setup39');
   if(!g.visitors?.length)button(setup,'Upload opponent roster',()=>uploadRoster(1));
   if(!station.binding&&!station.test&&!station.names?.[0])button(setup,'Upload our roster',()=>uploadRoster(0));
  }
  if(!host()&&station.ready===g.rev)add(panel,'p','Waiting for the lead. Resume entry to record more plays.');
  else {
   entry(panel,g,state);
   if(!guided()&&host()){
    coach.tags(panel,g);
    bench.catchUp(row(panel),g);
    coach.notify(panel,g,station.binding?.brief?.goals||g.localGoals);
   }
   const last=state.log.find(e=>!e.void);
   if(last){
    const line=row(panel,'log');
    add(line,'span',['Last play','P'+last.period,describe(last),playerName(last.side,last.player)].filter(Boolean).join(' · '));
    if(!guided()&&owns('spot')&&owns('fg')&&last.kind==='fg'&&!last.spot&&!station.pending.some(p=>p.play.shot===last.id))
     button(line,'Add location',()=>live.chart(g,last.side,last.player,last));
    if(!guided())live.followUp(line,station,state);
    if(host()&&last.kind!=='period')button(line,'Undo',()=>removePlay(last));
    if(host()&&editable(last))button(line,'Correct',()=>correctPlay(g,last));
    const grid=panel.querySelector('.classic35');
    if(grid){line.classList.add('last40');grid.after(line);}
   }
  }
 }else if(view==='Shot chart'){
  desk.chart(panel,g,state,station,owns('fg')&&owns('spot')&&station.ready!==g.rev&&!station.pending.length);
 }else if(view==='Coach'){
  let splits=panel;
  if(!guided()){
   live.coach(panel,g,state,host());
   coach.board(panel,station,host());
   if(host()&&!COURT_REHEARSAL)button(panel.querySelector('.board-tools'),'Scouting',()=>scout(g));
   button(panel.querySelector('.board-tools'),'Quick stats',()=>quickStats(g,station.binding?.brief?.goals||g.localGoals,{sheet,row,add,button,playerName}));
   desk.report(panel.querySelector('.board-tools'),g,state,host()&&!COURT_REHEARSAL,station.binding?.brief?.goals);
   if(host()&&station.binding?.brief)desk.plan(panel,station.binding.brief,state,g);

   splits=add(panel,'details',null,'splits35');
   add(splits,'summary','Period and game totals');
  }
  if(!guided())bench.review(panel,g,host());
  gameBreak(splits,state,[g.team,g.opponent],add,periodOnly,period=>{periodOnly=period;});
  const faces=leadRoster()?.faces||portraits;
  const floor=[...state.teams[0].five];
  if(floor.some(n=>faces[n]))floorCards(panel,state);
  const rows=sharedFives(state.log);
  if(!rows.length)add(panel,'p','Lead iPad → Entry → Set our starting five. Record shots or rebounds to compare groups.');
  else {
   bestFivePanel(panel,rows,{ui,roster:leadRoster()?.roster||[],five:floor});
   const decorate=()=>{
    for(const group of panel.querySelectorAll('.five-row strong')){
     if(group.querySelector('img'))continue;
     for(const num of group.textContent.match(/\d+/g)||[])live.image(group,faces[num]);
    }
   };
   decorate();panel.addEventListener('click',decorate);
  }
 }
 else if(view==='Box score')stats(panel,g,state);
 else log(panel,g);
 if(!guided()){
  const end=strip.querySelector('.period-actions');
  if(end)main.append(end);
 }
 if(!guided()){
  const dock=row(main,'dock44');
  const label=add(dock,'strong');
  label.textContent=(g.final?'Final':'P'+g.period)+' · '+state.teams.map(t=>t.total.pts).join(' – ');
  button(dock,g.final||observer?'Back to top':'Back to entry',()=>{
   if(!g.final&&!observer){view='Entry';render();}
   window.scrollTo(0,0);
  },'primary');
  button(dock,'Game check',courtCheck);
  showDock();
 }
 if(!COURT_REHEARSAL&&g.final)button(row(panel),'Save game file',exportGame,'primary');
}
function courtCheck(){
 const id=station.game.id,d=sheet('Game check');
 d.classList.add('check44');
 const body=add(d,'div');
 const jump=(bar,text,fn)=>button(bar,text,()=>{
  if(!d.open||station?.game?.id!==id)return;
  d.close();return fn();
 });
 function draw(){
  if(!d.open)return;
  if(blocked||station?.game?.id!==id||station.released){d.close();return;}
  const g=station.game,state=board(g),audit=gameCheck(state,{}),current=matchedNow();
  const x=body.querySelector('.book44')?.scrollLeft||0;
  body.replaceChildren();
  const strip=courtStrip([g.team,g.opponent],audit);
  body.append(strip);strip.scrollLeft=x;
  function item(title,text,warn=false){
   const el=row(body,'item44'+(warn?' attention':''));
   add(el,'b',title);add(el,'div',text);
  }
  const school=station.binding,posted=school&&station.published===g.rev;
  item(singleCopy?'Recovery copy unavailable':posted?'Saved to school':school?'School save pending':host()?'Local game':'Helper iPad',
   singleCopy?'Free up iPad storage. Check your last play.':posted?'This revision is saved on this iPad and at school.':school?'Keep this game. Reconnect and open your school program.':host()?'Export your game file before clearing this iPad.':'The lead handles the final score.',singleCopy||school&&!posted);
  if(host()&&!solo()){
   const missing=seats(g).map(n=>[n,seatStatus(g,peers.get(n))]).filter(([,s])=>s!=='Ready for final');
   item(current?'All iPads synced':'Check connections',missing.length?missing.map(([n,s])=>seatName(n)+' · '+s).join(' / ')+(current&&!g.final?' · Helpers tap Ready for final when done.':''):'Every helper confirmed this revision.',!current);
  }else if(!host())item(current?'Synced with lead':'Check sync',station.pending.length?station.pending.length+' waiting. Check the lead’s log before entering again.':tasks(g,seat()),!current);
  const active=g.events.filter(e=>!e.void);
  const unassigned=active.filter(e=>editable(e)&&!e.player).length;
  const unplaced=active.filter(e=>e.kind==='fg'&&!e.spot).length;
  const issues=[...audit.issues,...audit.notes];
  if(issues.length)item('Review with the scorekeeper',issues.join(' · '),true);
  else item('Score totals agree','Compare the periods above with the official book.');
  const actions=row(body,'jump44');
  jump(actions,'Back to game',()=>{});
  const go=filter=>{logFilter=filter;view='Play log';render();window.scrollTo(0,0);};
  if(unassigned)jump(actions,'No jersey · '+unassigned,()=>go('No jersey'));
  if(unplaced)jump(actions,'Unmapped · '+unplaced,()=>go('Unmapped'));
  if(!solo()&&!COURT_REHEARSAL)jump(actions,'Check devices',syncDetails);
  if(host()&&!g.final&&current){
   if(g.period<30)jump(actions,'Review period',()=>endPeriod(g,state));
   if(canFinish(g,current,confirmations(g,peers)))jump(actions,'Review final',()=>finalReview(g,state));
  }
  if(school&&!posted)jump(actions,'Retry school save',()=>native('sync'));
 }
 d.refreshCheck=draw;draw();
}
function syncDetails(){
 const d=sheet('Sync details');
 const update=()=>{
  const g=station.game;
  content.replaceChildren();
  if(g){
   add(content,'strong',g.team+' vs '+g.opponent+' · Period '+g.period);
   add(content,'p','This iPad · '+g.events.filter(e=>!e.void).length+' active entries saved'+(singleCopy?' · Backup unavailable':''));
  }
  if(host()){
   for(const n of seats(g)){
    add(content,'strong',seatName(n)+' · '+seatStatus(g,peers.get(n)));
    add(content,'p',tasks(g,n));
   }
   return;
  }
  const state=matchedNow()?'Synced with lead':online?'Checking plays':'iPads disconnected';
  add(content,'div',state,'link-state'+(matchedNow()?' ok':''));
  if(online)add(content,'small','Last contact · '+age(lastContact));
  add(content,'p',matchedNow()?'This iPad and the lead have the same score and play log.':online?'Checking both play logs. Keep both apps open.':'No connection. Keep Wi-Fi and Bluetooth on, then check Local Network in Settings.');
  const count=host()?(online&&ack?.rev===g.rev?ack.pending:null):station.pending.length;
  if(count!=null)add(content,'p',count?count+' waiting on the manager iPad. Do not enter these again.':'No manager plays waiting.');
  for(const p of station.pending)add(content,'p','Period '+p.period+' · '+describe(p.play));
  add(content,'p',station.binding?(station.published===g.rev?'School has the latest save.':'School update waiting. Connect to the internet and open your program.'):'School uploads run only on the lead iPad for games opened from Program.');
 };
 const content=add(d,'div');update();
 const timer=setInterval(()=>{if(d.open&&station)update();},1500);
 d.addEventListener('close',()=>clearInterval(timer),{once:true});
 const bar=row(d);
 button(bar,'Back to game',()=>d.close(),'primary');
 button(bar,'Check again',async()=>{if(host()){for(const n of peers.keys())await channel(n,'discover');await checkLink(true);}else if(!online&&started){await native('discover');}else await checkLink(true);update();});
 if(!solo())button(bar,host()&&seats(station.game).length>1?'Pair all again':'Pair again',()=>{d.close();return resume();});
}
function recoveryView(){
 const panel=add(main,'section');
 add(panel,'h1','Check the saved game');
 add(panel,'p','Scoring is paused to protect this iPad’s plays. Unlock the iPad and retry. Do not delete the app.');
 button(row(panel),'Retry saved game',loadStation,'primary');
 if(!backup?.game)return;
 const g=backup.game,[a,b]=board(g).teams;
 add(panel,'h2','Recovery copy · '+(backup.role==='lead'?'Lead':'Manager'));
 add(panel,'strong',g.team+' '+a.total.pts+' – '+b.total.pts+' '+g.opponent);
 add(panel,'p',[g.day,'Period '+g.period,g.events.length+' log entries',backup.pending.length+' waiting'].filter(Boolean).join(' · '));
 add(panel,'p','Compare this copy with the scorebook and the other iPad. Recent plays may be missing.');
 button(row(panel),'Use recovery copy',()=>decision('Restore this copy?','This replaces the unreadable game on this iPad. Confirm the score first.','Restore game',async()=>{
  await save(backup);await loadStation();
 }));
}
async function loadStation(){
 blocked=true;backup=null;message='';
 try{
  const file=await native('load');
  try{station=file?readStation(file):null;}
  catch{
   try{backup=readStation(await native('recovery'));}catch{}
   render();return;
  }
 }catch{render();return;}
 blocked=false;booted=true;
 if(solo())side=ball(station.game).side??0;
 render();
 await native('ready');
 if(station?.binding&&!station.game.final)await native('rosterCheck').catch(()=>{});
 if(host()&&!solo()&&!station.game.final){await pair('lead');render();}
 if(station?.binding&&station.published!==station.game.rev)await native('sync');
}
job(async()=>{
 if(COURT_REHEARSAL)return startSample();
 await loadStation();
});
