import {trends} from './objective-view.js';
import {pairingScreen} from './pairing.js';
import {managerRoute} from './manager-data.js';
import {managerScreen} from './game-manager.js';
import {openShared} from './shared.js';
import {openDevices} from './devices.js';
import {gameGroups,icon,coachHome,headToHead} from './dashboard.js';
import {today} from './practice-data.js';
import {openPilot} from './pilot.js';
import {roles,allowed,shortcutAllowed} from './pilot-data.js';
import {openScout} from './scout.js';
import {openPractice} from './practice.js';
import {openPlayers} from './roster-view.js';
import {readDirectory,lineup} from './roster-data.js';
import {openSeason} from './season-view.js';
import {openReport} from './report.js';
import {deviceFor,enable,recover,sportOf} from './recovery.js';
import {watch} from './live.js';
import {initializeApp} from 'firebase/app';
import {openCourt,remember,savedCourt,forgetCourt} from './court.js';
import {signInAnonymously,browserLocalPersistence,setPersistence,initializeAuth,browserSessionPersistence,browserPopupRedirectResolver,GoogleAuthProvider,signInWithPopup,signInWithEmailAndPassword,createUserWithEmailAndPassword,sendPasswordResetEmail,sendEmailVerification,onAuthStateChanged,signOut,connectAuthEmulator} from 'firebase/auth';
import {writeBatch,getFirestore,connectFirestoreEmulator,collection,query,where,onSnapshot,addDoc,updateDoc,arrayUnion,arrayRemove} from 'firebase/firestore';

const local=location.hostname==='127.0.0.1';
const app=initializeApp({
 apiKey:'AIzaSyCDfZUk4e1RqAZh9vgdkK_0nfDDYqORX_0',
 authDomain:'coachiq-development-c5e14.firebaseapp.com',
 projectId:local?'demo-coachiq':'coachiq-development-c5e14',
 storageBucket:'coachiq-development-c5e14.firebasestorage.app',
 messagingSenderId:'365699223725',
 appId:'1:365699223725:web:6c661352dd49ddf77db624'
});
const auth=initializeAuth(app,{persistence:[browserSessionPersistence,browserLocalPersistence],popupRedirectResolver:browserPopupRedirectResolver});
const db=getFirestore(app);
if(local){
 connectAuthEmulator(auth,'http://127.0.0.1:9099');
 connectFirestoreEmulator(db,'127.0.0.1',8080);
}
const el=id=>document.getElementById(id);
const view=el('view');
const say=text=>el('status').textContent=text;
let stop=()=>{};
function action(button,task){
 return async event=>{
  event.preventDefault();
  if(button.disabled)return;
  button.disabled=true;
  say('Working…');
  try{
   const result=await task();
   if(button.isConnected&&typeof result==='string')say(result);
  }catch(error){
   if(button.isConnected)say(({
    'auth/invalid-credential':'Check your email and password or use Google.',
    'auth/invalid-login-credentials':'Check your email and password or use Google.',
    'auth/email-already-in-use':'Try signing in or resetting your password.',
    'auth/popup-closed-by-user':'Google sign-in canceled.',
    'auth/weak-password':'Choose a longer password.',
    'permission-denied':'Access denied. Check your program role and Firestore rules.'
   })[error.code]||'Could not finish. Check your connection and try again. '+(error.code||''));
  }finally{button.disabled=false;}
 };
}
function click(id,task){el(id).onclick=action(el(id),task);}
function submit(id,task){el(id).onsubmit=action(el(id).querySelector('button'),task);}
function login(create=false){
 view.innerHTML=`<div class="welcome">
 <div class="playbook">
 <small>COACHIQ &nbsp; / &nbsp; BASKETBALL</small>
 <h2>Program<br>headquarters</h2>
 <p>Plan practice, prepare for opponents and track games with your staff.</p>
 <svg viewBox="0 0 400 310" fill="none" aria-hidden="true">
 <g stroke="#7ad2c9" stroke-width="1.5" opacity=".65">
 <path d="M6 304V6h388v298M40 6v100a163 163 0 0 0 320 0V6M148 6v144h104V6"/>
 <circle cx="200" cy="150" r="52"/><path d="M173 31h54M168 40a32 32 0 0 0 64 0M141 75h7m-7 25h7m104-25h7m-7 25h7"/><circle cx="200" cy="42" r="8"/>
 </g>
 <g stroke="#9dffda" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
 <path d="M76 201Q123 133 174 71m-18 5 18-5-2 18M317 161Q277 107 255 80m1 16-1-16 16 3"/>
 <path d="M217 277 310 196" stroke-dasharray="6 8"/><path d="m296 196 14 0-2 14"/>
 <circle cx="64" cy="219" r="13"/><circle cx="332" cy="176" r="13"/><circle cx="195" cy="289" r="13" fill="#9dffda"/>
 <path d="m119 179 16 16m0-16-16 16m158-38 16 16m0-16-16 16m-101-35 16 16m0-16-16 16" stroke="#ffaf78"/>
 </g></svg></div>
 <div class="sign-card"><h1>${create?'Create a coach account':'Coach sign-in'}</h1>
 <button id="pairBench">Pair iPad · Game manager</button>
 <button id="google">Continue with Google</button>
 <div class="divider">or use email</div><form id="credentials"><label>Email<input type="email" id="email" autocomplete="email" required></label>
 <label>Password<input id="password" type="password" autocomplete="${create?'new':'current'}-password" ${create?'minlength="10" placeholder="At least 10 characters"':''} required></label>
 <button>${create?'Create account':'Sign in'}</button></form>
 <button id="switch">${create?'Back to sign-in':'Create an account'}</button>
 ${create?'':'<button id="reset">Send password reset email</button>'}</div></div>`;
 el('switch').onclick=()=>{say('');login(!create);};
 click('pairBench',async()=>{
  try{await setPersistence(auth,browserSessionPersistence);await signInAnonymously(auth);}
  catch{return 'Pairing unavailable. Check the connection and ask the coach to enable Anonymous sign-in.';}
 });
 click('google',()=>signInWithPopup(auth,new GoogleAuthProvider()));
 submit('credentials',()=> (create?createUserWithEmailAndPassword:signInWithEmailAndPassword)(auth,el('email').value.trim(),el('password').value));
 if(!create)click('reset',async()=>{
  if(!el('email').reportValidity())return 'Enter your email address.';
  await sendPasswordResetEmail(auth,el('email').value.trim());
  return 'If an account exists, check your email.';
 });
}
function show(user){
 document.querySelectorAll('dialog[open]').forEach(panel=>panel.close());
 stop();
 view.classList.remove('signed');
 say('');
 if(!user)return login();
 view.innerHTML='<h1>My programs</h1><p id="account"></p><div id="content"></div><button id="out">Sign out</button>';
 el('account').textContent=user.email;
 click('out',()=>signOut(auth));
 if(user.isAnonymous){
  view.querySelector('h1').textContent='GameDay';
  el('out').textContent='Leave station';
  stop=pairingScreen(db,user,el('content'));return;
 }
 if(!user.emailVerified){
  el('content').innerHTML='<p>Verify your email to open a program. Send the link, open it in your inbox, then return here.</p><button class="primary" id="verify">Send verification email</button><button id="check">I verified my email</button>';
  click('verify',async()=>{await sendEmailVerification(user);return 'Check your inbox and spam folder.';});
  click('check',async()=>{
   await user.reload();
   if(!user.emailVerified)return 'Still waiting for verification.';
   await user.getIdToken(true);
   if(auth.currentUser===user)show(user);
  });
  return;
 }
 const route=managerRoute(location.hash);
 if(route){
  view.querySelector('h1').textContent='GameDay · Single game';
  stop=managerScreen(db,route,el('content'));return;
 }
 stop=workspace(user);
}
import {doc,deleteDoc,serverTimestamp,runTransaction} from 'firebase/firestore';
const safe=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const btn=(text,act,id='',cls='')=>`<button class="${cls}" data-act="${act}" data-id="${safe(id)}">${act==='nav'?icon(id):''}${safe(text)}</button>`;
const field=(label,key,value='',max=80,type='text')=>`<label>${safe(label)}<input name="${key}" required type="${type}" maxlength="${max}" value="${safe(value)}"></label>`;
const select=(label,key,values,current)=>`<label>${safe(label)}<select name="${key}">${values.map(x=>`<option ${x===current?'selected':''}>${safe(x)}</option>`).join('')}</select></label>`;

const dialog=el('editor');
function edit(title,html,save,verb='Save'){
 delete dialog.dataset.resultsProgram;delete dialog.dataset.game;
 dialog.innerHTML=`<h2>${safe(title)}</h2><form>${html}<p role="alert"></p><button>${verb}</button></form><button id="cancel">Cancel</button>`;
 const form=dialog.querySelector('form'),button=form.querySelector('button');
 el('cancel').onclick=()=>dialog.close();
 form.onsubmit=async e=>{
  e.preventDefault();
  if(button.disabled)return;
  button.disabled=true;
  try{
   const values=Object.fromEntries(new FormData(form));
   for(const k in values)if(typeof values[k]==='string')values[k]=values[k].trim();
   await save(values);
   if(form.isConnected)dialog.close();
  }catch(err){
   form.querySelector('[role=alert]').textContent=err.code?'Could not save. Check your connection and permissions.':err.message;
  }finally{button.disabled=false;}
 };
 dialog.showModal();
}
async function logo(file){
 if(!file.size)return '';
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5000000)throw Error('Choose a PNG, JPEG or WebP under 5 MB.');
 const img=await createImageBitmap(file),canvas=document.createElement('canvas');
 canvas.width=canvas.height=128;
 const scale=128/Math.max(img.width,img.height),w=img.width*scale,h=img.height*scale;
 canvas.getContext('2d').drawImage(img,(128-w)/2,(128-h)/2,w,h);
 img.close();
 const url=canvas.toDataURL();
 if(url.length>65000)throw Error('Use a smaller, simpler logo.');
 return url;
}
function workspace(user){
 const uid=user.uid,programs=collection(db,'programs');
 let requested=false,joined=false,all=[],active,page='Home',filter='',games=[],requests=[],subs=[],closed=false;
 const join=location.hash.match(/^#join=([a-zA-Z0-9]{20})$/)?.[1];
 let confirmed=false,pilotPanel;
 const grants=()=>all.map(d=>({id:d.id,results:allowed(d.data(),uid,'results')}));
 const canResume=saved=>shortcutAllowed(saved,grants(),confirmed||navigator.onLine);
 function enforceAccess(){
  if(!confirmed)return;
  const access=grants();
  const saved=savedCourt(uid);
  if(saved&&!shortcutAllowed(saved,access,true)){
   try{forgetCourt(uid);}catch{}
  }
  for(const panel of document.querySelectorAll('dialog[open][data-results-program]')){
   if(!access.some(g=>g.id===panel.dataset.resultsProgram&&g.results))panel.close();
  }
 }
 let formWindow='all';
 let report,seasonPanel,playersPanel,practicePanel,scoutPanel,search='';
 const status={};
 function track(key,snapshot){
  status[key]=snapshot.metadata.hasPendingWrites?'Saving…':snapshot.metadata.fromCache?'Connecting…':'';
  say(Object.values(status).find(Boolean)||'Connected · Changes saved');
 }
 function clear(){
  document.querySelector('dialog.devices')?.close();
  document.querySelector('dialog.shared-board')?.close();
  document.querySelector('dialog.live-view')?.close();
  pilotPanel?.close();
  scoutPanel?.close();practicePanel?.close();playersPanel?.close();seasonPanel?.close();report?.close();search='';
  subs.forEach(fn=>fn());
  subs=[];games=[];requests=[];filter='';page='Home';formWindow='all';
  dialog.close();
  delete status.games;delete status.requests;
 }
 function choose(next){
  if(active?.id!==next?.id)clear();
  active=next;
  // Membership rules read the committed parent. Listening during a local
  // create can permanently fail both child listeners with permission-denied.
  if(next&&!subs.length&&!next.metadata.hasPendingWrites){
   for(const key of next.data().owner===uid?['games','requests']:['games']){
     subs.push(onSnapshot(collection(next.ref,key),{includeMetadataChanges:true},s=>{
      if(closed||next.id!==active?.id)return;
      track(key,s);
      if(key==='games'&&!s.metadata.fromCache&&!s.metadata.hasPendingWrites){
       const ids=new Set(s.docs.map(d=>d.id));
       const saved=savedCourt(uid);
       if(saved?.program===next.id&&!ids.has(saved.id)){
        try{forgetCourt(uid);}catch{}
        draw();
       }
       for(const panel of document.querySelectorAll('dialog[open][data-results-program]')){
        if(panel.dataset.resultsProgram===next.id&&!ids.has(panel.dataset.game))panel.close();
       }
      }
      if(!s.docChanges().length)return;
      const rows=s.docs.map(d=>({...d.data(),id:d.id}));
      if(key==='games'){
       games=rows;
       practicePanel?.updateGames?.(games);
      }else requests=rows;
      draw();
     },err=>{
      if(closed||next.id!==active?.id)return;
      status[key]='Could not load '+key;
      say(status[key]);
      console.error('Could not load',key,err.code);
     }));
   }
  }
  draw();
 }
 function draw(){
  const p=active?.data(),head=p?.owner===uid,info=p?.staff?.[uid]||{};
  const teams=(p?.teams||[]).filter(t=>typeof t==='string');
  const can=key=>allowed(p,uid,key);
  document.querySelector('.objective-trends[open]')?.close();
  const board=document.querySelector('dialog.shared-board[open]');
  if(board)board.refreshMatch(p,games);
  const devices=document.querySelector('dialog.devices[open]');
  if(devices&&!devices.matchesContext(p,games))devices.close();
  if(pilotPanel?.open&&pilotPanel.games!==games)pilotPanel.close();
  if(pilotPanel?.open&&(!p||pilotPanel.context!==JSON.stringify([p.staff,p.members,p.teams,p.season])))pilotPanel.close();
  if(dialog.open&&dialog.dataset.resultsProgram&&!can('results'))dialog.close();
  if(scoutPanel?.open&&(!p||!can('scout')||scoutPanel.context!==JSON.stringify([p.staff,p.members,p.teams,p.season])))scoutPanel.close();
  if(scoutPanel?.open)scoutPanel.updateSchedule(games);
  if(practicePanel?.open&&(!can('practice')||practicePanel.context!==JSON.stringify([p.season,p.teams,p.staff,p.members])))practicePanel.close();
  if(playersPanel?.open&&(!can('results')||!playersPanel.matchesSchedule(games)))playersPanel.close();
  if(seasonPanel?.open&&(!can('results')||!seasonPanel.matchesSchedule(games)))seasonPanel.close();
  if(report?.open&&(!can('results')||!games.some(g=>g.id===report.dataset.game&&g.us!=null)))report.close();
  const person=id=>id===p.owner?'Head coach':p.staff?.[id]?.name||'Assistant · '+id.slice(-5);
  const role=head?'Head coach':info.role||'Assistant coach';
  const menu=all.map(d=>`<option value="${safe(d.id)}" ${active?.id===d.id?'selected':''}>${safe(d.data().name)}</option>`).join('');
  let bindHistory;
  const date=today();
  view.classList.toggle('signed',!!p);
  let html=`<div class="bar">${menu?`<select aria-label="Switch program" id="program">${menu}</select>`:'<h1>My programs</h1>'}${btn('+ Program','new')}</div>`;
  const saved=savedCourt(uid);
  if(canResume(saved)){
   html+=btn('Reopen on this device · '+saved.team+' vs '+saved.opponent,'resume','','primary');
  }
  if(join&&!joined&&!requested&&!all.some(d=>d.id===join))html+=`<article>Request staff access using ${safe(user.email)}. The head coach must approve you.${btn('Request access','join','','primary')}</article>`;
  if(requested&&!all.some(d=>d.id===join))html+='<p>Request sent. Your program will appear after approval.</p>';
  if(!p&&!status.programs&&(!join||joined))html+='<h2>Get your staff together</h2><p>Head coaches can create a program. Joining a staff? Open the link from your head coach.</p>';
  else if(p){
   const badge=/^data:image\/png;base64,[a-zA-Z0-9+/=]+$/.test(p.logo)?`<img alt="" src="${p.logo}">`:`<b>${safe(p.name.slice(0,2).toUpperCase())}</b>`;
   const shown=games.filter(g=>!filter||filter===g.team).sort((a,b)=>a.day.localeCompare(b.day));
   const {finals,future,past}=gameGroups(shown,date);
   const cards=rows=>rows.map(g=>`<div class="row fixture">
   <div class="match-line"><time datetime="${safe(g.day)}">${safe(g.day.slice(5).replace('-','/'))}</time>
   <div><small>${g.day===date?'TODAY · ':''}${safe(g.team)} · ${safe(g.site)} · ${safe(g.day)}</small><strong>${safe(g.opponent)}</strong></div>
   ${g.us==null?'':`<strong class="final-score">${g.us>g.them?'W':g.us===g.them?'T':'L'} ${g.us}–${g.them}</strong>`}</div>
   <div class="match-actions">
   ${can('scout')?btn('Game plan','scout',g.id):''}
   ${g.us==null&&sportOf(p)==='basketball'?btn(head?'Assign stats':'My iPad','devices',g.id):''}
   ${g.crew?btn(g.us==null?'Shared stats':'Box score','shared',g.id,'primary'):(g.us==null?btn('Watch live','watch',g.id):'')}
   ${can('results')&&!g.crew&&g.us!=null?btn('Game report','report',g.id,'primary'):''}
   ${page==='History'?'':`
   ${can('results')&&!g.crew?btn(g.us==null?'Start / resume':'Open tracker','track',g.id,g.us==null?'primary':''):''}
   ${can('results')&&!g.crew?btn('Cloud recovery','recover',g.id):''}
   ${can('results')&&!g.crew?btn(g.us==null?'Enter score':'Edit score','score',g.id):''}${head&&page==='Game Day'?btn('Remove','delete',g.id):''}`}</div></div>`).join('')||'<p class="empty-match">No games here yet.</p>';
   html+=`<div class="hero" style="--school:${safe(p.color||'#66d6ad')}">${badge}<div><small>${safe(p.season||'Season not set')} · ${safe(role)}</small><h1>${safe(p.name)}</h1></div></div>
   <div class="workspace"><nav aria-label="Program">${['Home','Game Day','History',...(can('scout')?['Scouting']:[]),...(can('practice')?['Practice']:[]),'Teams',...(can('results')?['Players']:[]),'Staff','Settings'].map(t=>btn((t==='Staff'&&requests.length?'Staff ('+requests.length+')':t),'nav',t,page===t?'primary':'')).join('')}</nav><div class="desk">`;
   if(can('results')&&sportOf(p)==='basketball'&&['Home','History','Game Day'].includes(page))
    html+='<div class="shortcuts">'+btn('Season analytics','season')+btn('Game plan trends','trends')+(head&&teams.length&&page==='Home'?btn('Import roster','upload'):'')+'</div>';
   if(page==='History'){
    html+='<h2>Game history</h2><div class="bar"><select id="filter" aria-label="Filter teams"><option value="">All teams</option>'+
     teams.map(t=>`<option ${t===filter?'selected':''}>${safe(t)}</option>`).join('')+
     `</select><input type="search" id="search" aria-label="Opponent or date" placeholder="Opponent or date" value="${safe(search)}"></div><div id="historyRows"></div>`;
    bindHistory=()=>{
     function update(){
      const rows=finals.filter(g=>(g.opponent+' '+g.day).toLowerCase().includes(search.trim().toLowerCase()));
      const avg=key=>(rows.reduce((sum,g)=>sum+g[key],0)/rows.length).toFixed(1);
      el('historyRows').innerHTML=rows.length?
       `<div class="counts"><div>Games<b>${rows.length}</b></div><div>Avg scored<b>${avg('us')}</b></div><div>Avg allowed<b>${avg('them')}</b></div></div>`+cards(rows):
       '<p>No results match these filters.</p>';
     }
     el('search').oninput=e=>{search=e.target.value;update();};
     update();
    };
    if(can('results'))html+='<p>Detailed reports require a final cloud backup. Score-only games stay in the record.</p>';
   }
   if(page==='Home'||page==='Game Day'){
    if(!teams.length)html+=head?btn('Add your first team','team','','primary'):'<p>Waiting for the head coach to add teams.</p>';
    else html+=`<div class="bar"><select id="filter" aria-label="Filter teams"><option value="">All teams</option>${teams.map(t=>`<option ${t===filter?'selected':''}>${safe(t)}</option>`).join('')}</select>${can('schedule')?btn('+ Game','game','','primary'):''}</div>`;
    const home=page==='Home';
    const todayFirst=home&&future[0]?.day===date;
    if(home&&!todayFirst)html+=coachHome(finals,formWindow,safe);
    if(home&&future.length){
     const next=future[0],meet=headToHead(finals,next);
     const last=meet.last;
     html+='<div class="next-match"><div class="coach-top"><small>'+(next.day===date?'GAME DAY':'UP NEXT')+'</small><b>'+safe(next.team)+'</b></div>'+
      cards([next])+(last?'<div class="rematch"><div><b>Previous meetings · '+meet.record+'</b><br>Last final · '+safe(last.day)+' · '+last.us+'–'+last.them+' · All seasons</div>'+
       (can('results')&&sportOf(p)==='basketball'?btn('Scout matchup','rematch',next.id):'')+'</div>':'')+'</div>';
     if(todayFirst)html+=coachHome(finals,formWindow,safe);
     if(future.length>1)html+='<h2>On deck</h2>'+cards(future.slice(1,3));
    }else if(future.length||!past.length)html+='<h2>'+(home?'Up next':'Scheduled games')+'</h2>'+cards(future);
    if(past.length)html+=`<h2>Awaiting a final · ${past.length}</h2>${cards(home?past.slice(0,2):past)}`;
    if(home&&(future.length>3||past.length>2))html+=btn('View full schedule','schedule-list');
    if(finals.length||!home)html+=`<h2>Results</h2>${cards(home?finals.slice(0,3):finals)}`;
    if(home&&finals.length>3)html+=btn('All results','all-finals');
    html+=`<p class="fallback">Use Start / resume for scheduled games. The <a href="https://coachcdubb.github.io/CoachIQIQ/" target="_blank" rel="noopener">standalone tracker ↗</a> saves separately.</p>`;
    if(page==='Home'){
     const recent=[...shown].sort((a,b)=>(b.at?.seconds||0)-(a.at?.seconds||0))[0];
     if(recent)html+=`<h2>Latest activity</h2><p>${safe(person(recent.by))} updated ${safe(recent.team)} vs ${safe(recent.opponent)} · ${safe(recent.at?.toDate().toLocaleString()||'Saving')}</p>`;
    }
   }
   if(page==='Teams')html+=`<h2>Teams</h2>${teams.map(t=>btn(t,'open',t)).join('')}${head?btn('+ Add team','team','','primary'):''}`;
   if(page==='Settings'){
    html+=`<h2>Settings</h2><div class="device-grid"><section class="device-card"><h3>This device</h3><p>Display preference for this browser.</p>${btn(el('theme').textContent,'display-mode')}</section>
    <section class="device-card"><h3>Game settings</h3><p>Open a matchup for iPad assignments and the optional play clock. During play, use Game settings for clock adjustments and period controls.</p>${btn('Open Game Day','nav','Game Day')}</section></div>`;
   }
   if(page==='Settings'&&head)html+=`<h2>Program settings</h2><p>For a new season use Players → Season rollover to archive rosters. Editing the label here only renames the current season.</p>${btn('Edit name, season and branding','settings','','primary')}`;
   if(page==='Staff'){
    if(head)html+=`<h2>Invite staff</h2><p>Send the link privately. Approve only verified emails you recognize.</p>${btn('Copy invitation link','invite','','primary')}
    ${requests.map(r=>`<div class="row">${safe(r.email)}${btn('Review','review',r.id)}${btn('Decline','decline',r.id)}</div>`).join('')}`;
    html+=`<h2>Staff · ${p.members.length}/25</h2>${p.members.map(id=>`<div class="row"><div>${safe(person(id))}<br><small>${id===p.owner?'Program owner':safe(p.staff?.[id]?.role||'Assistant coach')}</small></div>${head&&id!==uid?btn('Permissions','review',id)+btn('Remove','remove',id):''}</div>`).join('')}`;
   }
  }
  if(p)html+=btn('Pilot checks','pilot')+'</div></div>';
  view.innerHTML=html+`<div class="bar account">${safe(user.email)}${btn('Sign out','out')}</div>`;
  if(el('program'))el('program').onchange=e=>choose(all.find(d=>d.id===e.target.value));
  view.querySelector('nav button.primary')?.setAttribute('aria-current','page');
  bindHistory?.();
  if(el('scorePick'))el('scorePick').onchange=e=>{
   const sample=games.find(g=>g.id===e.target.value);
   if(sample)el('scoreRead').textContent=sample.team+' '+sample.us+' – '+sample.them+' '+sample.opponent;
  };
  if(el('formWindow'))el('formWindow').onchange=e=>{formWindow=e.target.value;draw();el('formWindow')?.focus({preventScroll:true});};
  if(el('filter'))el('filter').onchange=e=>{filter=e.target.value;draw();};
 }

 view.onclick=async e=>{
  const button=e.target.closest('[data-act]');
  if(!button)return;
  return perform(button.dataset);
 };
 async function perform({act,id,live=false}){
  const ref=active?.ref,p=active?.data();
  const invite=location.origin+location.pathname+'#join='+active?.id;
  try{
   if(act==='out'){
    await setPersistence(auth,browserSessionPersistence);
    return await signOut(auth);
   }
   if(act==='pilot'){
    pilotPanel=openPilot(auth,db,active.id,p,games,draw);
    return;
   }
   if(act==='resume'){
    const saved=savedCourt(uid);
    if(canResume(saved))openCourt(auth,db,saved);
    return;
   }
   if((act==='season'||act==='rematch')&&allowed(p,uid,'results')&&sportOf(p)==='basketball'){
    const next=act==='rematch'?games.find(g=>g.id===id):null;
    seasonPanel=openSeason(db,active.id,games,next?.team||filter,p.season,next);
    seasonPanel.addEventListener('close',e=>{if(seasonPanel===e.target)seasonPanel=null;},{once:true});
   }
   if(act==='report'){
    const g=games.find(x=>x.id===id);
    if(g?.us!=null&&sportOf(p)==='basketball'){
     report=openReport(db,{...g,program:active.id});
     report.addEventListener('close',e=>{if(report===e.target)report=null;},{once:true});
    }
   }
   if(act==='trends'&&allowed(p,uid,'results'))return trends(games,p,filter);
   if(act==='shared'){
    const game=games.find(g=>g.id===id);
    if(game?.crew)openShared(db,active.id,game,p,uid,()=>perform({act:'assign',id,live:true}));
    return;
   }
   if(act==='devices'||act==='assign'&&p.owner===uid){
    const game=games.find(g=>g.id===id);
    if(!game||game.us!=null||sportOf(p)!=='basketball')return;
    const program=active.id;
    const setup=openDevices(db,program,game,p,uid,role=>{
     if(closed||active?.id!==program||auth.currentUser?.uid!==uid)return;
     const current=games.find(g=>g.id===id);
     if(!current||current.us!=null)return;
     if(role==='shared'||current.crew)return perform({act:'shared',id});
     if(role==='scorer'){
      if(allowed(active.data(),uid,'results'))
       perform({act:'track',id});
     }else watch(db,{...current,program,scope:uid+":"+program},p.owner===uid,role);
    },act==='assign'||p.owner===uid&&!game.crew);
    if(live)setup.addEventListener('close',()=>{
     if(!closed&&program===active?.id&&auth.currentUser?.uid===uid&&
       !document.querySelector('dialog.shared-board[open]')&&games.some(g=>g.id===id&&g.us==null))
      perform({act:'shared',id});
    },{once:true});
    return;
   }
   if(act==='watch')watch(db,{...games.find(g=>g.id===id),program:active.id,scope:uid+":"+active.id},p.owner===uid);
   if(act==='track'||act==='recover'){
    if(sportOf(p)!=='basketball')throw Error('Unsupported sport');
    const g=games.find(x=>x.id===id);
    const match={program:active.id,id,team:g.team,opponent:g.opponent,day:g.day,season:p.season||''};
    if(act==='recover')return await recover(db,{...match,us:g.us},uid,()=>{
     if(!closed&&auth.currentUser?.uid===uid&&canResume(match))openCourt(auth,db,match);
    });
    const enabled=deviceFor(uid,match);
    edit(g.team+' vs '+g.opponent,
     (g.us!=null?'<p>Final already posted. Use Game report for a backed-up final or reopen on the original device. Do not start another game.</p>':'')+
     '<p>One tracking device per game. Keep the scheduled teams and date. Finish the game and confirm Send final to update the record.</p>'+
     (g.us!=null?'':enabled?'<p>Automatic cloud backup enabled for this game.</p>':'<label><input type="checkbox" name="cloud"> Automatically back up this game</label><p>Includes player names, game details and notes. Only enable with school approval. Staff with results access can recover the game.</p>')+
     (g.us!=null?'':'<p>Active players load automatically. Confirm names and numbers before starting. Changed rows stay unlinked.</p><label><input type="checkbox" name="manual"> Skip program roster for manual entry or offline use</label>')+
     '<label><input type="checkbox" name="trusted"> Keep me signed in for offline reopening on this personal device</label>'+
     '<p>Replaces your offline shortcut. Never select this on a shared device. Otherwise keep this tab open while offline.</p>',
     async({trusted,cloud,manual})=>{
      let players=[];
      if(!manual&&g.us==null){
       try{
        const data=await readDirectory(db,match.program,p.teams);
        players=lineup(data.players,g.team);
       }catch{
        throw Error('Roster unavailable. Retry online or select Skip program roster to continue.');
       }
      }
      if(closed||active?.id!==match.program||!dialog.open)return;
      if(trusted)await remember(auth,match);
      if(cloud)enable(uid,match);
      if(!closed&&active?.id===match.program&&dialog.open&&canResume(match))openCourt(auth,db,match,players);
     },'Open tracker');
    dialog.dataset.resultsProgram=match.program;dialog.dataset.game=match.id;
   }
   function startPractice(team,draft){
    practicePanel=openPractice(db,active.id,p,uid,games,team,draft);
    practicePanel.addEventListener('close',e=>{if(practicePanel===e.target)practicePanel=null;},{once:true});
   }
   if(act==='scout'||(act==='nav'&&id==='Scouting')){
    if(!allowed(p,uid,'scout'))return;
    scoutPanel=openScout(db,active.id,p,uid,games,act==='scout'?id:'',allowed(p,uid,'results'),
     allowed(p,uid,'practice')?startPractice:null,p.owner===uid&&sportOf(p)==='basketball'?id=>perform({act:'assign',id}):null);
    scoutPanel.addEventListener('close',e=>{if(scoutPanel===e.target)scoutPanel=null;},{once:true});
    return;
   }
   if(act==='nav'&&id==='Practice'){
    startPractice(filter);
    return;
   }
   if(act==='schedule-list'||act==='all-finals'){
    page=act==='schedule-list'?'Game Day':'History';search='';draw();return;
   }
   if((act==='nav'&&id==='Players')||(act==='upload'&&p.owner===uid)){
    playersPanel=openPlayers(db,active.id,p,p.owner===uid,games,act==='upload',filter);
    playersPanel.addEventListener('close',e=>{if(playersPanel===e.target)playersPanel=null;},{once:true});
    return;
   }
   if(act==='display-mode'){el('theme').click();draw();return;}
   if(act==='nav'){page=id;draw();view.querySelector('nav button.primary')?.focus({preventScroll:true});}
   if(act==='open'){page='Game Day';filter=id;draw();}
   if(act==='invite'){
    try{await navigator.clipboard.writeText(invite);say('Invitation copied. Send it privately to your staff.');}
    catch{prompt('Copy this invitation link',invite);}
   }
   if(act==='join'){
    await setDoc(doc(db,'programs',join,'requests',uid),{email:user.email});
    requested=true;history.replaceState(null,'',location.pathname);
    if(!closed)draw();
   }
   if(act==='new'||act==='settings')edit(act==='new'?'Create program':'Program settings',
    field('Program name','name',act==='new'?'':p.name)+
    field('Season','season',act==='new'?'':p.season,30)+
    field('School color','color',act==='new'?'#48ce99':p.color||'#48ce99',7,'color')+
    '<label>School logo (optional)<input type="file" name="file" accept="image/png,image/jpeg,image/webp"></label>'+
    (act==='settings'?'<label><input type="checkbox" name="remove"> Remove logo</label>':''),
    async({file,name,color,season,remove})=>{
     if(!name||!season)throw Error('Enter a name and season.');
     const data={name,season,color};
     if(file.size||remove)data.logo=remove?'':await logo(file);
     if(act==='new'){
      const created=await addDoc(programs,{...data,sport:'basketball',owner:uid,members:[uid],teams:[]});
      if(!closed)choose(all.find(d=>d.id===created.id)||active);
     }else await updateDoc(ref,data);
    });
   if(act==='team')edit('Add team',field('Team name, e.g. Varsity Boys','team','',50),async({team})=>{
    if(!team||p.teams?.some(t=>t.toLowerCase()===team.toLowerCase()))throw Error('Enter a unique team name.');
    await updateDoc(ref,{teams:arrayUnion(team)});
   });
   if(act==='game')edit('Schedule game',select('Team','team',p.teams,filter)+field('Opponent','opponent')+field('Game date','day','',10,'date')+select('Location','site',['Home','Away','Neutral']),async data=>{
    if(!data.opponent)throw Error('Enter your opponent.');
    await addDoc(collection(ref,'games'),{...data,us:null,them:null,at:serverTimestamp(),by:uid});
   });
   if(act==='score'){
    const g=games.find(g=>g.id===id);
    edit('Final score',field(g.team,'us',g.us,3,'number')+field(g.opponent,'them',g.them,3,'number'),async data=>{
     const us=Number(data.us),them=Number(data.them);
     if(![us,them].every(n=>Number.isInteger(n)&&n>=0&&n<=999))throw Error('Use whole scores from 0 to 999.');
     const batch=writeBatch(db);
     batch.update(doc(ref,'games',id),{us,them,at:serverTimestamp(),by:uid});
     batch.delete(doc(ref,'live',id));
     await batch.commit();
    });
   }
   if(act==='delete'&&confirm('Remove this game, score, game plan and all cloud backups?')){
    const batch=writeBatch(db);
    batch.delete(doc(ref,'live',id));
    batch.delete(doc(ref,'scouts',id));
    batch.delete(doc(ref,'devicePlans',id));
    if(games.find(g=>g.id===id)?.crew)batch.delete(doc(ref,'managerAccess',id));
    if(games.find(g=>g.id===id)?.crew)batch.delete(doc(ref,'statBoards',id));
    batch.delete(doc(ref,'games',id));
    batch.delete(doc(ref,'recovery',id));
    batch.delete(doc(ref,'playerLinks',id));
    for(const slot of ['0','1','2'])batch.delete(doc(ref,'recovery',id,'history',slot));
    await batch.commit();
   }
   if(act==='decline')await deleteDoc(doc(ref,'requests',id));
   if(act==='remove'&&confirm('Remove this person from all program teams?'))await updateDoc(ref,{members:arrayRemove(id),['staff.'+id]:deleteField()});
   if(act==='review'){
    const request=requests.find(r=>r.id===id),info=p.staff?.[id]||{};
    edit(request?'Review '+request.email:'Staff permissions',
     field('Display name','name',info.name,60)+select('Role','role',roles,info.role)+
     '<p>All staff can see all teams. Read only disables all permissions. Practice grants roster access. Development also requires Practice.</p>'+
     `<label><input type="checkbox" name="schedule" ${info.schedule?'checked':''}> Schedule games</label>
     <label><input type="checkbox" name="results" ${info.results?'checked':''}> Enter and edit final scores</label>
     <label><input type="checkbox" name="scout" ${info.scout?'checked':''}> View and edit scouting plans and staff notes</label>
     <label><input type="checkbox" name="practice" ${info.practice?'checked':''}> Plan practices, view rosters and take attendance</label>
     <label><input type="checkbox" name="development" ${info.development?'checked':''}> View and record private goals and evaluations</label>`,
     async({name,role,schedule,results,scout,practice,development})=>{
      if(!name)throw Error('Enter a staff name.');
      await runTransaction(db,async tx=>{
       const latest=(await tx.get(ref)).data(),r=doc(ref,'requests',id);
       if(request?(await tx.get(r)).data()?.email!==request.email:!latest.members.includes(id))throw Error('Staff list changed. Reopen Staff.');
       if(request&&latest.members.length>=25)throw Error('All 25 staff spots are filled.');
       const enabled=role!=='Read only';
       tx.update(ref,{members:arrayUnion(id),['staff.'+id]:{name,role,schedule:enabled&&!!schedule,results:enabled&&!!results,scout:enabled&&!!scout,practice:enabled&&!!practice,development:enabled&&!!practice&&!!development}});
       if(request)tx.delete(r);
      });
     },request?'Approve staff member':'Save permissions');
    const role=dialog.querySelector('select');
    const planning=dialog.querySelector('[name=practice]');
    role.onchange=planning.onchange=()=>dialog.querySelectorAll('[type=checkbox]').forEach(c=>{
     c.disabled=role.value==='Read only'||(c.name==='development'&&!planning.checked);
    });
    role.onchange();
   }
  }catch(err){say(act==='join'?'Check your invite link. You may already have a pending request.':'Could not finish. Check connection and permissions.');}
 };
 window.addEventListener('offline',draw);
 window.addEventListener('online',draw);
 say('Connecting…');
 status.programs='Connecting…';draw();
 const unsubscribe=onSnapshot(query(programs,where('members','array-contains',uid)),{includeMetadataChanges:true},s=>{
  if(closed)return;
  track('programs',s);
  const initialServer=!confirmed&&!s.metadata.fromCache&&!s.metadata.hasPendingWrites;
  if(!initialServer&&!s.docChanges().length&&all.length&&subs.length){
   if(!s.metadata.fromCache&&!s.metadata.hasPendingWrites)enforceAccess();
   return;
  }
  all=s.docs;
  if(!s.metadata.fromCache&&!s.metadata.hasPendingWrites){confirmed=true;enforceAccess();}
  if(join&&!joined&&all.some(d=>d.id===join)){joined=true;requested=false;history.replaceState(null,'',location.pathname);choose(all.find(d=>d.id===join));return;}
  choose(all.find(d=>d.id===active?.id)||all[0]);
 },()=>{
  if(closed)return;
  all=[];active=undefined;confirmed=true;
  document.querySelectorAll('dialog[open][data-results-program]').forEach(panel=>panel.close());
  clear();view.innerHTML=btn('Sign out','out');
  say('Cannot load programs. Check published rules and sign in again.');
 });
 return ()=>{
  closed=true;unsubscribe();clear();view.onclick=null;
  window.removeEventListener('offline',draw);window.removeEventListener('online',draw);
 };
}
import {setDoc,deleteField} from 'firebase/firestore';
el('theme').onclick=()=>{
 const dark=document.body.classList.toggle('dark');
 try{localStorage.setItem('theme',dark?'dark':'light');}catch{}
 el('theme').textContent=dark?'Light mode':'Dark mode';
 const mode=document.querySelector('[data-act=display-mode]');if(mode)mode.textContent=el('theme').textContent;
};
try{if(localStorage.getItem('theme')==='dark')el('theme').click();}catch{}
onAuthStateChanged(auth,show);
window.addEventListener('hashchange',event=>{
 if(managerRoute(location.hash)||managerRoute(new URL(event.oldURL).hash))show(auth.currentUser);
});
