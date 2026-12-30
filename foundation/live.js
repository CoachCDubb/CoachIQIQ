import {duties} from './device-data.js';
import {measures} from './signals.js';
import {coach} from './coach.js';
import {doc,onSnapshot,runTransaction,serverTimestamp} from 'firebase/firestore';
import {court,shootingAttempts,shootingSplits,plottedShots,courtFouls,teamJerseys} from '../offline-app/dist/court.js';

const board=(db,match)=>doc(db,'programs',match.program,'live',match.id);
const jersey=x=>/^\d{1,3}$/.test(String(x))?String(x):'';
export function snapshot(g,period,score,analytics,log){
 const teams=['offense','defense'].map((side,i)=>{
  const a=analytics[side];
  const shots=shootingAttempts(log,side,g.technicalFreeThrows).map(({type,spot,jersey:j})=>{
   const event={type,jersey:jersey(j)};
   if(Number.isFinite(spot?.x)&&Number.isFinite(spot?.y))event.spot={x:spot.x,y:spot.y};
   return event;
  });
  const fouls=courtFouls(log,side).rows.map(([j,n])=>[jersey(j),n]);
  const numbers=teamJerseys((i?g.opponentRoster:g.ourRoster)||[],log,side,g.technicalFreeThrows);
  return {score:i?score.opponent:score.our,poss:a.possessions,points:a.points,to:i?a.forcedTurnovers??a.turnovers:a.turnovers,
   boards:a.offensiveRebounds,paint:a.paintTouches,shots,fouls,numbers};
 });
 const {currentStops:stops,total:kills}=analytics.intelligence.kills;
 let run=0,leader=null;
 for(const p of log.slice().reverse()){
  if(p.gapAfter)break;
  if(p.points>0){
   const side=p.teamSide==='offense'?0:1;
   if(leader!==null&&leader!==side)break;
   leader=side;run+=p.points;
  }
  if(p.gapBefore)break;
 }
 return {period,teams,stops,kills,run,leader,metrics:measures(g)};
}

export function publisher(db,match,uid,panel,token){
 const ref=board(db,match);
 const button=document.createElement('button');
 const bar=panel.querySelector('div');
 button.className='share-live';
 bar.append(button);
 let enabled=false,latest=null,busy=false,dirty=false,closed=false,timer,heartbeat,source;
 function label(text){button.textContent=text;}
 function schedule(){
  dirty=true;
  if(!enabled||closed||busy||timer)return;
  if(!navigator.onLine){label('Offline · pause feed');return;}
  timer=setTimeout(publish,160);
 }
 async function publish(){
  timer=null;
  if(!enabled||!latest||closed||busy)return;
  busy=true;dirty=false;
  const data=latest;
  label('Syncing · stop');
  try{
   await runTransaction(db,async tx=>{
    const old=(await tx.get(ref)).data();
    if(old&&(old.writer!==uid||old.source!==data.source||old.revision>data.revision))
     throw Error('conflict');
    if(enabled&&!closed)tx.set(ref,{...data,at:serverTimestamp()});
   });
   if(enabled)label('Live · stop');
  }catch(err){
   if(enabled){
    if(err.message==='conflict'||err.code==='permission-denied'){
     enabled=false;label('Blocked · details');
    }else label('Delayed · stop');
   }
  }finally{busy=false;if(dirty)schedule();}
 }
 function stop(){
  enabled=false;
  label('Share live');
  if(!source||!navigator.onLine)return;
  const original=source;
  runTransaction(db,async tx=>{
   const old=(await tx.get(ref)).data();
   if(!enabled&&old?.writer===uid&&old.source===original&&old.device===token?.id)tx.delete(ref);
  }).catch(()=>{});
 }
 button.onclick=()=>{
  if(enabled){stop();return;}
  if(!latest)return;
  if(button.textContent.startsWith('Blocked'))alert('Another tracker owns this feed, the game ended, or your permissions changed. Check with your head coach.');
  if(!confirm('Share live team stats, jersey numbers and shot locations with all program staff? Use one tracker. If disconnected, the last snapshot can remain in Firebase.'))return;
  enabled=true;source=latest.source;label('Connecting · stop');schedule();
 };
 const reconnect=()=>{if(enabled)schedule();};
 const offline=()=>{if(enabled)label('Offline · stop');};
 window.addEventListener('online',reconnect);
 window.addEventListener('offline',offline);
 heartbeat=setInterval(reconnect,20000);
 button.hidden=true;label('Share live');
 return {
  observe(g,...args){
   if(!g||g.team!==match.team||g.gameDate!==match.day||g.opponent!==match.opponent){
    if(enabled)stop();
    latest=null;button.hidden=true;return;
   }
   if(enabled&&source!==g.id)stop();
   button.hidden=false;
   if(latest?.source===g.id&&latest.revision===g.revision)return;
   latest={...(token?{device:token.id}:{}),writer:uid,source:g.id,revision:g.revision,payload:JSON.stringify(snapshot(g,...args))};
   schedule();
  },
  close(){
   closed=true;if(enabled)stop();
   clearInterval(heartbeat);clearTimeout(timer);
   window.removeEventListener('online',reconnect);
   window.removeEventListener('offline',offline);
  }
 };
}

function node(parent,tag,text){
 const el=document.createElement(tag);
 if(text!=null)el.textContent=text;
 parent.append(el);
 return el;
}
export function renderStats(body,data,names,rosters){
 body.replaceChildren();
 const {teams,period,stops,kills,run,leader}=data;
 if(!rosters)node(body,'h2',period+' · Read only');
 const stats=node(body,'table');
 function row(title,...values){
  const tr=node(stats,'tr');node(tr,'th',title);
  for(const value of values)node(tr,'td',value);
 }
 row('Team',...names);
 const compare=(label,read)=>row(label,...teams.map(read));
 compare('Score',t=>t.score);
 compare('Possessions',t=>t.poss);
 compare('Points / possession',t=>t.poss?(t.points/t.poss).toFixed(2):'—');
 compare('Turnovers',t=>t.to);
 compare('Offensive rebounds',t=>t.boards);
 compare('Paint touches',t=>t.paint);
 const alerts=node(body,'aside');
 node(alerts,'strong',stops+' straight stops · '+kills+' kills');
 if(!rosters)node(body,'p','Score uses completed possessions. Shooting and fouls include pending plays. Only recorded events count.');
 const columns=node(body,'div');columns.className='live-columns';
 teams.forEach((t,i)=>{
  const section=node(columns,'section');
  node(section,'h3',names[i]+(i?' · Opponent':' · Us'));
  const players=new Map((rosters?.[i]||[]).map(p=>[String(p.jersey),p.name]));
  const player=j=>j?'#'+jersey(j)+(players.has(j)?' '+players.get(j):''):'—';
  const chart=node(section,'div');
  function plot(events){
   const shots=plottedShots(events);
   chart.innerHTML=court(shots);
   node(chart,'small','● Made · × Missed · '+shots.length+' located');
   const splits=node(chart,'table');
   for(const s of shootingSplits(events)){
    const tr=node(splits,'tr');
    node(tr,'th',s.label);node(tr,'td',s.made+'/'+s.total);node(tr,'td',s.pct);
   }
  }
  if(rosters){
   const select=document.createElement('select');
   select.setAttribute('aria-label',names[i]+' shot chart');
   select.add(new Option('All shooters','all'));
   for(const j of new Set(t.shots.map(e=>e.jersey)))select.add(new Option(j?player(j):'Unassigned',j));
   select.onchange=()=>plot(t.shots.filter(e=>select.value==='all'||e.jersey===select.value));
   section.insertBefore(select,chart);
  }
  plot(t.shots);
  const table=node(section,'table'),head=node(table,'tr');
  for(const title of ['Player','Pts','FG','FT','PF'])node(head,'th',title);
  const ids=new Set([...t.numbers,...t.shots.map(e=>e.jersey),...t.fouls.map(([j])=>j)]);
  const fouls=new Map(t.fouls);
  for(const j of [...ids].sort((a,b)=>(a===''?Infinity:+a)-(b===''?Infinity:+b))){
   const [fg,two,three,ft]=shootingSplits(t.shots.filter(e=>e.jersey===j));
   const tr=node(table,'tr');
   for(const value of [player(j),2*two.made+3*three.made+ft.made,fg.made+'/'+fg.total,ft.made+'/'+ft.total,fouls.get(j)||0])node(tr,'td',value);
  }
  if(ids.has(''))node(section,'small','— Unassigned');
 });
}
export function watch(db,match,owner,station){
 const panel=node(document.body,'dialog');panel.className='watch live-view';
 const top=node(panel,'div');top.className='bar';
 node(top,'button','Close').onclick=()=>panel.close();
 if(station)node(top,'small',duties[station][0]+' · Read only');
 const status=node(top,'strong'),alerts=coach(panel,match.scope,station==='coach'?'Timeout':'Alerts'),body=node(panel,'div');
 if(['shots','fouls','stats'].includes(station))panel.querySelector('.coach').before(body);

 let stamp=0,cached=true,ended=false;
 if(owner){
  const reset=node(top,'button','Clear stale feed');
  reset.hidden=true;
  reset.onclick=async()=>{
   if(!confirm('Clear the previous tracker’s snapshot? Make sure that tracker has stopped sharing first.'))return;
   try{
    await runTransaction(db,async tx=>{
     const ref=board(db,match);
     const saved=(await tx.get(ref)).data();
     if(saved&&Date.now()-saved.at.toMillis()>35000)tx.delete(ref);
    });
   }catch{alert('Unable to clear. Check your connection and retry.');}
  };
 }
 const finalOff=onSnapshot(doc(db,'programs',match.program,'games',match.id),snap=>{
  const game=snap.data();
  if(game?.us!=null){
   ended=true;alerts.hide();
   body.replaceChildren();
   status.textContent='Final · '+match.team+' '+game.us+' – '+game.them+' '+match.opponent;
  }
 },()=>{});

 function tick(){
  if(ended)return;
  const age=Math.max(0,Math.floor((Date.now()-stamp)/1000));
  if(owner)top.lastChild.hidden=!stamp||age<=35||!navigator.onLine;
  if(!stamp||age>=120){
   alerts.hide();
   body.replaceChildren();
   status.textContent=!navigator.onLine?'Offline':'Waiting for tracker · tap Share live on the scoring device';
   return;
  }
  const state=!navigator.onLine?'Offline':cached||age>35?'Updates delayed':'Live';
  status.textContent=state+' · '+age+'s since update';
  status.className=state==='Live'?'':'delay';
 }
 const interval=setInterval(tick,1000);
 const off=onSnapshot(board(db,match),{includeMetadataChanges:true},snap=>{
  if(ended)return;
  cached=snap.metadata.fromCache;
  stamp=snap.data()?.at?.toMillis()||0;
  if(stamp)try{
   const data=JSON.parse(snap.data().payload);
   renderStats(body,data,[match.team,match.opponent]);
   if(station==='shots'||station==='fouls'){
    const columns=body.querySelector('.live-columns');
    body.querySelector('h2').after(columns);
    if(station==='fouls'){
     for(const section of columns.children)section.querySelector('h3').after(section.lastElementChild);
    }
   }
   alerts.update(data,!cached&&navigator.onLine&&Date.now()-stamp<35000);
  }
  catch{stamp=0;}
  tick();
 },()=>{clearInterval(interval);alerts.hide();body.replaceChildren();status.textContent='Feed unavailable. Check program access.';});
 panel.onclose=()=>{alerts.close();finalOff();off();clearInterval(interval);panel.remove();};
 tick();panel.showModal();
}
