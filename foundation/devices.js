import {gameColors} from './branding.js';
import {gameRoster} from './rotation.js';
import {lineup,validateDirectory} from './roster-data.js';
import {metrics,manual,publicGoals,sameGoal,requirements} from './objectives.js';
import {bindDevice} from './pairing.js';
import {managerContacts,isManager} from './manager-data.js';
import {shared,split,grantMap,categories,contributor} from './shared-data.js';
import {doc,getDocFromServer,onSnapshot,runTransaction,serverTimestamp} from 'firebase/firestore';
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

export function openDevices(db,program,game,p,uid,launch,editing=false){
 const owner=uid===p.owner,ref=doc(db,'programs',program,'devicePlans',game.id);
 const fixture=doc(db,'programs',program,'games',game.id);
 const board=doc(db,'programs',program,'statBoards',game.id);
 const access=doc(db,'programs',program,'managerAccess',game.id);
 const emails={};
 let devices={};
 const directory='operator-names:'+uid+':'+program;
 const savedNames=()=>{try{return JSON.parse(read(directory))||[];}catch{return [];}};
 let direct=editing,crew=game.crew||{},goals=[],dutiesByGoal=[],planGoals=[],showGoals=false;
 const source=doc(db,'programs',program,'scouts',game.id);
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
 add(title,'h2',owner?'Assign stats · iPad setup':'My iPad');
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
  draft=rows;dirty=false;base=version;
  goals=publicGoals(crew.goals?.length?crew.goals:planGoals);
  dutiesByGoal=goals.map((_,i)=>rows?.find(r=>r.user===crew['goal'+i])||rows?.find(r=>r.role==='scorer'));
  showGoals=goals.length>0;draw();
 }
 function countLabel(rows){
  if(shared(rows))return rows.length+' stations · '+rows.flatMap(r=>r.stats).length+' stats · '+(rows===draft?goals.length:crew.goals?.length||0)+' objectives';
  return rows.length===1?'Solo · One scorer':'One scorer · '+(rows.length-1)+(rows.length===2?' viewer':' viewers');
 }
 function operator(r){
  return isManager(r.user)?r.manager||'New manager':r.user?person(r.user):r.name;
 }
 function stationTile(b,r){
  b.replaceChildren();
  add(b,'small',r.name+'   /   '+(r.role==='scorer'?'Game lead':r.stats.length?'Stat entry':'Viewer'));
  add(b,'strong',operator(r));
  add(b,'span',r.stats.map(k=>categories[k]).join(' · ')||'No stats assigned');
  add(b,'b',r.stats.length?'Edit assignments →':'Choose stats →');
 }
 function change(){
  body.querySelectorAll('.assignment-list button').forEach((b,i)=>{
   stationTile(b,draft[i]);
  });
  const operators=body.querySelector('.clock-owner');
  if(operators)draft.forEach((r,i)=>operators.options[i].textContent=r.name+' · '+operator(r));
  body.querySelectorAll('.goal-owner').forEach(menu=>{
   draft.forEach((r,i)=>menu.options[i+1].textContent=operator(r)+' · '+r.name);
  });
  dirty=true;
  message.textContent=issue(draft,p)||'Ready to publish · '+countLabel(draft);
 }
 function replace(rows){
  if(warn())return;
  dutiesByGoal=dutiesByGoal.map(r=>rows.find(x=>r?.user&&x.user===r.user)||rows.find(x=>x.role==='scorer'));
  draft=rows;dirty=true;draw();
 }
 async function publish(){
  const rows=draft.map(r=>({...r,name:r.name.trim()}));
  let contacts;
  try{contacts=managerContacts(rows,emails,true);}catch(e){message.textContent=e.message;return;}
  const error=issue(rows,p);
  if(error){message.textContent=error;return;}
  if(saving)return;
  const next=shared(rows)?grantMap(rows,base+1):null;
  if(next){
   next.colors=gameColors(p);
   next.season=crew.season??p.season??'';
   next.goals=goals;
   for(const [i,g] of goals.entries())if(manual(g)){
    const r=dutiesByGoal[i];
    if(!draft.includes(r)||!r.user||(!isManager(r.user)&&!contributor(p,r.user))){
     message.textContent='Assign an operator for '+g.label;return;
    }
    next['goal'+i]=r.user;
   }
  }
  if(shared(published)&&!confirm('Change assignments on all iPads? First check that every iPad says Synced. Connected iPads will update automatically.'))return;
  if(shared(rows)&&!shared(published)&&!confirm('Use shared entry for this game? Start before recording any plays. This replaces the solo tracker for this matchup and cannot import an existing game.'))return;
  const expected=base,payload=JSON.stringify(rows);
  saving=true;body.inert=true;close.disabled=true;message.textContent='Publishing…';
  try{
   await runTransaction(db,async tx=>{
    const data=(await tx.get(ref)).data();
    if((data?.version??0)!==expected)throw Error('conflict');
    const scheduled=(await tx.get(fixture)).data();
    if(!scheduled||scheduled.us!=null||scheduled.crew&&!shared(rows))throw Error('conflict');
    if(shared(rows)){
     next.roster=scheduled.crew?.roster||[];
     if(!next.roster.length){
      const data=(await tx.get(doc(db,'programs',program,'directory','players'))).data();
      if(data)next.roster=gameRoster(lineup(validateDirectory(data,p.teams).players,scheduled.team));
     }
     const old=scheduled.crew?.managers?(await tx.get(access)).data()?.devices:{};
     devices=Object.fromEntries(Object.entries(old||{}).filter(([,d])=>rows.some(r=>r.user===d.operator&&!emails[r.user]&&published?.find(x=>x.user===r.user)?.manager===r.manager)));
     if(!scheduled.crew)tx.set(board,{events:{},version:expected+1,revision:0});
     tx.update(fixture,{crew:next});
     if(rows.some(r=>isManager(r.user))||scheduled.crew?.managers)
      tx.set(access,{contacts,devices,version:expected+1});
    }
    tx.set(ref,{payload,version:expected+1,at:serverTimestamp()});
   });
   if(next)crew=next;
   remember(directory,JSON.stringify([...new Set([...rows.filter(r=>isManager(r.user)).map(r=>r.manager),...savedNames()])].slice(0,40)));
   // A game-only invitation must never transfer to another matchup.
   remember(template,JSON.stringify(rows.map(r=>isManager(r.user)?{...r,user:'',manager:undefined}:r)));
   if(version<=expected){version=expected+1;published=rows;}
   draft=null;dirty=false;draw();
  }catch(e){
   message.textContent=e.message==='conflict'?'Another iPad published a newer plan. Close and reopen Assign stats.':
    'Assignments weren’t published. Check Wi-Fi and your access. If the single tracker already has a backup or live feed, keep using it for this game.';
  }finally{saving=false;body.inert=false;close.disabled=false;}
 }
 function select(card,label,options,value,apply){
  const field=add(card,'label',label),menu=add(field,'select');
  for(const [key,text] of options)menu.add(new Option(text,key));
  menu.value=value;menu.onchange=()=>apply(menu.value);
 }
 function goalEditor(){
  const group=add(body,'details',null,'goal-setup');
  group.open=showGoals;
  add(group,'summary','Game plan objectives · '+goals.length);
  group.ontoggle=()=>{if(group.isConnected)showGoals=group.open;};
  add(group,'p','Scorers see only the goals you choose here. Scouting notes stay private. After publishing, add a new goal to track something different.');
  goals.forEach((g,i)=>{
   const row=add(group,'div',null,'goal-row');
   add(row,'strong',g.label);
   add(row,'div',g.metric+' · '+g.direction+' '+g.target);
   if(manual(g)){
    const menu=add(add(row,'label','Track '+g.label),'select',null,'goal-owner');
    menu.add(new Option('Choose station',''));
    draft.forEach((r,n)=>menu.add(new Option(operator(r)+' · '+r.name,String(n))));
    menu.value=draft.includes(dutiesByGoal[i])?String(draft.indexOf(dutiesByGoal[i])):'';
    menu.onchange=()=>{dutiesByGoal[i]=draft[menu.value];change();};
   }else{
    const missing=requirements(g).filter(k=>!draft.some(r=>r.stats.includes(k)));
    add(row,'small',missing.length?'Assign '+missing.map(k=>categories[k]).join(', ')+' to grade this goal':'Automatic · from recorded stats');
   }
   if(!crew.goals?.[i])button(row,'Remove objective',()=>{goals.splice(i,1);dutiesByGoal.splice(i,1);dirty=true;draw();});
  });
  for(const g of planGoals){
   if(goals.some(item=>sameGoal(item,g)))continue;
   if(goals.some(item=>item.label===g.label)){
    add(group,'p',g.label+' has different settings in Scouting. Published targets stay fixed. Use a distinct label for a new objective.');
   }else if(goals.length<12){
    button(group,'Add from plan · '+g.label,()=>{
     goals.push({...g});dutiesByGoal.push(draft.find(r=>r.role==='scorer'));dirty=true;draw();
    });
   }else add(group,'p','Objective limit reached · '+g.label+' is not published.');
  }
  if(goals.length>=12)return;
  button(group,'+ Add objective',()=>{
   const edit=add(panel,'dialog',null,'objective-editor');
   add(edit,'h2','Game objective');
   const label=add(add(edit,'label','Objective name'),'input');label.maxLength=100;
   const measure=add(add(edit,'label','Measure'),'select');
   for(const key of metrics)measure.add(new Option(key,key));
   measure.value='Execution %';
   const comparison=add(add(edit,'label','Comparison'),'select');
   for(const d of ['At least','At most'])comparison.add(new Option(d,d));
   const target=add(add(edit,'label','Target'),'input');target.type='number';target.value=80;
   add(edit,'p','Execution % uses Yes ÷ (Yes + No). Coach tracked counts Yes answers. Best streak counts consecutive Yes answers. N/A is skipped.');
   const alert=add(edit,'div');alert.setAttribute('role','alert');
   button(edit,'Add to game',()=>{
    const value=target.valueAsNumber;
    if(!label.value.trim()||!Number.isInteger(value)||Math.abs(value)>999||
     (measure.value.endsWith('%')&&(value<0||value>100))){
     alert.textContent='Enter an objective and a whole target. Percentages must be 0–100.';return;
    }
    goals.push({label:label.value.trim(),metric:measure.value,direction:comparison.value,target:value});
    dutiesByGoal.push(draft.find(r=>r.role==='scorer'));edit.close();showGoals=true;dirty=true;draw();
   },'primary');
   button(edit,'Cancel',()=>edit.close());edit.onclose=()=>edit.remove();edit.showModal();
  });
 }
 function pickStats(r){
  const picker=add(panel,'dialog',null,'individual-stats');
  picker.setAttribute('aria-label','Individual assignments');
  add(picker,'small',r.name+' · THIS GAME');
  add(picker,'h2',operator(r));
  add(picker,'p','Tap a stat to assign it to this iPad. This moves it from the other iPad. Uncheck it to stop recording it. Tap Publish setup to update everyone.');
  const selection=new Set(r.stats);
  const area=add(picker,'div',null,'stat-choices');
  for(const [key,label] of Object.entries(categories)){
   if(key==='playClock')continue;
   const other=draft.find(row=>row!==r&&row.stats.includes(key));
   const field=add(area,'label'),input=add(field,'input');
   input.type='checkbox';input.checked=selection.has(key);
   const title=add(field,'div',label);
   if(other)add(title,'small','From '+operator(other));
   input.onchange=()=>input.checked?selection.add(key):selection.delete(key);
  }
  const summary=add(picker,'div',null,'duty-summary');
  summary.setAttribute('role','status');
  const review=()=>{
   const moved=[...selection].filter(k=>draft.some(row=>row!==r&&row.stats.includes(k)));
   const missing=['fg','ft'].filter(k=>!selection.has(k)&&!draft.some(row=>row!==r&&row.stats.includes(k)));
   summary.textContent=selection.size+' selected'+(moved.length?' · Moving here: '+moved.map(k=>categories[k]).join(', '):'')+
    (missing.length?' · Assign '+missing.map(k=>categories[k]).join(' and ')+' before publishing.':'');
  };
  area.addEventListener('change',review);review();
  const buttons=add(picker,'div',null,'device-tools');
  button(buttons,'Cancel',()=>picker.close());
  button(buttons,'Apply assignments',()=>{
   if(!draft?.includes(r)){picker.close();return;}
   for(const row of draft)row.stats=row.stats.filter(k=>!selection.has(k));
   r.stats=[...selection];
   const scroll=body.scrollTop;
   picker.close();dirty=true;draw();body.scrollTop=scroll;
  },'primary');
  picker.onclose=()=>picker.remove();
  picker.showModal();
 }
 function setManager(r){
  r.user='manager-'+crypto.randomUUID();r.manager='';dirty=true;draw();
  const field=body.querySelectorAll('.device-card')[draft.indexOf(r)].querySelector('input[maxlength="50"]');
  field.focus();field.scrollIntoView({block:'center'});
 }
 function editor(card,r,i){
  const field=add(card,'label','Device name'),name=add(field,'input');
  name.maxLength=32;name.value=r.name;
  name.oninput=()=>{r.name=name.value;change();};
  const options=shared(draft)?[['scorer','Game lead'],['stats','Staff station']]:Object.entries(duties).map(([key,[label]])=>[key,label]);
  select(card,'Responsibility',options,shared(draft)&&r.role!=='scorer'?'stats':r.role,role=>{
   const scorer=draft.find(d=>d.role==='scorer');
   if(role==='scorer'&&scorer)scorer.role=r.role;
   r.role=role;dirty=true;draw();
  });
  const people=p.members.map(id=>[id,person(id)+(uid===id?' · You':'')+
   (r.role==='scorer'&&!allowed(p,id,'results')? ' · No results access':shared(draft)&&!contributor(p,id)?' · View only':'')]);
  if(shared(draft)&&r.role!=='scorer')people.push(['manual','+ Enter game manager']);
  if(r.user&&!isManager(r.user)&&!p.members.includes(r.user))people.push([r.user,'Former staff']);
  const manual=isManager(r.user);
  select(card,'Assigned to',[['',r.role==='scorer'?'Select scorer':'Any viewer'],...people],manual?'manual':r.user,id=>{
   if(id==='manual'){setManager(r);return;}
   r.user=id;delete r.manager;change();
   if(manual)draw();
  });
  if(manual){
   const label=add(card,'label','Manager name'),input=add(label,'input');
   input.maxLength=50;input.value=r.manager||'';
   input.oninput=()=>{r.manager=input.value;change();};
   if(savedNames().length){
    const list=add(card,'datalist');list.id='operator-'+i;input.setAttribute('list',list.id);
    for(const name of savedNames())add(list,'option',name).value=name;
   }
   add(card,'p','Enter the manager’s name. No account needed. Tap Publish setup, then pair their iPad. Changing the name disconnects it.');
   const link=add(card,'details');
   add(link,'summary','Use an email invitation instead');
   link.open=!!emails[r.user];
   const mail=add(add(link,'label','Verified sign-in email'),'input');
   mail.type='email';mail.maxLength=254;mail.value=emails[r.user]||'';
   mail.oninput=()=>{emails[r.user]=mail.value;change();};
   add(link,'p','Game only. Copy their private link after publishing. No email is sent automatically.');
  }
  if(shared(draft)){
   add(card,'p',r.role==='scorer'?'Controls the clock, period and posts the final.':'Uncheck all stats for a viewer.');
   const tools=add(card,'div',null,'stat-tools');
   button(tools,'Pick stats · '+r.stats.length,()=>pickStats(r),'primary');
   if(r.stats.length)button(tools,'Clear stats',()=>{
    if(!confirm('Clear stat duties for '+operator(r)+' in this draft?'))return;
    const scroll=body.scrollTop;r.stats=[];dirty=true;draw();body.scrollTop=scroll;
   });
   add(card,'p',r.stats.map(k=>categories[k]).join(' · ')||'No stats assigned. This iPad can watch the game.','duty-list');
  }else add(card,'p',duties[r.role][1]);
  if(draft.length>1)button(card,'Remove '+(i+1),()=>{draft.splice(i,1);dirty=true;draw();},'device-remove');
 }
 function assigned(card,r,i){
  const mine=available(r,p,uid),scoring=r.role==='scorer';
  add(card,'h3',r.name);
  const assignedGoals=(crew.goals||[]).filter((g,i)=>r.user&&crew['goal'+i]===r.user);
  add(card,'strong',shared(published)?(scoring?'Game lead':r.stats.length?'Stat entry':assignedGoals.length?'Objectives':'Viewer'):duties[r.role][0]);
  add(card,'p',isManager(r.user)?r.manager+' · Game manager':person(r.user)+(r.user===uid?' · You':''));
  if(owner&&isManager(r.user)&&!emails[r.user]){
   const paired=Object.values(devices).some(d=>d.operator===r.user);
   add(card,'strong',paired?'iPad paired':'Awaiting iPad');
   if(!paired)add(card,'p','On the manager’s sign-in screen, tap Pair iPad. Enter the code here within 10 minutes.');
   const code=add(card,'input');
   code.placeholder='XXXX XXXX XXXX';code.setAttribute('aria-label','Pairing code for '+r.manager);
   async function pair(value){
    if(!value&&!confirm('Disconnect this iPad now? Sync its entries first.'))return;
    body.inert=true;message.textContent='Updating access…';
    try{
     devices=await bindDevice(db,program,game.id,r.user,version,value);
     draw();message.textContent=value?'Paired · '+r.manager:'Disconnected · '+r.manager;
    }catch{message.textContent='Pairing failed. Check the code and connection or request a new code.';}
    finally{body.inert=false;}
   }
   button(card,paired?'Replace iPad':'Pair iPad',()=>{
    const value=code.value.toUpperCase().replace(/[ -]/g,'');
    if(!/^[A-Z2-9]{12}$/.test(value)){message.textContent='Enter all 12 characters from the iPad.';return;}
    pair(value);
   },'primary');
   if(paired)button(card,'Disconnect iPad',()=>pair(''));
  }
  if(owner&&isManager(r.user)&&emails[r.user])button(card,'Copy manager link',async()=>{
   const url=location.origin+location.pathname+'#manager='+program+'/'+game.id+'/'+r.user;
   try{await navigator.clipboard.writeText(url);message.textContent='Link copied for '+r.manager+'. Share it privately.';}
   catch{prompt('Copy the private game link for '+r.manager,url);}
  });
  if(shared(published)){
   for(const g of assignedGoals)add(card,'strong','Track · '+g.label);
   if(scoring)add(card,'p','Game clock · Period · Final');
   add(card,'p',r.stats.map(k=>categories[k]).join(' · ')||(scoring?'Period and final':'Live box score'));
   if(owner)button(card,'Change stats',()=>{
    begin(decode(JSON.stringify(published)));
    pickStats(draft[i]);
   });
   if(mine)button(card,r.stats.length||scoring||assignedGoals.length?'Open stat entry':'View box score',()=>{panel.close();launch('shared');},'primary');
   return;
  }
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
 function clockChoice(rows){
  const block=add(body,'div',null,'clock-choice');
  const owner=rows.find(r=>r.stats.includes('playClock'));
  const label=add(block,'label'),toggle=add(label,'input');
  toggle.type='checkbox';toggle.checked=!!owner;
  label.append(' Play clock');
  const assign=add(block,'label','Run on ');
  const menu=add(assign,'select',null,'clock-owner');
  rows.forEach((r,i)=>menu.add(new Option(r.name+' · '+operator(r),String(i))));
  menu.selectedIndex=rows.indexOf(owner||rows.find(r=>r.role==='scorer')||rows[0]);
  assign.hidden=!owner;
  const update=()=>{
   for(const r of rows)r.stats=r.stats.filter(k=>k!=='playClock');
   if(toggle.checked)rows[menu.selectedIndex].stats.push('playClock');
   dirty=true;draw();
  };
  toggle.onchange=menu.onchange=update;
  add(block,'small','Optional shot clock · Starts and pauses with the game clock.');
 }
 function draw(){
  body.replaceChildren();
  const rows=draft||published;
  if(shared(rows))feed.textContent=navigator.onLine?'Shared entry':'Offline';
  if(!rows){
   add(body,'h3','Waiting for the head coach');
   add(body,'p','The assignments will appear here when published. You can still use Watch live from Game Day.');
   message.textContent='No assignments yet';return;
  }
  const bar=add(body,'div',null,'device-tools');
  if(draft){
   if(shared(draft)&&draft.length<=limit)button(bar,'+ Add manager',()=>{
    let r=draft.find(x=>x.role!=='scorer'&&!x.user);
    if(!r){
     if(draft.length>=limit){message.textContent='Choose an existing station to replace its operator.';return;}
     let n=draft.length;
     while(draft.some(x=>x.name===station(n).name))n++;
     r={...station(n),stats:[]};
     if(!published&&!dirty&&draft.length===1){
      const [lead,helper]=split([draft[0],r]);
      draft[0].stats=lead.stats;r.stats=helper.stats;
     }
     draft.push(r);
    }
    setManager(r);
   },'primary');
   if(!shared(draft))button(bar,'Split stats',()=>{
    if(draft.length===1)draft.push(station(1));
    draft=split(draft);dirty=true;draw();
   },'primary');
   else if(!shared(published))button(bar,'Single tracker',()=>replace(!dirty&&!published?preset(p.members.length===1?1:2,p,uid):draft.map(({stats,manager,...r})=>isManager(r.user)?{...r,user:''}:r)));
   for(const [label,count] of Object.entries(presets))
    button(bar,label+' · '+count,()=>{
     const rows=preset(count,p,uid);
     if(!shared(draft))return replace(rows);
     // The owner runs iPad 1 in shared mode. Keep the original viewer preset for single tracking.
     for(const [i,r] of rows.entries())r.user=i===0?uid:'';
     replace(split(rows));
    });
   const previous=decode(read(template));
   if(previous&&(!shared(published)||shared(previous)))button(bar,'Reuse last setup',()=>replace(previous));
  }else if(owner)button(bar,'Edit assignments',()=>begin(decode(JSON.stringify(published))));
  if(shared(rows)){
   if(draft){
    clockChoice(rows);
    const choices=add(body,'div',null,'assignment-list');
    draft.forEach(r=>stationTile(button(choices,'',()=>pickStats(r)),r));
   }
   add(body,'p',draft?'Tap an iPad to choose its stats. When everyone has a job, tap Publish setup.':'Shared stats update automatically while connected. Open your assigned iPad to see what to record.');
   if(draft)goalEditor();
   const unused=Object.keys(categories).filter(k=>k!=='playClock'&&!rows.some(r=>r.stats.includes(k)));
   if(unused.length)add(body,'p','Not tracked · '+unused.map(k=>categories[k]).join(', '));
  }else add(body,'p',draft?'Name each iPad. Choose one scorer who can save results. Everyone else watches. Publishing leaves staff permissions unchanged.':
   'Only the scorer records plays. To let others watch, the scorer taps Share live. Changing assignments does not move the saved game.');
  const grid=add(body,'div',null,'device-grid');
  rows.forEach((r,i)=>{
   const card=add(grid,'div',null,'device-card');
   add(card,'small',String(i+1).padStart(2,'0')+'  /  '+(r.role==='scorer'?'Game lead':r.stats?.length?'Stat entry':shared(rows)?'Staff station':'Live viewer'));
   if(draft)editor(card,r,i);else assigned(card,r,i);
  });
  if(draft){
   if(shared(rows))add(body,'p',crew.roster?.length?'Game roster locked · '+crew.roster.length+' of 20 players':'Up to 20 players per team · Publishing shares active '+game.team+' jerseys and display names with game viewers. The first nonempty roster stays with this game.');
   const actions=add(body,'div',null,'device-tools device-save');
   if(rows.length<limit)button(actions,'+ Add iPad',()=>{
    let n=rows.length;
    while(rows.some(r=>r.name===station(n).name))n++;
    draft.push(shared(draft)?{...station(n),stats:[]}:station(n));dirty=true;draw();
    body.querySelector('.device-card:last-child input').focus();
   });
   if(version)button(actions,'Cancel',()=>{if(!warn())begin(null);});

   button(actions,'Publish setup',publish,'primary');
   message.textContent=issue(rows,p)||'Ready to publish · '+countLabel(rows);
  }else message.textContent=issue(rows,p)||'Published · '+countLabel(rows)+' · Plan '+version;
 }
 panel.showModal();
 const stop=onSnapshot(ref,{includeMetadataChanges:true},async snap=>{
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
  if(owner){
   body.inert=true;const expected=version;
   try{
    const current=(await getDocFromServer(fixture)).data();
    if(!panel.open||version!==expected)return;
    crew=current?.crew||{};
    planGoals=publicGoals((await getDocFromServer(source)).data()?.data?.goals);
    if(!panel.open||version!==expected)return;
    body.inert=false;
   }catch{message.textContent='Could not verify the game plan. Reopen online.';return;}
  }
  if(owner&&published?.some(r=>isManager(r.user))){
   body.inert=true;const expected=version;
   try{
    const saved=(await getDocFromServer(access)).data();
    if(!panel.open||version!==expected)return;
    if(saved?.version!==expected)throw Error();
    devices=saved.devices||{};
    for(const id of Object.keys(emails))delete emails[id];
    for(const [email,id] of Object.entries(saved.contacts))emails[id]=email;
    body.inert=false;
   }catch{message.textContent='Could not verify manager contacts. Reopen online.';return;}
  }
  if(direct&&owner&&(!published||shared(published))){
   direct=false;
   begin(published?decode(JSON.stringify(published)):split(preset(1,p,uid)));
  }else begin(!published&&owner?preset(p.members.length===1?1:2,p,uid):null);
 },()=>{
  body.replaceChildren();message.textContent='Assignments unavailable. Check your connection and program access.';
 });
 // A feed indicates who shared the game, not which physical tablet is online.
 let live=null,cached=true,failed=false;
 function refresh(){
  if(shared(draft||published)){feed.textContent=navigator.onLine?'Shared entry':'Offline';return;}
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
