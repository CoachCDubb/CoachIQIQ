import {planWeek} from './week-plan.js';
import {combine} from './growth.js';
import {doc,getDocFromServer} from 'firebase/firestore';
import {builder} from './practice-builder.js';
import {repSummary} from './training.js';
import {allowed as permits} from './pilot-data.js';
import {readDirectory} from './roster-data.js';
import {practiceNotes,candidates,loadFinals} from './season-data.js';
import {readFinal} from './continuity.js';
import {add,group,actions,button,field,table} from './practice-ui.js';
import {subscribe,persist,publishWeek} from './practice-store.js';
import {attendance,attendanceSummary,library,week,today,shift,duration,suggestedBlocks} from './practice-data.js';
import {planEditor,planView,libraryView} from './practice-plan.js';
import {development} from './development.js';

function calendar(ctx){
 const {area,team,plans,day,uid}=ctx;
 const writable=ctx.current===ctx.season;
 if(writable)builder(ctx,source=>planEditor(ctx,null,source,day));
 const row=actions(area);
 if(writable)button(row,'New practice',()=>planEditor(ctx,null,null,day),true);
 if(writable)button(row,'Plan week',()=>planWeek(ctx));
 button(row,'Previous week',()=>move(shift(day,-7)));
 button(row,'Today',()=>move(today()));
 button(row,'Next week',()=>move(shift(day,7)));
 const jump=field(area,'Jump to date','jump',day,'date');
 jump.onchange=()=>{if(jump.value)move(jump.value);};
 function move(value){ctx.day=value;ctx.home('Calendar');}
 const strip=group(area,'p-week');
 for(const [index,date] of week(day).entries()){
  const count=plans.filter(x=>x.day===date&&x.state!=='Cancelled').length;
  const b=button(strip,'',()=>move(date),date===day);
  b.setAttribute('aria-pressed',String(date===day));
  b.setAttribute('aria-label',date+' · '+count+' practices');
  add(b,'div',['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][index]);
  add(b,'b',date.slice(-2));
  add(b,'div',count?'● '+count:'—');
 }
 const sessions=ctx.items.slice().sort((a,b)=>(a.data.day+a.data.start).localeCompare(b.data.day+b.data.start));
 function card(root,item){
  const d=item.data;
  const box=add(root,'article',null,'p-session');
  add(box,'small',d.day+' · '+d.start+' · '+duration(d.blocks)+' min · '+d.state);
  add(box,'h3',d.title);
  if(d.location)add(box,'p',d.location);
  const mine=d.blocks.filter(b=>b.lead===uid).map(b=>b.title);
  if(mine.length)add(box,'p','Your blocks · '+mine.join(', '));
  button(box,'Open practice',()=>planView(ctx,item));
 }
 const selected=sessions.filter(r=>r.data.day===day);
 add(area,'h3',team+' · '+day);
 if(!selected.length)add(area,'p','No practice scheduled for this day.');
 for(const item of selected)card(area,item);
 for(const g of ctx.games.filter(g=>g.team===team&&g.day===day))
  add(area,'aside','Game day · '+g.opponent+' · '+g.site);
 const mine=sessions.filter(r=>r.data.state==='Scheduled'&&r.data.blocks.some(b=>b.lead===uid));
 if(mine.length){
  const assigned=add(area,'details');
  add(assigned,'summary','My assigned practices ('+mine.length+')');
  mine.forEach(r=>card(assigned,r));
 }
 const list=add(area,'details');
 add(list,'summary','All practices ('+sessions.length+')');
 for(const r of sessions.slice().reverse())card(list,r);
}
function attendanceView(ctx){
 const {area,plans}=ctx;
 const completed=plans.filter(p=>p.state==='Completed');
 const cards=group(area,'p-kpis');
 for(const [label,n] of [['Completed',completed.length],['Minutes planned',completed.reduce((a,p)=>a+duration(p.blocks),0)],['Cancelled',plans.filter(p=>p.state==='Cancelled').length]])
  add(add(cards,'div',label),'b',n);
 add(area,'h3','Participation');
 add(area,'p','Attendance includes completed practices only. Present, late and limited count as attended. Excused and unmarked players are left out of the calculation.','p-muted');
 const rows=attendanceSummary(completed);
 if(rows.length)table(area,['Player','Attendance',...attendance],rows.map(x=>[x.name+' · '+x.playerId.slice(0,6),x.rate,...x.counts]));
 else add(area,'p','Take attendance on a saved practice and mark it Completed to see totals.');
 const reps=repSummary(completed);
 if(reps.length){
  add(area,'h3','Team reps · completed practices');
  table(area,['Drill','Successful','Attempts','Rate'],reps.map(r=>[r.title,r.makes,r.attempts,r.rate]));
 }
 for(const item of ctx.items.slice().sort((a,b)=>b.data.day.localeCompare(a.data.day))){
  const r=item.data,box=group(area,'row');
  add(box,'div',r.day+' · '+r.title+' · '+r.roll.filter(x=>x.mark!=='Unmarked').length+' marked');
  button(box,'Open practice',()=>planView(ctx,item));
 }
}
function gameView(ctx,db,program){
 const {area,team,season}=ctx;
 const matches=candidates(ctx.games,team);
 add(area,'h3','From games to practice');
 add(area,'p','Check up to '+matches.length+' saved final scores and game records for '+team+'. Suggestions need at least three games from this season that tracked the same stats.');
 const load=button(area,'Analyze finals',async()=>{
  load.disabled=true;
  const box=group(area);
  const active=()=>area.isConnected&&ctx.area===area&&ctx.panel.open;
  try{
   const result=await loadFinals(matches,m=>readFinal(db,program,m),active,n=>box.textContent='Checking '+n+' of '+matches.length);
   if(!active())return;
   const games=result.games.filter(g=>g.season===season);
   box.textContent=games.length+' backed-up finals in this season.';
   if(result.issues.length){
    const detail=add(box,'details');
    add(detail,'summary','Backup and score notes ('+result.issues.length+')');
    table(detail,['Date','Opponent','Review'],result.issues);
   }
   const notes=practiceNotes(games);
   if(!notes.length)add(box,'p','No pattern yet. Choose a drill from the library to plan practice.');
   for(const n of notes){
    add(box,'h3',n.label+' · '+(n.key==='ahead'?'Strength':'Priority'));
    add(box,'p',(n.key==='ahead'?'Ahead':'Behind')+' in '+n.count+' of '+n.total+' comparable games. '+n.action);
   }
   if(notes.length&&season===ctx.current)button(box,'Draft practice from findings',()=>planEditor(ctx,null,{
    title:'Film to floor · '+team,focus:notes.map(n=>n.label+' · '+n.action).join('\n'),blocks:[library[0],...suggestedBlocks(notes),library[9]]
   },ctx.day),true);
  }catch{box.textContent='Can’t load completed games. Check your connection and ask the coach if you have access to results.';load.disabled=false;}
 },true);
 load.disabled=!matches.length;
}

import {canLeave,cancelPanel,resetEdits,markEdited} from '../offline-app/src/outside.js';
export function openPractice(db,program,p,uid,games,initial,draft=null){
 const panel=add(document.body,'dialog',null,'watch practice training');
 panel.setAttribute('aria-label','Practice center');
 panel.context=JSON.stringify([p.season,p.teams,p.staff,p.members]);
 const allowed=(id,key)=>permits(p,id,key);
 const dev=allowed(uid,'development');
 const bar=group(panel,'bar');
 const close=button(bar,'Close',()=>panel.close());
 add(bar,'strong','Practice · '+p.name);
 const status=add(panel,'p','Loading practice records…','p-muted');
 status.setAttribute('role','status');
 const root=group(panel,'p-root');
 const collections=new Map(),subs=[],errors=new Map();
 let editing=false,tab='Calendar',busy=false,failed=false;
 const coach=id=>!id?'Unassigned':id===p.owner?'Head coach':p.staff?.[id]?.name||'Former staff';
 const ctx={panel,uid,games,coach,name:p.name,current:p.season||'',season:p.season||'',day:today(),team:p.teams?.includes(initial)?initial:p.teams?.[0],
  coaches:p.members.filter(id=>allowed(id,'practice')).map(id=>[id,coach(id)]),home,screen,write};
 ctx.saveWeek=async plans=>{
  if(busy||!panel.open||failed)throw Error('Reopen Practice to continue.');
  busy=true;close.disabled=true;
  const back=root.querySelector('button');back.disabled=true;
  try{await publishWeek(db,program,uid,plans);}
  finally{busy=false;close.disabled=false;back.disabled=false;}
 };
 if(allowed(uid,'results'))ctx.compare=async active=>{
  const rows=candidates(ctx.games,ctx.team);
  const result=await loadFinals(rows,m=>readFinal(db,program,m),active,()=>{},
   m=>getDocFromServer(doc(db,'programs',program,'statBoards',m.id)).then(s=>s.data()));
  if(!active())return [];
  const games=result.games.filter(g=>g.season===ctx.season);
  return combine(rows,games,result.boards,program).filter(r=>r.teams);
 };
 panel.onclose=()=>{subs.forEach(stop=>stop());panel.remove();};
 panel.oncancel=e=>{if(busy)e.preventDefault();};
 panel.onBackdrop=()=>{
  if(busy)return;
  if(!editing)return cancelPanel(panel);
  if(canLeave(panel))home(tab);
 };
 // Rep counts and drill ordering use buttons as well as form fields.
 root.addEventListener('click',e=>{
  if(editing&&e.target.closest('button'))markEdited(panel);
 },true);
 panel.showModal();
 if(!ctx.team){status.textContent='Add a team in Teams to plan your first practice.';return panel;}
 function message(){
  const invalid=[...errors.values()].reduce((a,b)=>a+b,0);
  status.textContent=invalid?invalid+' records could not be displayed.':editing?'Return to the calendar for staff updates.':'Shared with authorized staff · Times are local to your gym.';
 }
 function screen(title,form=true){
  resetEdits(panel);editing=true;message();
  root.replaceChildren();panel.scrollTop=0;
  button(root,'Back to '+tab,()=>home(tab));
  if(form)add(root,'h2',title);
  return add(root,form?'form':'div',null,'p-view');
 }
 function updateRecords(){
  ctx.records=[...collections.values()].flat();
  ctx.items=ctx.records.filter(r=>r.kind==='plan'&&r.data.team===ctx.team&&r.data.season===ctx.season);
  ctx.plans=ctx.items.map(r=>r.data);
  ctx.drills=[...ctx.records.filter(r=>r.kind==='drill').map(r=>r.data),...library];
 }
 async function write(kind,data,previous){
  if(busy||!panel.open||failed)throw Error('Reopen Practice to continue.');
  busy=true;close.disabled=true;
  const back=root.querySelector('button');back.disabled=true;
  try{
   const saved=await persist(db,program,uid,kind,data,previous);
   if(!panel.open||failed)throw Error('Close and reopen Practice.');
   const key=['goal','evaluation','workout'].includes(kind)?'development':'practices';
   const rows=collections.get(key);
   if(!rows.some(r=>r.id===saved.id&&r.version>=saved.version))
    collections.set(key,[...rows.filter(r=>r.id!==saved.id),saved]);
   updateRecords();
   return saved;
  }finally{busy=false;close.disabled=false;back.disabled=false;}
 }
 function home(next=tab){
  if(!panel.open||failed||!ctx.players||!collections.has('practices'))return;
  resetEdits(panel);editing=false;tab=next;message();updateRecords();
  root.replaceChildren();panel.scrollTop=0;
  if(draft){
   const source=draft;
   draft=null;
   planEditor(ctx,null,source,ctx.day);
   return;
  }
  const grid=group(root);
  const team=field(grid,'Practice team','team',ctx.team,p.teams);
  team.onchange=()=>{ctx.team=team.value;ctx.player=null;home();};
  const seasons=[...new Set([ctx.current,...ctx.records.filter(r=>r.data.season!==undefined).map(r=>r.data.season)])];
  const season=field(grid,'Season','season',ctx.season,seasons.map(s=>[s,s||'Unlabeled']));
  season.onchange=()=>{ctx.season=season.value;home();};
  const nav=add(root,'nav');
  const views={Calendar:calendar,Library:libraryView,Attendance:attendanceView};
  if(dev)views.Development=development;
  if(allowed(uid,'results'))views['Game insights']=()=>gameView(ctx,db,program);
  for(const key of Object.keys(views)){
   const b=button(nav,key,()=>home(key),key===tab);
   b.setAttribute('aria-pressed',String(key===tab));
  }
  ctx.area=group(root,'p-area');
  if(tab==='Development'&&!collections.has('development')){
   add(ctx.area,'p','Loading private development records…');
   if(!loadingDevelopment){loadingDevelopment=true;listen('development');}
   return;
  }
  views[tab](ctx);
 }
 panel.updateGames=rows=>{
  if(ctx.games===rows)return;
  ctx.games=rows;
  if(!editing&&['Game insights','Calendar'].includes(tab))home();
 };
 function fail(){
  if(!panel.open)return;
  failed=true;root.replaceChildren();
  status.textContent='Practice unavailable. Close and reopen after checking your connection and staff access.';
  subs.forEach(stop=>stop());
 }
 let loadingDevelopment=false;
 function listen(key){
  subs.push(subscribe(db,program,key,(rows,bad)=>{
   collections.set(key,rows);errors.set(key,bad);
   if(!editing)home();
  },fail));
 }
 listen('practices');
 readDirectory(db,program,p.teams).then(({players})=>{ctx.players=players;home();}).catch(fail);
 return panel;
}
