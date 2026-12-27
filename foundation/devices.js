import {doc,onSnapshot,runTransaction,serverTimestamp} from 'firebase/firestore';
import {duties,limit,presets,preset,station,decode,issue,available} from './device-data.js';
import {allowed} from './pilot-data.js';

function add(parent,tag,text,cls){
 const el=document.createElement(tag);
 if(text!=null)el.textContent=text;
 if(cls)el.className=cls;
 parent.append(el);
 return el;
}
function button(parent,label,action,cls){
 const b=add(parent,'button',label,cls);
 b.type='button';b.onclick=action;return b;
}
function read(key){
 try{return localStorage.getItem(key);}catch{return null;}
}
function remember(key,value){
 try{localStorage.setItem(key,value);}catch{}
}

export function openDevices(db,program,game,p,uid,launch){
 const owner=uid===p.owner,ref=doc(db,'programs',program,'devicePlans',game.id);
 const template='device-template:'+uid+':'+program;
 const last='device-station:'+uid+':'+program+':'+game.id;
 const panel=add(document.body,'dialog',null,'devices');
 panel.setAttribute('aria-label','GameDay Device Setup');
 const context=JSON.stringify([p.staff,p.members]);
 panel.matchesContext=(next,games)=>next&&context===JSON.stringify([next.staff,next.members])&&
  games.some(g=>g.id===game.id&&g.us==null);
 const header=add(panel,'div',null,'device-head');
 const title=add(header,'div');
 add(title,'small',game.team+' vs '+game.opponent+' · '+game.day);
 add(title,'h2','GameDay Device Setup');
 const feed=add(header,'div','Checking live feed…','device-feed');
 const close=button(header,'Close',()=>{if(!warn())panel.close();});
 const body=add(panel,'div',null,'device-body');
 const message=add(panel,'div','Loading assignments…','device-message');
 message.setAttribute('role','status');
 let published=null,version=0,draft=null,base=0,saving=false,dirty=false;
 const person=id=>id===p.owner?'Head coach':!id?'Any viewer':
  !p.members.includes(id)?'Former staff':p.staff?.[id]?.name||'Staff '+(p.members.indexOf(id)+1);
 const warn=()=>dirty&&!confirm('Discard unpublished assignments?');

 panel.oncancel=e=>{if(saving||warn())e.preventDefault();};
 function begin(rows){
  draft=rows;dirty=false;base=version;draw();
 }
 function countLabel(rows){
  return rows.length===1?'Solo · One scorer':'One scorer · '+(rows.length-1)+(rows.length===2?' viewer':' viewers');
 }
 function change(){
  dirty=true;
  message.textContent=issue(draft,p)||'Ready to publish · '+countLabel(draft);
 }
 function replace(rows){
  if(warn())return;
  draft=rows;dirty=true;draw();
 }
 async function publish(){
  const rows=draft.map(r=>({...r,name:r.name.trim()}));
  const error=issue(rows,p);
  if(error){message.textContent=error;return;}
  if(saving)return;
  const expected=base,payload=JSON.stringify(rows);
  saving=true;body.inert=true;close.disabled=true;message.textContent='Publishing…';
  try{
   await runTransaction(db,async tx=>{
    const data=(await tx.get(ref)).data();
    if((data?.version??0)!==expected)throw Error('conflict');
    tx.set(ref,{payload,version:expected+1,at:serverTimestamp()});
   });
   remember(template,payload);
   if(version<=expected){version=expected+1;published=rows;}
   draft=null;dirty=false;draw();
  }catch(e){
   message.textContent=e.message==='conflict'?'Another iPad published a newer plan. Close and reopen Device setup.':
    'Could not publish. Check your connection and program access, then retry.';
  }finally{saving=false;body.inert=false;close.disabled=false;}
 }
 function select(card,label,options,value,apply){
  const field=add(card,'label',label),menu=add(field,'select');
  for(const [key,text] of options)menu.add(new Option(text,key));
  menu.value=value;menu.onchange=()=>apply(menu.value);
 }
 function editor(card,r,i){
  const field=add(card,'label','Device name'),name=add(field,'input');
  name.maxLength=32;name.value=r.name;
  name.oninput=()=>{r.name=name.value;change();};
  select(card,'Responsibility',Object.entries(duties).map(([key,[label]])=>[key,label]),r.role,role=>{
   const scorer=draft.find(d=>d.role==='scorer');
   if(role==='scorer'&&scorer)scorer.role=r.role;
   r.role=role;dirty=true;draw();
  });
  const people=p.members.map(id=>[id,person(id)+(uid===id?' · You':'')+
   (r.role==='scorer'&&!allowed(p,id,'results')?' · No results access':'')]);
  if(r.user&&!p.members.includes(r.user))people.push([r.user,'Former staff']);
  select(card,'Assigned to',[['',r.role==='scorer'?'Select scorer':'Any viewer'],...people],r.user,id=>{r.user=id;change();});
  add(card,'p',duties[r.role][1]);
  if(draft.length>1)button(card,'Remove '+(i+1),()=>{draft.splice(i,1);dirty=true;draw();},'device-remove');
 }
 function assigned(card,r,i){
  const mine=available(r,p,uid),scoring=r.role==='scorer';
  add(card,'h3',r.name);
  add(card,'strong',duties[r.role][0]);
  add(card,'p',person(r.user)+(r.user===uid?' · You':''));
  add(card,'p',duties[r.role][1]);
  if(mine&&!issue(published,p)){
   const key=JSON.stringify([version,i]);
   button(card,scoring?'Start / resume':'Open '+duties[r.role][0],()=>{
    if(scoring&&live?.writer&&live.writer!==uid){
     message.textContent='Another account has shared this game. Check Watch live and use Cloud recovery for a handoff.';
     return;
    }
    if(scoring&&!confirm('Continue on the only scoring iPad? If switching devices, cancel and use Cloud recovery after the first tracker syncs.'))return;
    remember(last,key);panel.close();launch(r.role);
   },'primary');
   if(read(last)===key)add(card,'small','Last opened here');
  }
 }
 function draw(){
  body.replaceChildren();
  const rows=draft||published;
  if(!rows){
   add(body,'h3','Waiting for the head coach');
   add(body,'p','The assignments will appear here when published. You can still use Watch live from Game Day.');
   message.textContent='No assignments yet';return;
  }
  const bar=add(body,'div',null,'device-tools');
  if(draft){
   for(const [label,count] of Object.entries(presets))
    button(bar,label+' · '+count,()=>replace(preset(count,p,uid)));
   const previous=decode(read(template));
   if(previous)button(bar,'Reuse last setup',()=>replace(previous));
  }else if(owner)button(bar,'Edit assignments',()=>begin(decode(JSON.stringify(published))));
  add(body,'p',draft?'Name each iPad and assign one scorer with results access. Viewers can share a role. Publishing does not change staff permissions.':
   'Open your station on the matching iPad. Only the scorer enters plays. Viewers need the scorer to tap Share live. Changing assignments does not transfer a game.');
  const grid=add(body,'div',null,'device-grid');
  rows.forEach((r,i)=>{
   const card=add(grid,'div',null,'device-card');
   add(card,'small',String(i+1).padStart(2,'0')+'  /  '+(r.role==='scorer'?'Play entry':'Live viewer'));
   if(draft)editor(card,r,i);else assigned(card,r,i);
  });
  if(draft){
   const actions=add(body,'div',null,'device-tools device-save');
   if(rows.length<limit)button(actions,'+ Add iPad',()=>{
    let n=rows.length;
    while(rows.some(r=>r.name===station(n).name))n++;
    draft.push(station(n));dirty=true;draw();
    body.querySelector('.device-card:last-child input').focus();
   });
   if(version)button(actions,'Cancel',()=>{if(!warn())begin(null);});
   button(actions,'Publish setup',publish,'primary');
   message.textContent=issue(rows,p)||'Ready to publish · '+countLabel(rows);
  }else message.textContent=issue(rows,p)||'Published · '+countLabel(rows)+' · Plan '+version;
 }
 panel.showModal();
 const stop=onSnapshot(ref,{includeMetadataChanges:true},snap=>{
  if(!panel.open||snap.metadata.hasPendingWrites)return;
  if(snap.metadata.fromCache){
   message.textContent='Waiting for a connection to verify assignments.';
   body.inert=true;return;
  }
  body.inert=saving;
  const data=snap.data();
  version=data?.version||0;
  published=decode(data?.payload);
  if(saving)return;
  if(draft&&dirty){
   message.textContent=base!==version?'Newer plan available. Close and reopen before editing.':issue(draft,p)||'Unpublished changes';
   return;
  }
  begin(!published&&owner?preset(p.members.length===1?1:2,p,uid):null);
 },()=>{
  body.replaceChildren();message.textContent='Assignments unavailable. Check your connection and program access.';
 });
 // A feed indicates who shared the game, not which physical tablet is online.
 let live=null,cached=true,failed=false;
 function refresh(){
  const time=live?.at?.toMillis();
  const age=time?Math.max(0,Math.floor((Date.now()-time)/1000)):0;
  feed.textContent=failed?'Feed unavailable':!navigator.onLine?'Offline':cached?'Checking live feed…':
   !time?'Waiting for Share live':(age>35?'Delayed':'Live')+' · '+person(live.writer)+' · '+age+'s ago';
 }
 const unwatch=onSnapshot(doc(db,'programs',program,'live',game.id),{includeMetadataChanges:true},snap=>{
  live=snap.data();cached=snap.metadata.fromCache;refresh();
 },()=>{failed=true;refresh();});
 const timer=setInterval(refresh,1000);
 panel.onclose=()=>{clearInterval(timer);unwatch();stop();panel.remove();};
 return panel;
}
