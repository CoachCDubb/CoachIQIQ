import {asset} from './team-media.js';
import {brand} from './branding.js';
import {formStrip} from './dashboard.js';

export const fields={
 motto:['Team motto',80],message:['Message from the coach',240],focus:['Daily emphasis',120],
 values:['Core values',180],standards:['Team standards',240],offense:['Offensive identity',160],
 defense:['Defensive identity',160],language:['Play calls and terminology',240],
 staff:['Coaching staff and titles',160],start:['Season start',10],end:['Season end',10],
 goal1:['Season goal 1',100],goal2:['Season goal 2',100],goal3:['Season goal 3',100]
};
export const quickLinks={
 'Game Day':['Game Day','nav','Game Day'],History:['History','nav','History'],Practice:['Practice','nav','Practice','practice'],
 Scouting:['Scouting','nav','Scouting','scout'],Players:['Players','nav','Players','results'],Teams:['Teams','nav','Teams'],
 Staff:['Staff','nav','Staff'],season:['Season analytics','season','','results'],trends:['Game plan trends','trends','','results'],
 upload:['Import roster','upload','','owner'],walkthrough:['Program walkthrough','walkthrough','']
};
export function seasonRecords(teams,finals,info){
 return teams.map(team=>{
  const list=finals.filter(g=>g.team===team&&g.us!=null&&(!info.start||g.day>=info.start)&&(!info.end||g.day<=info.end));
  return {team,count:list.length,...formStrip(list)};
 });
}
export function daysOut(today,day){
 return Math.round((Date.parse(day)-Date.parse(today))/86400000);
}
export function choices(can,head){
 return Object.keys(quickLinks).filter(key=>{
  const grant=quickLinks[key][3];
  return grant==='owner'?head:!grant||can(grant);
 });
}
export function preferences(key){
 try{
  const d=JSON.parse(localStorage.getItem(key));
  if(d&&Array.isArray(d.pins)&&Array.isArray(d.hidden))return d;
 }catch{}
 return {pins:[],hidden:[]};
}
export function editIdentity({info,owner,prefs,links,save}){
 const panel=document.createElement('dialog');
 panel.className='identity-panel';
 panel.setAttribute('aria-label','Program identity');
 document.body.append(panel);
 const add=(root,tag,text='')=>{const node=document.createElement(tag);node.textContent=text;root.append(node);return node;};
 const form=add(panel,'form');
 add(form,'h2','Make it yours');
 add(form,'p',owner?'Your program message and play terminology are visible to all program members. Keep player notes in development.':'Personalize Home on this device.');
 const controls={};
 if(owner){
  let group=form;
  for(const [key,[title,max]] of Object.entries(fields)){
   if(['values','start'].includes(key)){
    group=add(form,'details');add(group,'summary',key==='values'?'Culture, systems & staff':'Season dates & goals');
   }
   const label=add(group,'label',title);
   const input=controls[key]=add(label,max>120?'textarea':'input');
   if(max===10)input.type='date';
   input.name=key;input.maxLength=max;input.value=info[key]||'';
   if(key.startsWith('goal')){
    const check=controls[key+'Done']=add(add(group,'label','Achieved '),'input');
    check.type='checkbox';check.checked=!!info[key+'Done'];
   }
  }
 }
 const prefsBox=add(form,'details');prefsBox.open=!owner;
 add(prefsBox,'summary','My Home & shortcuts');
 add(prefsBox,'p','Only on this device. Leave shortcuts empty to restore the default row.');
 const pins=[0,1,2,3].map(i=>{
  const select=add(add(prefsBox,'label','Shortcut '+(i+1)),'select');
  select.add(new Option('None',''));
  for(const key of links)select.add(new Option(quickLinks[key][0],key));
  select.value=prefs.pins[i]||'';return select;
 });
 const hide={};
 for(const [key,text] of Object.entries({records:'Team records',culture:'Culture & season goals',overview:'Team overview',activity:'Latest activity'})){
  const check=hide[key]=add(add(prefsBox,'label','Hide '+text+' '),'input');
  check.type='checkbox';check.checked=prefs.hidden.includes(key);
 }
 const nav=add(prefsBox,'details');add(nav,'summary','Simplify navigation');
 add(nav,'p','Reopen Customize Home in Settings to restore hidden items. Pending staff requests always appear.');
 for(const key of ['Teams','Players','Practice','Scouting','Staff'].filter(k=>links.includes(k))){
  const check=hide['nav:'+key]=add(add(nav,'label','Hide '+key+' '),'input');
  check.type='checkbox';check.checked=prefs.hidden.includes('nav:'+key);
 }
 const bar=add(form,'div');bar.className='identity-actions';
 const status=add(bar,'span');status.setAttribute('role','status');
 const cancel=add(bar,'button','Cancel');cancel.type='button';cancel.onclick=()=>panel.close();
 const submit=add(bar,'button','Save changes');submit.className='primary';
 form.onsubmit=async e=>{
  e.preventDefault();
  if(submit.disabled)return;
  const values={};
  for(const [key,input] of Object.entries(controls))values[key]=input.type==='checkbox'?input.checked:input.value.trim();
  if(values.start&&values.end&&values.start>values.end){status.textContent='Check the season dates.';return;}
  for(const key of ['goal1','goal2','goal3'])if(!values[key])values[key+'Done']=false;
  submit.disabled=cancel.disabled=true;status.textContent='Saving…';
  try{
   await save(values,{pins:[...new Set(pins.map(p=>p.value).filter(Boolean))],hidden:Object.keys(hide).filter(k=>hide[k].checked)});
   panel.close();
  }catch(e){status.textContent=e.message;submit.disabled=cancel.disabled=false;}
 };
 panel.oncancel=e=>{if(submit.disabled)e.preventDefault();};
 panel.onclose=()=>panel.remove();panel.showModal();
}

export function headquarters({info,teams,finals,plans,today,filter,prefs,safe}){
 const bits=[];
 const selected=filter?[filter]:teams;
 const scheduled=plans.filter(d=>d.day===today&&selected.includes(d.team)&&d.state==='Scheduled');
 if(info.message||info.focus||scheduled.length){
  const note=(title,text)=>'<div><small>'+title+'</small><strong>'+safe(text)+'</strong></div>';
  bits.push('<div class="hq-note">'+(info.message?note('Coach’s message',info.message):'')+
   (info.focus?note('Today’s emphasis',info.focus):'')+
   scheduled.map(d=>note('Practice today',[d.start,d.team,d.title,d.location].filter(Boolean).join(' · '))).join('')+'</div>');
 }
 const goals=['goal1','goal2','goal3'].filter(k=>info[k]);
 const culture=['values','standards','offense','defense','language','staff'].filter(k=>info[k]);
 if(!prefs.hidden.includes('culture')&&(goals.length||culture.length)){
  const done=goals.filter(k=>info[k+'Done']).length;
  bits.push('<details class="hq-culture"><summary>Program identity'+(goals.length?' · '+done+' of '+goals.length+' goals met':'')+'</summary>'+
   goals.map(k=>'<p>'+(info[k+'Done']?'✓ ':'○ ')+safe(info[k])+'</p>').join('')+
   culture.map(k=>'<p><b>'+fields[k][0]+'</b> '+safe(info[k])+'</p>').join('')+'</details>');
 }
 if(!prefs.hidden.includes('records')&&teams.length&&finals.length){
  const range=info.start||info.end?[info.start||'First game',info.end||'Latest final'].join(' – '):'All seasons';
  bits.push('<div class="hq-records"><small>Records · '+safe(range)+'</small>'+seasonRecords(selected,finals,info).map(r=>
   '<span>'+safe(r.team)+' <b>'+(r.count?r.record:'—')+'</b></span>').join('')+'</div>');
 }
 return bits.length?'<section class="hq">'+bits.join('')+'</section>':'';
}

// This context belongs to one signed-in workspace. Guest boards never load it.
let current=null;
export function setClub(p,info,media){
 current=p?{p,info,media,theme:brand(p),marks:new Map()}:null;
 const mark=p&&(asset(media,'logo','')||current.theme.logo);
 let icon=document.querySelector('link[data-club-icon]');
 if(!mark){icon?.remove();return;}
 if(!icon){icon=document.createElement('link');icon.rel='icon';icon.dataset.clubIcon='';document.head.append(icon);}
 if(icon.getAttribute('href')!==mark)icon.href=mark;
}
export function clubMarks(team,opponent){
 if(!current)return [];
 const key=JSON.stringify([team,opponent]);
 if(!current.marks.has(key))current.marks.set(key,[asset(current.media,'logo',team)||current.theme.logo,opponent?asset(current.media,'opponent',team,opponent):'']);
 return current.marks.get(key);
}
export function mast(root,team='',mode=''){
 if(!current)return;
 const {info,p}=current;
 const header=document.createElement('div');header.className='club-mast';
 const [src]=clubMarks(team);
 if(src){const img=new Image();img.alt='';img.src=src;header.append(img);}
 const text=document.createElement('div');
 const title=document.createElement('strong');title.textContent=[p.name,p.season,info.motto].filter(Boolean).join('  ·  ');text.append(title);
 const keys=mode==='practice'?['focus','standards','language']:mode==='scout'?['offense','defense','language']:[];
 for(const key of keys)if(info[key]){
  const line=document.createElement('div');line.textContent=fields[key][0]+' · '+info[key];text.append(line);
 }
 if(info.staff){const staff=document.createElement('small');staff.textContent=info.staff;text.append(staff);}
 header.append(text);root.prepend(header);
}
