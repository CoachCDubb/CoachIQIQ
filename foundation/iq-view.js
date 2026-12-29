import {court} from '../offline-app/dist/court.js';
import {icon} from './dashboard.js';
import {applyBrand} from './branding.js';
import {calendar,safeFilm} from './iq-data.js';

export function add(parent,tag,text='',cls=''){
 const n=document.createElement(tag);n.textContent=text;n.className=cls;parent.append(n);return n;
}
export function button(root,title,run,cls=''){
 const b=add(root,'button',title,cls);b.type='button';b.onclick=run;return b;
}
export function field(root,title,key,value='',type='text',max=160){
 const n=add(add(root,'label',title),type==='textarea'?'textarea':type==='select'?'select':'input');
 if(n.tagName==='INPUT')n.type=type;
 n.name=key;if(type==='checkbox')n.checked=!!value;else if(type!=='select'){n.maxLength=max;n.value=value;}
 return n;
}
function tile(root,label,title,body){
 const b=add(root,'div','','iq-tile');
 add(b,'small',label);if(title)add(b,'h3',title);if(body)add(b,'p',body);return b;
}
const day=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'});
const avg=(logs,key)=>(logs.reduce((n,g)=>n+g[key],0)/logs.length).toFixed(1);
const pct=(m,a)=>a?Math.round(100*m/a)+'%':'—';
function stats(root,logs){
 const strip=add(root,'div','','iq-metrics');
 for(const [key,label] of [['pts','PPG'],['reb','RPG'],['ast','APG']]){
  const item=add(strip,'div');add(item,'b',avg(logs,key));add(item,'small',label);
 }
}
function performance(root,logs){
 if(!logs.length)return tile(root,'My game','No games shared yet','Your coach can share verified game results here.');
 const totals=tile(root,'Season · '+logs.length+' shared games');stats(totals,logs);
 const sum=k=>logs.reduce((n,g)=>n+g[k],0);
 add(totals,'p','FG '+pct(sum('fg'),sum('fga'))+'   ·   3PT '+pct(sum('three'),sum('threes'))+'   ·   FT '+pct(sum('ft'),sum('fta')));
 const high=Math.max(...logs.map(g=>g.pts));
 const trend=tile(root,'Scoring trend','Best game · '+high+' pts','Latest five · '+avg(logs.slice(0,5),'pts')+' PPG');
 for(const g of logs.slice(0,5)){
  const row=add(trend,'div','','iq-row');add(row,'span',day(g.day));const bar=add(row,'meter');bar.max=high||1;bar.value=g.pts;add(row,'b',g.pts);
 }
 const shots=tile(root,'Shot chart','Where you score');
 const filter=field(shots,'Game','game','','select');filter.add(new Option('All shared games',''));
 logs.forEach((g,i)=>filter.add(new Option(day(g.day)+' · '+g.opponent,String(i))));
 const zone=field(shots,'Zone','zone','','select');
 const chart=add(shots,'div','','iq-court');
 function plot(){
  const list=(filter.value===''?logs:[logs[Number(filter.value)]]).flatMap(g=>g.shots);
  const last=zone.value;zone.replaceChildren(new Option('All zones',''));
  for(const z of new Set(list.map(s=>s.zone)))zone.add(new Option(z,z,false,z===last));
  const filtered=list.filter(s=>!zone.value||s.zone===zone.value);
  const made=filtered.filter(s=>s.type.startsWith('made')).length;
  chart.innerHTML=court(filtered.filter(s=>Number.isFinite(s.spot.x)&&Number.isFinite(s.spot.y)),logs[Number(filter.value)]?.line);
  add(chart,'p',filtered.length?made+' / '+filtered.length+' · '+pct(made,filtered.length)+' located · ● Made   × Missed':'No located shots in this view');
 }
 zone.onchange=filter.onchange=plot;plot();
 for(const g of logs)tile(root,day(g.day)+' · '+g.team,'vs '+g.opponent,
  g.pts+' PTS   '+g.reb+' REB   '+g.ast+' AST   '+g.stl+' STL   '+g.blk+' BLK\nFG '+g.fg+'/'+g.fga+' · 3PT '+g.three+'/'+g.threes+' · FT '+g.ft+'/'+g.fta+' · TO '+g.to+' · PF '+g.foul);
}
export function playerView(root,account,save,tab='Home'){
 const {sheet:s,reply:r}=account;
 root.replaceChildren();root.className='iq iq-player';applyBrand(root,s);
 const tabs=add(root,'div','','iq-tabs');
 const content=add(root,'div','','iq-content');
 const status=add(root,'p');status.setAttribute('role','status');
 const sections=['Home','Schedule','My Game','Development','Film & Prep'];
 function go(target){
  playerView(root,account,save,target);
  root.scrollIntoView({block:'start'});
 }
 sections.forEach((name,i)=>{
  const b=button(tabs,name,()=>go(name),tab===name?'chosen':'');
  b.setAttribute('aria-pressed',String(tab===name));
  b.insertAdjacentHTML('afterbegin',icon(['Home','Game Day','season','Practice','Scouting'][i]));
 });
 async function send(patch){
  if(!save||content.inert)return;
  status.textContent='Saving…';content.inert=true;
  try{await save(patch,tab);content.inert=false;status.textContent='Saved.';}catch{status.textContent='Refresh to check your access or a newer update.';content.inert=false;}
 }
 function ack(box,key,label){
  const b=button(box,r[key]?'✓ '+label:label,()=>send({[key]:true}),'iq-primary');
  b.disabled=!save||r[key];
 }
 if(tab==='Home'){
  const hero=add(content,'div','','iq-hero');
  if(s.logo)add(hero,'img','','iq-logo').src=s.logo;
  add(hero,'small',s.school+'  /  '+s.team);
  add(hero,'h2',s.name);add(hero,'div',['#'+s.jersey,s.position,s.season,s.record].filter(Boolean).join(' · '));
  if(s.photo)add(hero,'img','','iq-face').src=s.photo;
  if(s.motto)add(hero,'em',s.motto);
  const next=s.events.find(e=>e.day>=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10));
  if(next)button(tile(content,'Up next   ·   '+day(next.day)+'  '+next.time,next.title,[next.location,next.instructions].filter(Boolean).join('\n')),'Schedule →',()=>go('Schedule'));
  if(s.notice)ack(tile(content,'From coach','',s.notice),'read','Acknowledge');
  const tasks=[s.workout&&!r.workout&&'Workout',s.goal&&r.progress<100&&'Goal', (s.prep||s.film)&&!r.film&&'Film & Prep'].filter(Boolean);
  if(tasks.length)button(tile(content,'To do',tasks.join(' · '),s.focus),'Open assignment →',()=>go(tasks[0]==='Film & Prep'?'Film & Prep':'Development'));
  else if(s.focus)tile(content,'Weekly focus','',s.focus);
  if(s.logs.length)stats(tile(content,'Season · shared games'),s.logs);
  if(!content.children[1])tile(content,'PlayerIQ','You’re connected','Your team updates will appear here.');
 }else if(tab==='Schedule'){
  if(!s.events.length)tile(content,'Schedule','No events shared yet');
  for(const e of s.events){
   const box=tile(content,day(e.day)+'  '+e.time,e.title,[e.location,e.instructions].filter(Boolean).join('\n'));
   const links=add(box,'div','','iq-row');
   if(e.location){
    const a=add(links,'a','Directions ↗');a.href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(e.location);a.target='_blank';a.rel='noreferrer';
   }
   const a=add(links,'a','Add to calendar');a.href='data:text/calendar;charset=utf-8,'+encodeURIComponent(calendar(e));a.download='PlayerIQ.ics';
   const pick=field(box,'Attendance','attendance','','select');
   for(const option of ['Not answered','Going','Unable to attend'])pick.add(new Option(option,option,false,r.attendance[e.id]===option));
   pick.disabled=!save;pick.onchange=()=>send({attendance:{...r.attendance,[e.id]:pick.value}});
  }
 }else if(tab==='My Game')performance(content,s.logs);
 else if(tab==='Development'){
  if(s.focus||s.feedback)tile(content,'Coach feedback',s.focus,s.feedback);
  if(s.goal){
   const box=tile(content,'My goals',s.goal,s.milestone);
   const progress=field(box,'My progress · '+r.progress+'%','progress',r.progress,'range');
   progress.step=5;progress.disabled=!save;
   progress.oninput=()=>progress.parentElement.firstChild.textContent='My progress · '+progress.value+'%';
   progress.onchange=()=>send({progress:Number(progress.value)});
  }
  if(s.workout)ack(tile(content,'Assigned workout','',s.workout),'workout','Workout complete');
  const notes=tile(content,'Self-evaluation','What improved this week?');
  const text=field(notes,'Shared with your coach','evaluation',r.evaluation,'textarea',500);
  button(notes,'Save reflection',()=>send({evaluation:text.value.trim()}),'iq-primary').disabled=!save;
 }else{
  const box=tile(content,'Film & Prep',s.prep?'Your assignment':'',s.prep||(!s.film?'No assignments yet.':''));
  if(safeFilm(s.film)){
   const a=add(box,'a','Open film or playbook ↗');a.href=s.film;a.target='_blank';a.rel='noreferrer';
  }
  if(s.film||s.prep)ack(box,'film','Reviewed');
 }
 if(!save)status.textContent='Coach preview · Player responses disabled';
}
