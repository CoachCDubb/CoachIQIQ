import {collection,doc,getDocFromServer,getCountFromServer} from 'firebase/firestore';
import {browserSessionPersistence,setPersistence} from 'firebase/auth';
import {add,group,actions,button,table} from './practice-ui.js';
import {savedCourt,forgetCourt} from './court.js';
import {audit,grants,capacity,checklist,readChecks,summary,diagnosticReport} from './pilot-data.js';

import {checkVersion} from './court-status.js';
const release=document.querySelector('header small').textContent;
const timeout=(task,ms=6000)=>Promise.race([task,new Promise((_,reject)=>setTimeout(()=>reject(Error('Timeout')),ms))]);
async function shell(){
 const controller=navigator.serviceWorker?.controller;
 if(!controller)return false;
 const channel=new MessageChannel();
 try{
  return await timeout(new Promise(resolve=>{
   channel.port1.onmessage=e=>resolve(e.data?.ready===true);
   controller.postMessage('check-shell',[channel.port2]);
  }),2500);
 }finally{channel.port1.close();}
}
async function storageTest(){
 const key='coachiq-probe-'+crypto.randomUUID();
 localStorage.setItem(key,'test');
 try{if(localStorage.getItem(key)!=='test')return false;}
 finally{localStorage.removeItem(key);}
 // A disposable database keeps test writes out of GameDay.
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open(key,1);
  req.onupgradeneeded=()=>req.result.createObjectStore('probe');
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{
   const db=req.result;
   function finish(ok){db.close();indexedDB.deleteDatabase(key);resolve(ok);}
   try{
    const tx=db.transaction('probe','readwrite'),store=tx.objectStore('probe');
    tx.onabort=()=>finish(false);
    store.put('ok','test');
    const read=store.get('test');
    tx.oncomplete=()=>finish(read.result==='ok');
   }catch{finish(false);}
  };
 });
}
export function openPilot(auth,db,id,p,games,refresh){
 const uid=auth.currentUser.uid,owner=p.owner===uid;
 const panel=add(document.body,'dialog',null,'watch practice pilot');
 panel.setAttribute('aria-label','Device checks');
 panel.games=games;
 panel.context=JSON.stringify([p.staff,p.members,p.teams,p.season]);
 const bar=group(panel,'bar');
 button(bar,'Close',()=>panel.close());
 add(bar,'strong','Device checks · '+release.replace('PILOT · ',''));
 panel.onclose=()=>panel.remove();
 panel.showModal();
 const banner=group(panel,'pilot-banner');
 const headline=add(banner,'h2','Checking…');
 headline.setAttribute('role','status');
 const manualProgress=add(banner,'strong');
 manualProgress.setAttribute('aria-live','polite');
 add(banner,'p','For this browser and program. Keep using fictional data until school approval. A passing check cannot guarantee offline recovery.');
 const gym=add(banner,'a','Open two-iPad gym check ↗');
 gym.href='/ipad-check.html';gym.target='_blank';gym.rel='noopener';gym.style.color='inherit';
 const checkArea=group(panel,'pilot-list');
 const row=actions(panel);
 const rerun=button(row,'Run checks',run,true);
 const download=button(row,'Download check summary',()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([diagnosticReport(checks,marks,release)],{type:'text/plain'}));
  a.download='CoachSense-checks.txt';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 });
 add(panel,'p','The download contains check results and a completion count. It excludes names, scores and account details.','p-muted');
 const steps=checklist(owner);
 const key='hq-checks:'+JSON.stringify([release,uid,id,p.season||'',owner]);
 let marks=readChecks(null,steps.length),checks=[];
 try{marks=readChecks(localStorage.getItem(key),steps.length);}catch{}
 add(panel,'h3','Manual rehearsal');
 const note=add(panel,'p','Check each step after testing it. Saved only in this browser for this account, program, season and release.','p-muted');
 const list=group(panel,'pilot-list');
 function update(){
  headline.textContent=rerun.disabled?'Checking…':summary(checks,marks);
  const remaining=marks.filter(x=>!x).length;
  manualProgress.textContent=remaining?remaining+' manual '+(remaining===1?'step':'steps')+' remaining below':'All manual steps recorded';
 }
 function manual(){
  list.replaceChildren();
  steps.forEach((step,i)=>{
   const label=add(list,'label');
   const input=add(label,'input');
   input.type='checkbox';input.checked=!!marks[i];
   add(label,'div',step);
   if(marks[i])add(label.lastChild,'small',new Date(marks[i]).toLocaleDateString());
   input.onchange=()=>{
    marks[i]=input.checked?Date.now():0;
    try{localStorage.setItem(key,JSON.stringify(marks));}catch{note.textContent='Browser storage unavailable. These marks are temporary.';}
    manual();list.querySelectorAll('input')[i].focus();update();
   };
  });
 }
 manual();
 add(panel,'h3','Personal device');
 const shortcut=group(panel,'p-private');
 function personal(){
  shortcut.replaceChildren();
  const saved=savedCourt(uid);
  add(shortcut,'p',!saved?'No offline shortcut.':saved.program===id?'Offline shortcut · '+saved.team+' vs '+saved.opponent:'Shortcut saved for another program.');
  add(shortcut,'p','On shared devices sign out and follow school procedures to clear site data after verifying all finals and backups. Signing out alone leaves local games and downloads.');
  button(shortcut,saved?'Forget shortcut and end persistent sign-in':'Switch to tab-only sign-in',async e=>{
   if(!confirm('Remove your offline shortcut and switch to tab-only sign-in? Finish syncing first. Local games and backup keys will stay on this device.'))return;
   e.target.disabled=true;
   try{
    await setPersistence(auth,browserSessionPersistence);
    if(auth.currentUser?.uid!==uid)return;
    forgetCourt(uid);personal();refresh();
    add(shortcut,'strong','Sign-in is limited to this tab.');
   }catch{add(shortcut,'p','Could not change device settings. Sign out before leaving.');}
  });
 }
 personal();
 if(owner)ownerReview(panel,db,id,p,games);
 async function run(){
  rerun.disabled=download.disabled=true;checks=[];update();
  checkArea.replaceChildren();
  const tests=[
   ['Server access',async()=>{const snap=await getDocFromServer(doc(db,'programs',id));return snap.exists()&&snap.data().members.includes(uid);},'Reconnect and verify your membership.'],
   ['Local saving',storageTest,'Allow site storage and retry before tracking.'],
   ['Offline files',shell,'Open online, close all CoachSense tabs and reopen.'],
   ['Storage headroom',async()=>{
    const result=capacity(await navigator.storage?.estimate?.());
    if(!result)return null;
    return !result.low;
   },'Less than 50 MiB estimated free. Verify backups before freeing space.'],
   ['App update',async()=>{
    const response=await fetch('/?release='+Date.now(),{cache:'no-store',redirect:'error'});
    if(!response.ok)return null;
    const html=await response.text();
    const reg=await navigator.serviceWorker?.getRegistration();
    if(reg)await reg.update();
    const result=checkVersion(release,html,reg?.waiting||reg?.installing);
    if(!result)return null;
    const detail=checkArea.querySelector('.release-status');
    if(detail)detail.textContent='This screen · '+result.installed+'   /   Hosting · '+result.remote;
    return result.current;
   },'Sync every device, close all CoachSense tabs and reopen online. Keep site data until every play is verified.']
  ];
  checks=await Promise.all(tests.map(async([name,test,help])=>{
   const box=add(checkArea,'article');
   add(box,'strong',name);
   const badge=add(box,'b','Checking…');
   if(name==='App update')add(box,'p','','release-status');
   let ok;
   try{ok=await timeout(test());}catch{ok=name==='App update'?null:false;}
   const state=ok==null?'Unknown':ok?'Passed':'Needs attention';
   badge.textContent=state;badge.className=ok?'pass':'review';
   if(!ok)add(box,'p',ok==null?'Browser could not verify this check. Review manually.':help);
   return {name,state};
  }));
  rerun.disabled=download.disabled=false;update();
 }
 run();
}

function ownerReview(panel,db,id,p,games){
 add(panel,'h3','Owner · Access review');
 const people=audit(p);
 table(panel,['Staff','Role','Effective permissions'],people.map(r=>[r.name,r.role,r.enabled.map(k=>grants[k]).join(', ')||'View only']));
 const flagged=people.filter(r=>r.review).length;
 if(flagged)add(panel,'p',flagged+' staff records have missing roles or ignored grants. Check Staff.');
 add(panel,'p','Use Staff to change permissions. Results includes full backups. Practice includes roster reads. Scouting includes staff notes. Offline copies cannot be remotely erased.');
 add(panel,'h3','Retention and usage');
 add(panel,'p',games.length+' scheduled records · '+games.filter(g=>g.us!=null).length+' finals across all teams. Review old games in Game Day. Removing one deletes its linked cloud copies and scouting plan.');
 add(panel,'p','Check collection sizes on demand using three Firestore count queries. Counts include all seasons. They are not billing totals.');
 const result=group(panel,'pilot-counts');
 button(panel,'Count program records',async e=>{
  e.target.disabled=true;result.textContent='Counting…';
  try{
   const counts=await Promise.all(['practices','development','rosterArchives'].map(async name=>
    (await timeout(getCountFromServer(collection(db,'programs',id,name)))).data().count));
   result.replaceChildren();
   table(result,['Record type','Count'],['Practices, drills and templates','Development records','Roster archives'].map((label,i)=>[label,counts[i]]));
  }catch{result.textContent='Counts unavailable. Check the connection and owner access.';}
  finally{e.target.disabled=false;}
 });
 add(panel,'p','Records do not expire automatically. Set a school-approved retention schedule and contact the Firebase administrator for program-wide removal. Check Firestore usage and budget alerts before adding teams.');
}
