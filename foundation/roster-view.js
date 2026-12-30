import {canLeave,resetEdits} from '../offline-app/src/outside.js';
import {clubMarks} from './identity.js';
import {playerIdentity} from './player-identity.js';
import {brand,crest} from './branding.js';
import {previewRoster} from './roster-import.js';
import {readDocument,formats,help,pasteBox,pasted} from './document-import.js';
import {template,downloadRoster} from './roster-workbook.js';
import {readFinal,applyLinks,saveLinks,planSeason,rollSeason,archives} from './continuity.js';
import {roster} from '../offline-app/dist/model.js';
import {court,plottedShots} from '../offline-app/dist/court.js';
import {loadFinals,scheduleKey} from './season-data.js';
import {lineup,assignments,readDirectory,saveDirectory,career,summary,statuses,positions} from './roster-data.js';

function add(parent,tag,text){
 const el=document.createElement(tag);
 if(text!=null)el.textContent=text;
 parent.append(el);
 return el;
}
function button(parent,label,click){
 const el=add(parent,'button',label);
 el.type='button';
 el.onclick=click;
 return el;
}
function input(parent,label,key,value,options){
 const wrapper=add(parent,'label',label);
 const el=add(wrapper,options?'select':'input');
 el.name=key;
 if(options)for(const option of options)el.add(new Option(option,option));
 el.value=value;
 return el;
}
function table(parent,heading,rows){
 const wrap=add(parent,'div');
 wrap.className='scroll-table';
 wrap.tabIndex=0;
 const el=add(wrap,'table');
 for(const [i,row] of [heading,...rows].entries()){
  const tr=add(el,'tr');
  for(const cell of row)add(tr,i?'td':'th',cell);
 }
}
const shirts=p=>assignments(p).map(a=>a.team+' #'+a.jersey).join(' · ');
const badge=p=>p.name+' · '+shirts(p)+' · '+p.id.slice(0,8);

function profile(body,person,program,{games,issues},school,db,owner){
 const rows=career(games,program,person.id);
 const title=add(body,'div');
 title.className='hero club-profile';
 const badge=add(title,'div');badge.className='club-badge';crest(badge,{...brand(school),logo:clubMarks(person.team)[0]||brand(school).logo});
 const bio=add(title,'div');
 add(bio,'small',school.name+' · '+person.status+' · ID '+person.id.slice(0,8));
 add(bio,'h2',person.name);
 add(bio,'div',[shirts(person),person.position,person.year&&'Class of '+person.year].filter(Boolean).join(' · '));
 playerIdentity({db,program,person,owner,hero:title});
 add(body,'p',rows.length+(rows.length===1?' linked roster entry':' linked roster entries')+' across '+games.length+' usable '+(games.length===1?'final':'finals')+'. Only exact player IDs count. Older unlinked games stay separate.');
 if(issues.length){
  const details=add(body,'details');
  add(details,'summary','Review '+issues.length+' backup and score notices');
  table(details,['Date','Opponent','Status'],issues);
 }
 if(rows.length){
  const fields=['Listed','Credited','Pts','FG','2FG','3FG','FT','OREB','DREB','TO','PF'];
  const totals=summary(rows);
  const cards=add(body,'div');
  cards.className='counts';
  for(const [name,value] of [['Listed',rows.length],['Points',totals[2]],['Rebounds',totals[1]?totals[7]+totals[8]:'—']])
   add(add(cards,'div',name),'b',value);
  const credited=rows.filter(r=>r.totals);
  if(credited.length){
   const best=credited.reduce((best,row)=>row.totals.points>best.totals.points?row:best);
   add(body,'p','Scoring high · '+best.totals.points+' pts vs '+best.opponent+' · '+best.day+' · '+(totals[2]/credited.length).toFixed(1)+' pts per credited game').className='player-high';
  }
  add(body,'h3','Career and season totals');
  const groups=new Map();
  for(const row of rows){
   const key=JSON.stringify([row.season,row.team]);
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(row);
  }
  table(body,['Season / team',...fields],[['Career',...totals],...[...groups.values()].map(list=>
   [(list[0].season||'Unlabeled')+' · '+list[0].team,...summary(list)])]);
  add(body,'p','Listed means the player was on the roster. Credited means someone recorded a stat for them. A player can still have played without recording a stat. Games with tracking gaps: '+rows.filter(r=>r.gaps).length+'.');
  if(rows.length>5){
   add(body,'h3','Recent development');
   table(body,['Roster entries',...fields],[['Latest five',...summary(rows.slice(0,5))],['Previous group',...summary(rows.slice(5,10))]]);
  }
  add(body,'h3','Game log');
  table(body,['Date','Team','Opponent','#',...fields.slice(2)],rows.map(r=>[r.day,r.team,r.opponent,r.jersey,...summary([r]).slice(2)]));
  for(const line of new Set(rows.map(r=>r.line))){
   const shots=plottedShots(rows.filter(r=>r.line===line).flatMap(r=>r.shots));
   if(!shots.length)continue;
   const chart=add(body,'figure');
   add(chart,'figcaption',line+' · '+shots.length+' located shots · ● Made · × Missed');
   add(chart,'div').innerHTML=court(shots,line);
  }
 }
 add(body,'h3','Player evaluation');
 add(body,'p','Print before leaving this profile. These notes are erased when you leave.').className='no-print';
 for(const label of ['Strengths','Development priority','Next practice goal']){
  const field=add(body,'label',label);
  const note=add(field,'textarea');
  note.maxLength=600;
  const printed=add(field,'div');
  printed.className='print-note';
  note.oninput=()=>printed.textContent=note.value;
 }
 button(body,'Print evaluation',()=>window.print()).className='primary';
}

export function openPlayers(db,program,p,owner,schedule,startUpload=false,initial=''){
 const panel=add(document.body,'dialog');
 panel.className='watch directory';
 panel.setAttribute('aria-label','Program players');
 const signature=scheduleKey(schedule);
 panel.matchesSchedule=games=>scheduleKey(games)===signature;
 const bar=add(panel,'div');
 bar.className='bar';
 button(bar,'Close',()=>panel.close());
 add(bar,'strong',p.name+' · Players');
 const body=add(panel,'div');
 const teams=p.teams||[];
 let directory,loaded,team=teams.includes(initial)?initial:'',status='',search='',generation=0;
 panel.onclose=()=>panel.remove();
 panel.showModal();
 let saving=false,inPlayer=false;
 panel.onBackdrop=()=>{
  if(saving)return;
  if(!inPlayer)return panel.close();
  if(canLeave(panel))list();
 };
 function screen(){
  resetEdits(panel);
  inPlayer=true;saving=false;
  body.replaceChildren();
  panel.scrollTop=0;
  return ++generation;
 }
 async function show(person){
  const token=screen();
  button(body,'Back to players',list);
  const active=()=>panel.open&&generation===token;
  const message=add(body,'p','Checking game history…');
  message.setAttribute('role','status');
  try{
   if(!loaded){
    const finals=schedule.filter(g=>g.us!=null);
    const result=await loadFinals(finals,g=>readFinal(db,program,g),
     active,n=>message.textContent='Checking finals · '+n+' / '+finals.length);
    if(!active())return;
    loaded=result;
   }
   message.remove();
   if(person)profile(body,person,program,loaded,p,db,owner);
   else reviewLinks();
  }catch{
   if(active())message.textContent='Can’t open this player. Check Wi-Fi and ask the head coach if you have access to results.';
  }
 }
 function capacity(root,players,selected){
  root.replaceChildren();root.className='roster-capacity';
  for(const name of selected?[selected]:teams){
   const used=lineup(players,name).length;
   const row=add(root,'div');
   add(row,'strong',name);
   add(row,'small',used+' / 20 active · '+(used===20?'Full':(20-used)+' open'));
   const bar=add(row,'progress');bar.max=20;bar.value=used;
   bar.setAttribute('aria-label',name+' active players');
  }
 }
 function edit(person,bulk=false){
  screen();
  add(body,'h2',bulk?'Paste team roster':person?'Edit player':'Add player');
  add(body,'p','Edit an existing player for promotions and number changes. Previous game rosters stay intact.');
  const form=add(body,'form');
  const selectedTeam=input(form,'Team','team',person?.team||team||teams[0],teams);
  const slots=add(form,'div');
  selectedTeam.onchange=()=>capacity(slots,directory.players,selectedTeam.value);
  selectedTeam.onchange();
  const extras=[];
  if(bulk){
   const box=add(add(form,'label','One new player per line, for example 12, Jordan Lee'),'textarea');
   box.name='rows';box.required=true;box.rows=8;
   const tally=add(form,'small','');
   box.oninput=()=>{
    const n=box.value.split(/\r?\n/).filter(s=>s.trim()).length;
    const open=20-lineup(directory.players,selectedTeam.value).length;
    tally.textContent=n+' new players · '+(n>open?(n-open)+' over capacity':(open-n)+' remaining after paste');
   };
   selectedTeam.addEventListener('change',box.oninput);box.oninput();
  }else{
   const name=input(form,'Player name','name',person?.name||'');
   name.required=true;name.maxLength=80;
   const jersey=input(form,'Jersey','jersey',person?.jersey||'');
   jersey.required=true;jersey.inputMode='numeric';jersey.maxLength=3;
   input(form,'Position','position',person?.position||positions[0],positions);
   const year=input(form,'Graduation year (optional)','year',person?.year||'');
   year.inputMode='numeric';year.maxLength=4;
   input(form,'Status','status',person?.status||'Active',statuses);
   if(teams.length>1){
    const group=add(form,'details');
    add(group,'summary','Additional teams');
    add(group,'p','Enter a number on each additional team. Leave the primary team blank here. Clear a number to remove that assignment.');
    for(const squad of teams){
     const number=input(group,squad+' jersey','',person?.extra?.find(x=>x.team===squad)?.jersey||'');
     number.inputMode='numeric';number.maxLength=3;
     extras.push({team:squad,number});
    }
    group.open=!!person?.extra?.length;
   }
  }
  const alert=add(form,'p');
  alert.setAttribute('role','alert');
  const save=add(form,'button',bulk?'Add roster':'Save player');
  const cancel=button(body,'Cancel',list);
  form.onsubmit=async e=>{
   e.preventDefault();
   if(save.disabled)return;
   saving=save.disabled=cancel.disabled=true;
   try{
    const values=Object.fromEntries(new FormData(form));
    const changes=bulk?roster(values.rows).map(row=>({...row,id:crypto.randomUUID(),team:values.team,year:'',position:positions[0],status:'Active'})):
     [{...values,name:values.name.trim(),id:person?.id||crypto.randomUUID(),
       extra:extras.filter(a=>a.number.value.trim()).map(a=>({team:a.team,jersey:a.number.value.trim()}))}];
    if(!changes.length)throw Error('Enter at least one player.');
    const players=directory.players.filter(row=>row.id!==person?.id).concat(changes);
    directory=await saveDirectory(db,program,teams,directory.version,players);
    if(panel.open){team=status=search='';list();}
   }catch(err){
    alert.textContent=err.code?'Unable to save. Check owner access and connection.':err.message;
    saving=save.disabled=cancel.disabled=false;
   }
  };
 }
 function reviewLinks(){
  add(body,'h2','Review game links');
  add(body,'p','Choose a locked final. Only career and linked season totals change. Original plays, rosters and scores remain intact.');
  if(loaded.issues.length)table(body,['Date','Opponent','Coverage'],loaded.issues);
  const games=loaded.games.filter(g=>g.ourRoster.length&&(!g.rosterProgram||g.rosterProgram===program));
  if(!games.length){add(body,'p','No backed-up finals with roster entries to review.');return;}
  const picker=add(add(body,'label','Saved game'),'select');
  for(const [i,g] of games.entries()){
   const missing=g.ourRoster.filter(row=>!row.playerId).length;
   picker.add(new Option(g.gameDate+' · '+g.team+' vs '+g.opponent+' · '+g.finalScore.our+'–'+g.finalScore.opponent+' · '+missing+' unlinked',String(i)));
  }
  const area=add(body,'div');
  function draw(){
   const game=games[Number(picker.value)],original=game.original||game;
   area.replaceChildren();
   const choices=[];
   for(const row of original.ourRoster){
    const key=row.jersey;
    const label=add(area,'label','#'+key+' · '+row.name);
    const field=add(label,'select');
    const initial=original.rosterProgram===program&&row.playerId;
    const person=directory.players.find(p=>p.id===initial);
    field.add(new Option('Original · '+(person?badge(person):'Unlinked'),'original'));
    if(initial)field.add(new Option('Remove credit','none'));
    for(const p of directory.players)if(p.id!==initial)field.add(new Option(badge(p),p.id));
    field.value=Object.hasOwn(game.changes,key)?game.changes[key]??'none':'original';
    choices.push({key,field,before:field.value});
   }
   const preview=add(area,'div');
   preview.setAttribute('role','status');
   const check=button(area,'Preview links',()=>{
    preview.replaceChildren();
    const changes={},diff=[];
    for(const {key,field,before} of choices){
     if(field.value!=='original')changes[key]=field.value==='none'?null:field.value;
     if(field.value!==before)diff.push(['#'+key,[...field.options].find(o=>o.value===before)?.text,field.selectedOptions[0].text]);
    }
    if(!diff.length){preview.textContent='No changes selected.';return;}
    try{applyLinks(original,program,changes);}catch(err){preview.textContent=err.message;return;}
    table(preview,['Game jersey','Before','After'],diff);
    const save=button(preview,'Confirm links',async()=>{
     const controls=body.querySelectorAll('button,select');
     saving=true;controls.forEach(el=>el.disabled=true);
     try{
      await saveLinks(db,program,game,changes,directory);
      loaded=null;
      if(panel.open){list();add(body,'aside','Links saved. Choose Original and confirm to undo.');}
     }catch(err){
      saving=false;controls.forEach(el=>el.disabled=false);
      save.disabled=true;
      add(preview,'p',err.code?'Could not save links. Reopen Players and try again.':err.message);
     }
    });
    save.className='primary';
   });
   area.insertBefore(check,preview);
   area.onchange=()=>preview.replaceChildren();
  }
  picker.onchange=draw;
  draw();
 }
 async function history(){
  const token=screen();
  button(body,'Back to players',list);
  add(body,'h2','Roster archives');
  const note=add(body,'p','Loading…');
  try{
   const records=await archives(db,program);
   if(!panel.open||token!==generation)return;
   note.textContent=records.length?'Saved before each rollover.':'No rollovers yet.';
   for(const record of records){
    const box=add(body,'details');
    add(box,'summary',record.season+' → '+record.next+' · '+record.at.toDate().toLocaleDateString());
    table(box,['Name','Assignments','Class','Status'],record.players.map(x=>[x.name,shirts(x),x.year,x.status]));
   }
  }catch{note.textContent='Could not load archives. Check your connection and owner permissions.';}
 }
 function rollover(){
  screen();
  button(body,'Back to players',list);
  add(body,'h2','Season rollover');
  add(body,'p','Archive '+p.season+' and start a new season. Existing games keep their saved labels. Unplayed games use the new label when started. Check any games still in progress first.');
  const form=add(body,'div');
  const next=input(form,'New season','season','');
  next.maxLength=30;
  const year=input(form,'Graduating class (optional)','year','');
  year.maxLength=4;year.inputMode='numeric';
  const fields=[];
  const proposals=add(form,'div');
  const preview=add(form,'div');
  preview.setAttribute('role','status');
  const batch=button(form,'Mark graduating class',()=>{
   if(!/^20\d{2}$/.test(year.value)){preview.textContent='Enter a four-digit graduation year.';return;}
   let n=0;
   for(const field of fields)if(field.player.year===year.value){field.status.value='Graduated';n++;}
   preview.textContent=n+' marked in this draft. Review before saving.';
  });
  form.insertBefore(batch,proposals);
  add(proposals,'p','Choose promotions and jerseys. Additional teams carry forward unless promoted to primary. Graduating clears additional assignments.');
  for(const player of directory.players.filter(p=>p.status!=='Graduated')){
   const row=add(proposals,'article');
   add(row,'strong',player.name+' · '+shirts(player)+(player.year?' · '+player.year:''));
   const controls=add(row,'div');
   controls.className='roster-grid';
   const team=input(controls,'Primary team','team',player.team,teams);
   const jersey=input(controls,'Jersey','jersey',player.jersey);
   jersey.inputMode='numeric';jersey.maxLength=3;
   const status=input(controls,'Status','status',player.status,statuses);
   fields.push({player,team,jersey,status});
  }
  form.oninput=()=>preview.replaceChildren();
  const check=button(form,'Preview rollover',()=>{
   preview.replaceChildren();
   const moves=new Map(fields.map(x=>[x.player.id,{team:x.team.value,jersey:x.jersey.value.trim(),status:x.status.value}]));
   let plan;
   try{plan=planSeason(directory,teams,p.season,next.value,moves);}catch(err){preview.textContent=err.message;return;}
   add(preview,'h3',p.season+' → '+plan.season);
   const desc=x=>shirts(x)+' · '+x.status;
   const changes=plan.next.players.flatMap((x,i)=>{
    const before=desc(directory.players[i]);
    return before===desc(x)?[]:[[x.name,before,desc(x)]];
   });
   if(changes.length)table(preview,['Player','Before','After'],changes);
   else add(preview,'p','All players keep their assignments.');
   add(preview,'p',plan.next.players.filter(x=>x.status==='Active').length+' active players. This saves a permanent roster archive and changes the program season.');
   const save=button(preview,'Archive and start season',async()=>{
    const controls=body.querySelectorAll('button,input,select');
    saving=true;controls.forEach(el=>el.disabled=true);
    try{
     await rollSeason(db,program,p.season,directory,plan);
     if(panel.open)panel.close();
    }catch(err){
     saving=false;controls.forEach(el=>el.disabled=false);
     save.disabled=true;
     add(preview,'p',err.code?'Rollover failed. Check owner access and connection.':err.message);
    }
   });
   save.className='primary';
  });
  form.insertBefore(check,preview);
 }
 function upload(){
  const token=screen();
  const active=()=>panel.open&&generation===token;
  const back=button(body,'Back to players',list);
  add(body,'h2','Import roster');
  add(body,'p','Choose your existing roster or paste a table. Use the current roster export for changes by player ID. Omitted players stay in the directory.');
  const tools=add(body,'div');tools.className='roster-grid';
  const blank=add(tools,'a','Download blank template');
  blank.href=template;blank.download=template;
  if(directory.players.length)button(tools,'Download current roster',async()=>{
   try{await downloadRoster(directory.players);}
   catch{message.textContent='Download failed. Reconnect and reopen Players.';}
  });
  add(body,'p','Use the current roster to change names or numbers. Keep player IDs intact. Blank optional fields keep existing values. Secondary teams stay in place. Keep downloaded files private.');
  const group=input(body,'Default team','defaultTeam',team||teams[0],teams);
  const slots=add(body,'div');
  capacity(slots,directory.players,group.value);
  group.addEventListener('change',()=>capacity(slots,directory.players,group.value));
  const picker=input(body,'Roster file','workbook','');
  picker.type='file';picker.accept=formats;
  add(body,'p',help);
  const paste=pasteBox(body,picker);
  const usePaste=button(paste.parentElement.parentElement,'Read pasted roster',()=>check());
  const message=add(body,'p','The workbook stays on this device. Only confirmed player records are saved.');
  message.setAttribute('role','status');
  const preview=add(body,'div');
  let run=0;
  async function check(){
   const request=++run;
   preview.replaceChildren();message.textContent='';
   const chosen=picker.files[0]||(paste.value.trim()?pasted(paste.value):null);
   if(!chosen)return;
   message.textContent='Reading roster…';
   try{
    const records=await readDocument(chosen,'roster',p,group.value,panel);
    if(!active()||request!==run)return;
    const {players,changes}=previewRoster(records,directory.players,teams,group.value);
    const count=action=>changes.filter(c=>c.action===action).length;
    message.textContent=count('Add')+' new · '+count('Update')+' updated · '+count('Keep')+' unchanged';
    add(preview,'strong','After import');
    capacity(add(preview,'div'),players,'');
    const describe=p=>[p.team,'#'+p.jersey,p.name,p.position,p.year,p.status].filter(Boolean).join(' · ');
    table(preview,['Row','Action','Roster entry','Before'],changes.map(c=>[c.line,c.action,describe(c.next),c.action==='Update'?describe(c.old):'—']));
    const n=changes.length-count('Keep');
    if(!n){add(preview,'p','Roster already matches. Nothing to save.');return;}
    const save=button(preview,'Save roster changes',async()=>{
     saving=usePaste.disabled=paste.disabled=save.disabled=back.disabled=picker.disabled=group.disabled=true;
     message.textContent='Saving roster…';
     try{
      directory=await saveDirectory(db,program,teams,directory.version,players);
      if(!active())return;
      team=status=search='';list();
      const done=add(body,'p','Saved '+n+' roster changes.');
      done.setAttribute('role','status');body.prepend(done);
     }catch(err){message.textContent=err.code?'Save failed. Check access and connection.':err.message;}
     finally{saving=usePaste.disabled=paste.disabled=save.disabled=back.disabled=picker.disabled=group.disabled=false;}
    });
    save.className='primary';
   }catch(err){if(request===run&&active())message.textContent=err.message;}
  }
  picker.onchange=group.onchange=check;
  picker.addEventListener('pastechange',()=>{run++;preview.replaceChildren();message.textContent='';});
 }
 function list(){
  screen();inPlayer=false;
  if(!teams.length){add(body,'p','Add a team under Teams first.');return;}
  const controls=add(body,'div');
  controls.className='roster-grid';
  if(owner){
   button(controls,'Import roster',upload).className='primary';
   button(controls,'Add player',()=>edit());
   button(controls,'Paste roster',()=>edit(null,true));
   if(directory.players.length){
    button(controls,'Review game links',()=>show(null));
    button(controls,'Season rollover',rollover);
   }
   button(controls,'Roster archives',history);
  }
  function filter(label,key,items,value){
   const field=input(controls,label,key,value,items);
   field.add(new Option('All',''),0);
   field.value=value;
   return field;
  }
  const group=filter('Team','team',teams,team);
  const state=filter('Status','status',statuses,status);
  const slots=add(body,'div');
  const query=input(body,'Find by name or number','query',search);
  query.type='search';
  const count=add(body,'strong');
  add(body,'p','Each team can carry 20 active players. Inactive and graduated players stay in the directory without taking a spot. New games use the active roster. Opening a profile checks up to '+schedule.filter(g=>g.us!=null).length+' private finals across all teams once per visit.');
  const rows=add(body,'div');
  function draw(){
   if(!slots.childElementCount||group.value!==team)capacity(slots,directory.players,group.value);
   team=group.value;status=state.value;search=query.value;
   const jersey=p=>assignments(p).find(a=>a.team===team)?.jersey||p.jersey;
   const visible=directory.players.filter(x=>(!team||assignments(x).some(a=>a.team===team))&&(!status||x.status===status)&&
    (x.name+' '+shirts(x)).toLowerCase().includes(search.toLowerCase().trim()))
    .sort((a,b)=>(team?0:a.team.localeCompare(b.team))||Number(jersey(a))-Number(jersey(b))||
      jersey(a).localeCompare(jersey(b))||a.name.localeCompare(b.name));
   count.textContent=visible.length+' of '+directory.players.length+' players';
   rows.replaceChildren();
   for(const x of visible){
    const row=add(rows,'div');row.className='row';
    const info=add(row,'div');
    add(info,'strong','#'+jersey(x)+' · '+x.name);
    add(info,'br');
    add(info,'small',[shirts(x),x.position,x.year,x.status,'ID '+x.id.slice(0,8)].filter(Boolean).join(' · '));
    button(row,'Profile',()=>show(x));
    if(owner)button(row,'Edit',()=>edit(x));
   }
  }
  group.onchange=state.onchange=query.oninput=draw;
  draw();
 }
 add(body,'p','Loading players…');
 readDirectory(db,program,teams).then(data=>{
  if(panel.open){directory=data;if(owner&&startUpload&&teams.length)upload();else list();}
 }).catch(()=>{body.textContent='Unable to load the roster. Check connection, permissions and published rules.';});
 return panel;
}
