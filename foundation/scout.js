import {practiceBridge} from './matchup-prep.js';
import {mast as printMast} from './identity.js';
import {brand,crest} from './branding.js';
import {gamePlans,completeStrategy} from './scout-patterns.js';
import {allowed} from './pilot-data.js';
import {doc,getDocFromServer,onSnapshot,runTransaction,serverTimestamp} from 'firebase/firestore';
import {add,group,button,field,table,actions,submit} from './practice-ui.js';
import {rehearsal,previous,series,sections,metrics,blank,rematch,outcome,validate} from './scout-data.js';
import {readFinal} from './continuity.js';
import {loadFinals} from './season-data.js';
import {meeting} from './scout-intel.js';
import {quickStart,opponentReport,setupStatus} from './scout-report.js';
import {readDirectory,lineup} from './roster-data.js';

const label=g=>[g.day,g.team,g.opponent,g.site,g.us==null?'Scheduled':g.us+'–'+g.them].join(' · ');
const number=v=>v===''?null:Number(v);

function editor(ctx,data,version){
 const {root,game,staff,save,show}=ctx;
 root.replaceChildren();
 add(root,'h2',game.us==null?'Pregame plan':'Plan and postgame review');
 add(root,'p',label(game));
 button(root,'Discard edits',show);
 const jump=actions(root);
 const form=add(root,'form');
 add(form,'p','All scouting staff can edit. The first five sections, matchups and objectives appear on the team printout.','p-muted');
 const strategy={};
 if(game.us==null){
  const box=add(form,'details',null,'strategy-ideas');
  add(box,'summary','Fill empty sections from a game plan');
  const preset=field(box,'Opponent strength','preset','0',gamePlans.map((p,i)=>[String(i),p.name]));
  const cue=add(box,'p',gamePlans[0].focus);
  preset.onchange=()=>{cue.textContent=gamePlans[Number(preset.value)].focus;};
  const note=add(box,'small','Your notes stay in place. Check the suggestions in empty sections before you save.');
  note.setAttribute('role','status');
  button(box,'Fill empty sections',()=>{
   const current=Object.fromEntries(Object.entries(strategy).map(([k,el])=>[k,el.value]));
   const next=completeStrategy(current,gamePlans[Number(preset.value)]);
   const changed=Object.keys(strategy).filter(k=>next[k]!==current[k]);
   for(const k of changed)strategy[k].value=next[k];
   note.textContent=changed.length?'Filled '+changed.length+' sections. Review below before saving.':'No empty sections. Your plan is unchanged.';
  });
 }
 for(const [key,title] of Object.entries(sections)){
  strategy[key]=field(form,title,key,data[key],'textarea',800);
  strategy[key].required=key==='focus';
 }
 // Preserve unsaved field values while adding or removing a row.
 function rows(key,title,singular,initial,build){
  const heading=add(form,'h3',title);
  heading.style.scrollMarginTop='90px';
  button(jump,{matchups:'Matchups',goals:'Objectives',tasks:'Checklist'}[key],()=>heading.scrollIntoView());
  const list=group(form,'scout-rows');
  const reads=new Map();
  function append(row){
   const box=add(list,'article');
   const read=build(box,row);
   reads.set(box,read);
   button(box,'Remove '+singular,()=>{reads.delete(box);box.remove();more.disabled=false;});
   more.disabled=reads.size>=(key==='matchups'?20:12);
   return box;
  }
  const more=button(form,'Add '+singular,()=>append(initial).querySelector('input').focus());
  data[key].forEach(append);
  return ()=>[...reads.values()].map(fn=>fn());
 }
 // Offer the active team without restricting manual defender names.
 let roster=[];
 function rosterPicker(grid,defender){
  if(!roster.length||grid.querySelector('[name=rosterPick]'))return;
  const menu=field(grid,'Choose from roster','rosterPick','',[['','Select player'],...roster]);
  menu.onchange=()=>{if(menu.value)defender.value=menu.value;menu.value='';};
 }
 if(ctx.results&&game.us==null)readDirectory(ctx.db,ctx.program,ctx.teams).then(directory=>{
  if(!form.isConnected)return;
  roster=lineup(directory.players,game.team).map(p=>('#'+p.jersey+' '+p.name).slice(0,80));
  for(const defender of form.querySelectorAll('[name=defender]'))rosterPicker(defender.closest('.p-grid'),defender);
 }).catch(()=>{ /* Manual entry is always available. */ });
 const matchups=rows('matchups','Who guards whom · Up to 20 matchups','matchup',{},(box,r)=>{
  const grid=group(box);
  const player=field(grid,'Opponent name or number','player',r.player,'text',80);
  const defender=field(grid,'Our defender','defender',r.defender,'text',80);
  rosterPicker(grid,defender);
  const coverage=field(box,'Tendencies and coverage','coverage',r.coverage,'textarea',240);
  return ()=>({player:player.value.trim(),defender:defender.value.trim(),coverage:coverage.value.trim()});
 });
 const goals=rows('goals','Game objectives','objective',{metric:metrics[0],direction:'At least'},(box,r)=>{
  const name=field(box,'Objective','label',r.label);
  const grid=group(box);
  const metric=field(grid,'Measure','metric',r.metric,metrics);
  const direction=field(grid,'Comparison','direction',r.direction,['At least','At most']);
  const target=field(grid,'Target','target',r.target,'number');
  const actual=field(grid,'Postgame value','actual',r.actual,'number');
  metric.onchange=()=>{actual.parentElement.hidden=game.us==null||metric.value!=='Coach tracked';};
  metric.onchange();
  return ()=>({label:name.value.trim(),metric:metric.value,direction:direction.value,
   target:number(target.value),actual:actual.parentElement.hidden?null:number(actual.value)});
 });
 const tasks=rows('tasks','Staff checklist','assignment',{lead:''},(box,r)=>{
  const task=field(box,'Task','task',r.task,'text',160);
  const options=[['','Unassigned'],...staff];
  if(!options.some(([id])=>id===r.lead))options.push([r.lead,'Former staff']);
  const lead=field(box,'Assigned coach','lead',r.lead,options);
  const done=field(box,'Complete','done',r.done?'yes':'no',[['no','Open'],['yes','Done']]);
  return ()=>({task:task.value.trim(),lead:lead.value,done:done.value==='yes'});
 });
 field(form,'Scouting staff notes','notes',data.notes,'textarea',800);
 if(game.us!=null)field(form,'Postgame review and adjustments','review',data.review,'textarea',800);
 submit(form,'Save game plan',async values=>{
  const next={...data,matchups:matchups(),goals:goals(),tasks:tasks()};
  for(const key of [...Object.keys(sections),'notes','review'])if(key in values)next[key]=values[key].trim();
  await save(validate(next),version);
 });
}

function evidence(ctx,rows,area,record){
 const {game,db,program,results}=ctx;
 if(game.us==null)quickStart(area,record,ctx.edit);
 if(!rows.length){add(area,'p','No previous completed games found for this matchup.');return;}
 const stats=series(rows);
 add(area,'h3','Previous meetings · '+stats.record);
 add(area,'small','Same team and opponent across seasons. Earlier dates only.');
 const history=add(area,'details');
 add(history,'summary','All results · '+rows.length+' games');
 table(history,['Date','Site','Us','Them'],rows.map(r=>[r.day,r.site,r.us,r.them]));
 if(!results)return;
 const pool=rows.slice(0,10);
 const report=group(area,'scout-report');
 const load=button(area,'Analyze opponent',async()=>{
  load.disabled=true;
  const active=()=>report.isConnected&&ctx.panel.open;
  try{
   const logs=new Map();
   const result=await loadFinals(pool,m=>readFinal(db,program,m),active,n=>report.textContent='Checking '+n+' of '+pool.length,async m=>{
    const board=(await getDocFromServer(doc(db,'programs',program,'statBoards',m.id))).data();
    logs.set(m.id,board);
    return board;
   });
   if(!active())return;
   report.replaceChildren();
   const sample=pool.map(m=>meeting(m,result.games.find(g=>g.matchId===m.id),result.boards.has(m.id)?logs.get(m.id):null));
   opponentReport(report,sample,record,ctx.edit,game);
   if(result.issues.length){
    const notes=add(report,'details');add(notes,'summary','Coverage notes');
    table(notes,['Date','Opponent','Status'],result.issues);
   }
   load.hidden=true;
   report.scrollIntoView({block:'start'});
  }catch{report.textContent='Unable to analyze finals. Check results access and reconnect.';load.disabled=false;}
 },true);
 area.insertBefore(load,report);
}

function brief(ctx,record){
 const {game,root,coach,uid,save}=ctx;
 const {data,version,by}=record;
 const sheet=group(root,'p-sheet');
 printMast(sheet,game.team);
 const mast=group(sheet,'scout-mast');
 crest(group(mast,'club-badge'),ctx.identity);
 add(mast,'small','TEAM BRIEF  /  '+ctx.name+' · '+game.day+' · '+game.site);
 add(mast,'h2',game.team+' vs '+game.opponent);
 if(game.us!=null)add(sheet,'strong','Final · '+game.us+'–'+game.them);
 for(const [key,title] of Object.entries(sections)){
  if(!data[key])continue;
  const section=add(sheet,'article');
  add(section,'h3',title);
  add(section,'p',data[key]);
 }
 if(data.matchups.length){
  add(sheet,'h3','Matchups');
  for(const m of data.matchups){
   const box=add(sheet,'article');
   add(box,'strong',m.player+' · '+(m.defender||'Team coverage'));
   add(box,'p',m.coverage);
  }
 }
 if(data.goals.length){
  add(sheet,'h3','Objectives');
  for(const g of data.goals)add(sheet,'p',g.label+' · '+g.metric+' · '+g.direction+' '+g.target+(g.metric.endsWith('%')?'%':'')+
    (game.us==null?'':' · '+outcome(game,g)));
 }
 add(root,'p','Version '+version+' · Last saved by '+coach(by),'p-muted');
 const ops=actions(root);
 root.insertBefore(ops,root.firstChild);
 button(ops,'Edit game plan',()=>ctx.edit(data,version),true);
 button(ops,'Print team brief',()=>window.print());
 button(ops,'View team brief',()=>sheet.scrollIntoView({block:'start'}));
 if(ctx.startPractice&&game.us==null){
  practiceBridge(root,ctx,data);
  add(root,'p','Draft practice copies the five strategy sections into an editable agenda. Check the date and wording before sharing with all practice staff.','p-muted');
  button(root,'Draft practice',()=>{
   ctx.panel.close();
   ctx.startPractice(game.team,rehearsal(game,data));
  });
 }
 const staff=group(root,'p-private');
 button(ops,'Staff checklist',()=>staff.scrollIntoView({block:'start'}));
 add(staff,'h3','Scouting staff only');
 add(staff,'p',data.tasks.filter(t=>t.done).length+' of '+data.tasks.length+' assignments complete');
 for(const [i,t] of data.tasks.entries()){
  const box=add(staff,'article');
  add(box,'strong',(t.lead===uid?'Your task':coach(t.lead))+' · '+t.task);
  button(box,t.done?'Reopen task':'Mark complete',async e=>{
   e.target.disabled=true;
   const next=structuredClone(data);
   next.tasks[i].done=!t.done;
   try{await save(next,version);}
   catch(error){ctx.status.textContent=error.message;e.target.disabled=false;}
  });
 }
 if(data.notes)add(staff,'p',data.notes);
 if(data.review){add(staff,'h3','Postgame review');add(staff,'p',data.review);}
}

export function openScout(db,program,p,uid,games,initial,results,startPractice,assign){
 const panel=add(document.body,'dialog',null,'watch practice scout');
 panel.setAttribute('aria-label','Scouting');
 const bar=group(panel,'bar');
 const close=button(bar,'Close',()=>panel.close());
 add(bar,'strong','Scouting · '+p.name);
 const status=add(panel,'p','','p-muted');
 status.setAttribute('role','status');
 const root=group(panel,'p-root');
 const coach=id=>!id?'Unassigned':id===p.owner?'Head coach':p.staff?.[id]?.name||'Former staff';
 const staff=p.members.filter(id=>allowed(p,id,'scout')).map(id=>[id,coach(id)]);
 const order=list=>list.slice().sort((a,b)=>a.us==null&&b.us==null?a.day.localeCompare(b.day):
  a.us==null?-1:b.us==null?1:b.day.localeCompare(a.day));
 let ordered=order(games);
 const path=id=>doc(db,'programs',program,'scouts',id);
 let stop,editing=false,busy=false,latest=null,game,rows;
 const ctx={identity:brand(p),root,panel,teams:p.teams,startPractice,db,program,name:p.name,uid,results,coach,staff,status,save,show,edit};
 panel.context=JSON.stringify([p.staff,p.members,p.teams,p.season]);
 // A score arriving on a different device should not discard a draft.
 panel.updateSchedule=list=>{
  if(list===games)return;
  games=list;ordered=order(list);
  if(!game){if(ordered.length)select(ordered[0]);return;}
  const current=list.find(g=>g.id===game.id);
  if(!current){panel.close();return;}
  ctx.game=game=current;
  rows=previous(games,game);
  if(!editing&&!busy&&root.childElementCount)show();
 };
 panel.onclose=()=>{stop?.();panel.remove();};
 panel.oncancel=e=>{if(busy)e.preventDefault();};
 panel.onBackdrop=()=>{
  if(busy)return;
  if(!editing)panel.close();
  else if(confirm('Discard your unsaved game plan edits?'))show();
 };
 panel.showModal();
 function select(g){
  stop?.();
  ctx.game=game=g;
  rows=previous(games,g);
  latest=null;
  root.replaceChildren();
  status.textContent='Loading game plan…';
  stop=onSnapshot(path(g.id),{includeMetadataChanges:true},snap=>{
   if(game.id!==g.id||!panel.open||snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
   const current=snap.data();
   try{if(current)validate(current.data);}
   catch{root.replaceChildren();status.textContent='Invalid game plan. Contact the program owner.';return;}
   if(current?.version===latest?.version&&root.childElementCount)return;
   latest=current;
   if(editing||busy)status.textContent='A coach updated this plan. Save your notes separately before discarding edits.';
   else show();
  },()=>{if(game.id===g.id){root.replaceChildren();status.textContent='Cannot load this plan. Check scouting access and reopen online.';}});
 }
 function edit(data,version){
  editing=true;panel.scrollTop=0;
  status.textContent='Shared with scouting staff · Save before closing.';
  editor(ctx,data,version);
 }
 async function save(data,version){
  if(busy||!panel.open)throw Error('Reopen Scouting to continue.');
  const ref=path(game.id);
  const next={version:version+1,by:uid,at:serverTimestamp(),data};
  busy=true;close.disabled=true;root.inert=true;
  try{
   await runTransaction(db,async tx=>{
    const prior=(await tx.get(ref)).data();
    if((prior?.version??0)!==version)throw Error('Another coach saved changes. Copy your notes and reopen the plan.');
    tx.set(ref,next);
   });
   if(!panel.open)return;
   if((latest?.version??0)<=next.version)latest=next;
   show();
  }finally{busy=false;close.disabled=false;root.inert=false;}
 }
 function show(){
  editing=false;panel.scrollTop=0;
  root.replaceChildren();status.textContent='Shared with scouting staff · Online';
  const picker=field(root,'Matchup','game',game.id,ordered.map(g=>[g.id,label(g)]));
  picker.onchange=()=>select(ordered.find(g=>g.id===picker.value));
  const view=group(root,'p-view');
  if(latest){
   if(game.us==null)setupStatus(view,game,latest.data,assign?()=>{panel.close();assign(game.id);}:null,coach);
   brief({...ctx,root:view},latest);
  }
  else{
   add(view,'h2',game.team+' vs '+game.opponent);
   button(view,'Create game plan',()=>edit(blank(),0),true);
   if(rows.length){
    const source=field(view,'Earlier meeting','source',rows[0].id,rows.map(g=>[g.id,label(g)]));
    const hint=add(view,'p','Reuse strategy, objectives and tasks. Matchups, staff selections, results and notes reset.','p-muted');
    const copy=button(view,'Reuse previous plan',async()=>{
     copy.disabled=true;
     try{
      const old=(await getDocFromServer(path(source.value))).data();
      if(!view.isConnected||!panel.open)return;
      if(old)edit(rematch(validate(old.data)),0);
      else hint.textContent='No saved plan for this meeting.';
     }catch{hint.textContent='Could not load this plan.';}
     finally{copy.disabled=false;}
    });
   }
  }
  const history=group(view,'scout-history');
  evidence(ctx,rows,history,latest);
  if(latest)view.insertBefore(history,view.querySelector('.p-sheet'));
 }
 if(ordered.length)select(ordered.find(g=>g.id===initial)||ordered[0]);
 else status.textContent='Schedule a game to start scouting.';
 return panel;
}
