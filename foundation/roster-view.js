import {doc,getDocFromServer} from 'firebase/firestore';
import {roster} from '../offline-app/dist/model.js';
import {court,plottedShots} from '../offline-app/dist/court.js';
import {loadFinals,scheduleKey} from './season-data.js';
import {readDirectory,saveDirectory,career,summary,statuses,positions} from './roster-data.js';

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
function profile(body,person,program,{games,issues},school){
 const rows=career(games,program,person.id);
 const title=add(body,'div');
 title.className='hero';
 const bio=add(title,'div');
 add(bio,'small',school+' · '+person.status+' · ID '+person.id.slice(0,8));
 add(bio,'h2',person.name);
 add(bio,'div',[person.team,'#'+person.jersey,person.position,person.year&&'Class of '+person.year].filter(Boolean).join(' · '));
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
  add(body,'h3','Career and season totals');
  const groups=new Map();
  for(const row of rows){
   const key=JSON.stringify([row.season,row.team]);
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(row);
  }
  table(body,['Season / team',...fields],[['Career',...totals],...[...groups.values()].map(list=>
   [(list[0].season||'Unlabeled')+' · '+list[0].team,...summary(list)])]);
  add(body,'p','Listed means on the saved roster. Credited means at least one recorded statistical entry. Missing credits do not establish playing time. Games with tracking gaps: '+rows.filter(r=>r.gaps).length+'.');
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
 add(body,'p','Notes are for this printout only. Leaving the profile clears them.').className='no-print';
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

export function openPlayers(db,program,p,owner,schedule){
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
 let directory,loaded,team='',status='',search='',generation=0;
 panel.onclose=()=>panel.remove();
 panel.showModal();
 function screen(){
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
    const result=await loadFinals(finals,async g=>(await getDocFromServer(doc(db,'programs',program,'recovery',g.id))).data(),
     active,n=>message.textContent='Checking finals · '+n+' / '+finals.length);
    if(!active())return;
    loaded=result;
   }
   message.remove();
   profile(body,person,program,loaded,p.name);
  }catch{
   if(active())message.textContent='Unable to load the profile. Check results access and connectivity.';
  }
 }
 function edit(person,bulk=false){
  screen();
  add(body,'h2',bulk?'Paste team roster':person?'Edit player':'Add player');
  add(body,'p','Edit an existing player for promotions and number changes. Previous game rosters stay intact.');
  const form=add(body,'form');
  input(form,'Team','team',person?.team||team||teams[0],teams);
  if(bulk){
   const box=add(add(form,'label','One new player per line, for example 12, Jordan Lee'),'textarea');
   box.name='rows';box.required=true;box.rows=8;
  }else{
   const name=input(form,'Player name','name',person?.name||'');
   name.required=true;name.maxLength=80;
   const jersey=input(form,'Jersey','jersey',person?.jersey||'');
   jersey.required=true;jersey.inputMode='numeric';jersey.maxLength=3;
   input(form,'Position','position',person?.position||positions[0],positions);
   const year=input(form,'Graduation year (optional)','year',person?.year||'');
   year.inputMode='numeric';year.maxLength=4;
   input(form,'Status','status',person?.status||'Active',statuses);
  }
  const alert=add(form,'p');
  alert.setAttribute('role','alert');
  const save=add(form,'button',bulk?'Add roster':'Save player');
  const cancel=button(body,'Cancel',list);
  form.onsubmit=async e=>{
   e.preventDefault();
   if(save.disabled)return;
   save.disabled=cancel.disabled=true;
   try{
    const values=Object.fromEntries(new FormData(form));
    const changes=bulk?roster(values.rows).map(row=>({...row,id:crypto.randomUUID(),team:values.team,year:'',position:positions[0],status:'Active'})):
     [{...values,name:values.name.trim(),id:person?.id||crypto.randomUUID()}];
    if(!changes.length)throw Error('Enter at least one player.');
    const players=directory.players.filter(row=>row.id!==person?.id).concat(changes);
    directory=await saveDirectory(db,program,teams,directory.version,players);
    if(panel.open){team=status=search='';list();}
   }catch(err){
    alert.textContent=err.code?'Unable to save. Check owner access and connection.':err.message;
    save.disabled=cancel.disabled=false;
   }
  };
 }
 function list(){
  screen();
  if(!teams.length){add(body,'p','Add a team under Teams first.');return;}
  const controls=add(body,'div');
  controls.className='roster-grid';
  if(owner){
   button(controls,'Add player',()=>edit()).className='primary';
   button(controls,'Paste roster',()=>edit(null,true));
  }
  function filter(label,key,items,value){
   const field=input(controls,label,key,value,items);
   field.add(new Option('All',''),0);
   field.value=value;
   return field;
  }
  const group=filter('Team','team',teams,team);
  const state=filter('Status','status',statuses,status);
  const query=input(body,'Find by name or number','query',search);
  query.type='search';
  const count=add(body,'strong');
  add(body,'p','Active players fill new scheduled games. Opening a profile checks up to '+schedule.filter(g=>g.us!=null).length+' private finals across all teams once per visit.');
  const rows=add(body,'div');
  function draw(){
   team=group.value;status=state.value;search=query.value;
   const visible=directory.players.filter(x=>(!team||x.team===team)&&(!status||x.status===status)&&
    (x.name+' #'+x.jersey).toLowerCase().includes(search.toLowerCase().trim()))
    .sort((a,b)=>a.team.localeCompare(b.team)||Number(a.jersey)-Number(b.jersey)||a.name.localeCompare(b.name));
   count.textContent=visible.length+' of '+directory.players.length+' players';
   rows.replaceChildren();
   for(const x of visible){
    const row=add(rows,'div');row.className='row';
    const info=add(row,'div');
    add(info,'strong','#'+x.jersey+' · '+x.name);
    add(info,'br');
    add(info,'small',[x.team,x.position,x.year,x.status,'ID '+x.id.slice(0,8)].filter(Boolean).join(' · '));
    button(row,'Profile',()=>show(x));
    if(owner)button(row,'Edit',()=>edit(x));
   }
  }
  group.onchange=state.onchange=query.oninput=draw;
  draw();
 }
 add(body,'p','Loading players…');
 readDirectory(db,program,teams).then(data=>{
  if(panel.open){directory=data;list();}
 }).catch(()=>{body.textContent='Unable to load the roster. Check connection, permissions and published rules.';});
 return panel;
}
