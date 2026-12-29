import {playerView,add,button,field} from './iq-view.js';
import {credit,replyAfter,safeFilm} from './iq-data.js';
import {formStrip} from './dashboard.js';
import {brand,applyBrand} from './branding.js';

function group(root,title,open=false){
 const box=add(root,'details');box.open=open;add(box,'summary',title);return box;
}
function preview(sheet,reply){
 const modal=add(document.body,'dialog','','iq-preview');
 modal.onclose=()=>modal.remove();
 button(modal,'Back to coach',()=>modal.close());
 playerView(add(modal,'div'),{sheet,reply},null);
 modal.showModal();
}
function compose(root,person,account,data,school,save){
 const previous=account.sheet||{};
 const fields={};
 function text(box,title,key,max=400){
  fields[key]=field(box,title,key,previous[key]||'',max>160?'textarea':'text',max);
 }
 const main=group(root,'Message & weekly focus',true);
 text(main,'Announcement','notice');text(main,'Weekly focus','focus',120);
 const photo=data.photo&&field(main,'Include approved headshot','portrait',!!previous.photo,'checkbox');
 const schedule=group(root,'Schedule · games and practices');
 add(schedule,'p','Check each event to share it. Changes appear after publishing.');
 const eventDrafts=data.events.map(e=>{
  const old=previous.events?.find(o=>o.id===e.id);
  const row=add(schedule,'div','','iq-event');
  const checked=field(row,e.day+' · '+e.title,e.id,!!old,'checkbox');
  const more=add(row,'div');more.hidden=!checked.checked;
  checked.onchange=()=>more.hidden=!checked.checked;
  const time=field(more,'Start time','time',old?.time||e.time,'time');
  const location=field(more,'Location','location',old?.location||e.location);
  const instructions=field(more,'Report time, departure & uniform','instructions',old?.instructions||'');
  return ()=>checked.checked?{id:e.id,day:e.day,title:e.title,time:time.value,location:location.value.trim(),instructions:instructions.value.trim()}:null;
 });
 if(!data.events.length)add(schedule,'p','No upcoming events. Add games or scheduled practices first.');
 const stats=group(root,'My Game · verified results');
 add(stats,'p','Only reconciled finals appear. Check exact matches and confirm each shared iPad jersey with the scorebook. Unselected games are removed on publish.');
 const showRecord=field(stats,'Include team record','record',!!previous.record,'checkbox');
 const picks=data.history.map(({id,row,auto,manual,team,line})=>{
  const label=row.day+' · '+team+' vs '+row.opponent;
  const prior=previous.logs?.find(l=>l.id===id);
  let read;
  if(auto){
   const c=field(stats,label+' · '+auto.pts+' pts',id,!!prior,'checkbox');
   read=()=>c.checked?auto:null;
  }else{
   const pick=field(stats,label+' · confirm identity',id,'','select');
   pick.add(new Option('Do not share',''));
   manual.forEach((x,i)=>pick.add(new Option(x.label+' · '+x.pts+' pts',String(i),false,prior?.jersey===x.jersey)));
   read=()=>manual[pick.value];
  }
  return ()=>{
   const player=read();
   return player?{id,team,line,jersey:player.jersey,...credit(row,player)}:null;
  };
 });
 const development=group(root,'Development & feedback');
 for(const [key,label] of [['goal','Development goals'],['milestone','Next milestone'],['workout','Workout assignment'],['feedback','Player-facing feedback']])text(development,label,key);
 const prep=group(root,'Film & game prep');
 text(prep,'Film or playbook link · HTTPS','film',900);text(prep,'Tendencies, matchup & objectives','prep',900);
 const status=add(root,'p');status.setAttribute('role','status');
 function draft(){
  const details=Object.fromEntries(Object.entries(fields).map(([key,n])=>[key,n.value.trim()]));
  if(details.film&&!safeFilm(details.film)){status.textContent='Enter an HTTPS film link.';return;}
  const events=eventDrafts.map(f=>f()).filter(Boolean);
  if(events.length>60){status.textContent='Select up to 60 events.';return;}
  status.textContent='';
  return {...school,name:person.name,team:person.team,jersey:person.jersey,position:person.position,photo:photo?.checked?data.photo:'',
   record:showRecord.checked?formStrip(data.record).record:'',...details,events,logs:picks.map(f=>f()).filter(Boolean)};
 }
 add(root,'p','Publishing replaces the previous page. Review all selections and confirm this email belongs to '+person.name+' · '+account.email);
 const actions=add(root,'div','','iq-actions');
 button(actions,'View as Player',()=>{const s=draft();if(s)preview(s,replyAfter(account,s));});
 button(actions,account.sheet?'Publish changes':'Approve & publish',()=>{
  const sheet=draft();
  if(sheet&&confirm('Publish '+sheet.events.length+' events and '+sheet.logs.length+' results to '+account.email+'?'))save(sheet);
 },'iq-primary');
}
export function coachIQ({p,motto,logo,store}){
 const panel=add(document.body,'dialog','','iq iq-office');
 applyBrand(panel,p);panel.setAttribute('aria-label','PlayerIQ');
 panel.onclose=()=>panel.remove();panel.showModal();
 const header=add(panel,'div','','iq-top');
 button(header,'Close',()=>panel.close());
 add(header,'small',p.name);add(header,'h2','PlayerIQ');
 const status=add(panel,'p');status.setAttribute('role','status');
 const body=add(panel,'div');
 let selected='',generation=0;
 async function run(fn){
  body.inert=true;status.textContent='Saving…';
  try{await fn();await load('Saved.');}
  catch{status.textContent='Unable to save. Check the connection and refresh to review changes.';}
  finally{body.inert=false;}
 }
 async function load(note=''){
  status.textContent='Checking access…';
  let data;
  try{data=await store.load();}catch{status.textContent='Reconnect and reopen PlayerIQ to check your roster.';return;}
  if(!panel.open)return;
  status.textContent=note;body.replaceChildren();
  const {players,users,links}=data;
  const active=players.filter(person=>person.status==='Active');
  const live=users.filter(a=>a.sheet&&active.some(x=>x.id===a.player));
  const top=add(body,'div','','iq-row');
  add(top,'strong',live.length+' connected · '+users.filter(a=>!a.sheet).length+' pending');
  button(top,'Refresh',()=>load());
  if(live.length){
   const broadcast=group(body,'Team announcement');
   const target=field(broadcast,'Send to','target','','select');
   target.add(new Option('All connected players',''));
   for(const team of p.teams)target.add(new Option(team,team));
   const notice=field(broadcast,'Replace the announcement','broadcast','','textarea',400);
   button(broadcast,'Publish announcement',()=>{
    const members=live.filter(a=>!target.value||active.find(x=>x.id===a.player).team===target.value);
    if(members.length&&notice.value.trim()&&confirm('Replace the announcement for '+members.length+' players?'))
     run(()=>store.publish(members.map(account=>({account,sheet:{...account.sheet,notice:notice.value.trim()}}))));
   });
  }
  const picker=field(body,'Roster','player','','select');
  for(const person of active){
   const user=users.find(a=>a.player===person.id);
   picker.add(new Option(person.team+' · #'+person.jersey+' '+person.name+'  /  '+(user?user.sheet?'Connected':'Pending':'Invite'),person.id,false,person.id===selected));
  }
  const detail=add(body,'div');
  function remove(root,a){
   button(root,'Revoke access',()=>{if(confirm('Remove PlayerIQ access and all published responses for '+a.email+'?'))run(()=>store.revoke(a));},'iq-danger');
  }
  for(const a of users.filter((a,i)=>!active.some(x=>x.id===a.player)||users.findIndex(u=>u.player===a.player)!==i)){
   add(body,'p','Inactive or duplicate roster request · '+a.email);remove(body,a);
  }
  async function choose(){
   const key=++generation;
   selected=picker.value;detail.replaceChildren();
   const person=active.find(x=>x.id===selected);
   if(!person){add(detail,'p','Add an active player in Players to start.');return;}
   const a=users.find(x=>x.player===selected);
   const pending=links.filter(x=>x.player===selected);
   for(const l of pending){
    const url=field(detail,'Private invitation · valid for 48 hours','invite',store.url(l.id));url.readOnly=true;
    button(detail,'Copy invitation',async e=>{try{await navigator.clipboard.writeText(url.value);e.target.textContent='Copied';}catch{url.select();}});
    button(detail,'Cancel invitation',()=>run(()=>store.cancel(l.id)));
   }
   if(!a){
    add(detail,'p','Share a one-time link privately. Verify the player’s email before approving. Players need a separate account from staff.');
    if(!pending.length)button(detail,'Create invitation',()=>run(()=>store.invite(selected)),'iq-primary');
    return;
   }
   add(detail,'h3',person.name+' · #'+person.jersey);add(detail,'p',a.email);
   if(a.sheet){
    const activity=group(detail,'Player activity');
    const r=a.reply;
    add(activity,'p',[a.sheet.notice&&(r.read?'Announcement read':'Announcement pending'),(a.sheet.film||a.sheet.prep)&&(r.film?'Film reviewed':'Film pending'),a.sheet.workout&&(r.workout?'Workout complete':'Workout pending'),a.sheet.goal&&('Goal · '+r.progress+'%')].filter(Boolean).join(' · '));
    if(r.evaluation)add(activity,'p','Reflection · '+r.evaluation);
    for(const e of a.sheet.events)add(activity,'p',e.day+' · '+e.title+' · '+String(r.attendance[e.id]||'No response'));
    button(activity,'View published page',()=>preview(a.sheet,r));
   }
   remove(group(detail,'Manage access'),a);
   const loading=add(detail,'p','Loading verified results and team events…');
   try{
    const data=await store.sources(person);
    if(!panel.open||key!==generation)return;
    loading.remove();
    compose(detail,person,a,data,{school:p.name,motto,logo:logo||brand(p).logo,season:p.season||'',color:brand(p).primary},sheet=>run(()=>store.publish([{account:a,sheet}])));
   }catch{loading.textContent='Could not load the latest records. Reconnect and refresh.';}
  }
  picker.onchange=choose;choose();
 }
 load();
}
