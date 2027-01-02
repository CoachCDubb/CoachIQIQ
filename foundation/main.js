import {fieldPhotos,prepareField,fieldPublisher} from './grid-transfer.js';
import {nativeScoring,launchLabels,nativeMatch} from './court-launch.js';
import {publicGoals} from './objectives.js';
import {faceReader} from './faces.js';
import {openFootball} from './grid-store.js';
import {openHub} from './hub.js';
import {hubLink} from './hub-data.js';
import {footballRoles,rulesets} from './football.js';
import {programBar,firstVisit,footballLinks} from './coach-shell.js';
import {footballView,tabs as footballTabs} from './football-view.js';
import {footballOffice} from './football-office.js';
import {autoPublish,inApp,nativeProgram} from './ipad-sync.js';
import {gameRoster} from './rotation.js';
import {matchup} from '../nearby/Web/transfer.js';
import {removeGame} from './remove-game.js';
import {watchBoard,programBoard,boardDefaults} from './board-settings.js';
import {openFilm} from './film.js';
import {byTip} from './tip.js';
import {programLaunch} from './program-launch.js';
import {scheduleBatch,pregame,staffGuide,accessLine,presets,setupAccess,destinations} from './competition-start.js';
import {iqStore,inviteId,routeAccount} from './iq-store.js';
import {coachIQ} from './iq-coach.js';
import {athleteRoute,athleteEditor,renderAthlete} from './athletes.js';
import {getDocsFromServer,getDocFromServer} from 'firebase/firestore';
import {setClub,headquarters,preferences,choices,quickLinks,editIdentity} from './identity.js';
import {finalArt} from './final-art.js';
import {walkthrough} from './competition.js';
import {applyBrand,brand,brandEditor} from './branding.js';
import {seasonSetup,setupStore} from './season-setup.js';
import {center} from './center.js';
import {staffRoute,connection,finder,pendingCounts,gameFilter,toolWords,matchupTime} from './launch.js';
import {trends} from './objective-view.js';
import {pairingScreen} from './pairing.js';
import {managerRoute} from './manager-data.js';
import {managerScreen} from './game-manager.js';
import {openShared} from './shared.js';
import {openDevices} from './devices.js';
import {navigation,fixture,nextGame,gameAction} from './workspace.js';
import {gameGroups,icon,coachHome,formStrip} from './dashboard.js';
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
import {providers,credential,signInHelp,loginGate} from './coach-auth.js';
import {OAuthProvider,linkWithCredential,signInWithCredential,signInAnonymously,browserLocalPersistence,setPersistence,initializeAuth,browserSessionPersistence,browserPopupRedirectResolver,GoogleAuthProvider,signInWithPopup,signInWithEmailAndPassword,createUserWithEmailAndPassword,sendPasswordResetEmail,sendEmailVerification,onAuthStateChanged,signOut,connectAuthEmulator} from 'firebase/auth';
import {writeBatch,getFirestore,connectFirestoreEmulator,collection,query,where,onSnapshot,addDoc,updateDoc,arrayUnion,arrayRemove} from 'firebase/firestore';

const local=!IS_PRODUCTION&&location.hostname==='127.0.0.1';
if(IS_PRODUCTION&&![FIREBASE_WEB.projectId+'.web.app',FIREBASE_WEB.authDomain].includes(location.hostname)){
 document.getElementById('view').textContent='Site mismatch. Open the approved CoachSense site before signing in.';
 throw Error('Unexpected production host');
}
const app=initializeApp(local?{...FIREBASE_WEB,projectId:'demo-coachiq'}:FIREBASE_WEB);
const auth=initializeAuth(app,{persistence:[browserSessionPersistence,browserLocalPersistence],popupRedirectResolver:browserPopupRedirectResolver});
const db=getFirestore(app);
if(local){
 connectAuthEmulator(auth,'http://127.0.0.1:9099');
 connectFirestoreEmulator(db,'127.0.0.1',8080);
}
const el=id=>document.getElementById(id);
const view=el('view');
import {openScrimmage,coachHelp,largeControls,restoreSize} from './coach-help.js';
restoreSize();
const help=el('coachHelp');
el('sizeToggle').onclick=()=>largeControls(!document.body.classList.contains('coach-large'));
help.onclick=()=>coachHelp();
const say=text=>{
 el('status').textContent=text;
 const inline=el('loginFeedback');
 if(inline){
  inline.textContent=text;
  if(text&&text!=='Working…')inline.scrollIntoView({block:'nearest'});
 }
};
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
    'auth/invalid-credential':'Check your email and password. If you used Google before, tap Continue with Google.',
    'auth/invalid-login-credentials':'Check your email and password. If you used Google before, tap Continue with Google.',
    'auth/email-already-in-use':'This email already has an account. Sign in or reset your password.',
    'auth/popup-closed-by-user':'Google sign-in stopped. Tap Continue with Google to try again.',
    'auth/weak-password':'Use a longer password and try again.',
    'permission-denied':'You don’t have access to this action. Check which account you signed in with, then ask the head coach for access.'
   })[error.code]||'Could not finish. Check your connection and try again. '+(error.code||''));
  }finally{button.disabled=false;}
 };
}
function click(id,task){el(id).onclick=action(el(id),task);}
function submit(id,task){el(id).onsubmit=action(el(id).querySelector('button'),task);}
const attempt=loginGate();
const available=inApp()?providers(nativeProgram):Promise.resolve([]);
const getCredential=method=>credential(method,nativeProgram,
 token=>GoogleAuthProvider.credential(token),
 data=>new OAuthProvider('apple.com').credential(data));
async function connectAccount(user,method){
 const name=method==='apple'?'Apple':'Google';
 if(!confirm('Connect '+name+' to '+user.email+'? This allows access to your existing programs with that sign-in. Only link an account you own.'))return 'No changes made.';
 try{
  const cred=await getCredential(method);
  if(auth.currentUser?.uid!==user.uid)return 'Account changed. Reopen settings.';
  await linkWithCredential(user,cred);
  return name+' connected. You can use it next time you sign in.';
 }catch(e){return signInHelp(e.code,false,true);}
}
function login(create=false){
 help.hidden=!!inviteId();
 view.innerHTML=`<div class="welcome">
 <div class="playbook">
 <small>BASKETBALL &nbsp; / &nbsp; FOOTBALL</small>
 <h2>See more.<br>Know more.<br><span>Coach better.</span></h2>
 <p>Plan practice, track the game and review your season with your staff.</p>
 <svg viewBox="0 0 400 192" aria-hidden="true" fill="none">
 <g stroke="#97bfdb" opacity=".33"><path d="M4 188V6H396V188M112 6V57a88 88 0 0 0 176 0V6M176 6v62h48V6"/><circle cx="200" cy="68" r="24"/></g>
 <g stroke="#33f2d0" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
 <path d="M46 142Q99 117 128 44m-14 8 14-8 4 15M352 108Q318 48 268 37m9 14-9-14 15-6"/>
 <circle cx="32" cy="148" r="9"/><circle cx="359" cy="122" r="9"/>
 <path d="m203 164 91-71" stroke-dasharray="5 8"/><path d="m278 94 16-1-5 15"/>
 <circle cx="190" cy="174" r="8" fill="#33f2d0"/>
 <path d="M70 75l15 15M85 75 70 90m172 8 15 15m0-15-15 15m69 37 15 15m0-15-15 15" stroke="white"/>
 </g></svg></div>
 <div class="sign-card"><h1>${create?'Create a coach account':'Sign in'}</h1>
 ${staffRoute(location.hash)?'<p class="staff-callout">Sign in with the email your coach approved. This game link alone does not give you access.</p>':''}
 <p class="coach-intro">${hubLink(location.hash)?'Development Hub invitation · Sign in or create a verified account to request access. No school program is needed.':'Use your team account. Invited staff and players should open their invitation first.'}</p>
 ${!inviteId()&&!create?'<button id="tryScoring" type="button">Try iPad scoring · Basketball · No sign-in</button>':''}
 <div class="coach-providers">
 <button id="google" ${inApp()?'hidden':''}>Continue with Google</button>
 <button hidden id="apple">Sign in with Apple</button>
 </div>
 <p id="loginHint" class="coach-intro"></p>
 ${inApp()?'<label class="coach-remember"><input id="keepCoach" type="checkbox"> Stay signed in on my personal iPad</label>':''}
 <div class="divider">or use email</div><form id="credentials"><label>Email<input type="email" id="email" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
 <label>CoachSense password<input id="password" type="password" autocomplete="${create?'new':'current'}-password" ${create?'minlength="10" placeholder="At least 10 characters"':''} required></label>
 <button>${create?'Create account':'Sign in'}</button></form>
 <button type="button" id="reveal" aria-controls="password" aria-pressed="false">Show password</button>
 <button id="switch">${create?'Back to sign-in':'Create an account'}</button>
 ${create?'':'<button id="reset">Send password reset email</button>'}</div>
 <div class="pair-entry"><div><small>BASKETBALL MANAGER</small><b>Joining a game?</b><p>No account needed. Stay signed out, tap Pair iPad and show your coach the code.</p></div>
 <button id="pairBench">Pair iPad · Basketball manager</button></div></div>`;
 if(inviteId()){
  view.querySelector('.sign-card h1').textContent=create?'Create player account':'PlayerIQ sign-in';
  view.querySelector('.coach-intro').textContent='Use your player email. Your coach will confirm your roster spot.';
  view.querySelector('.pair-entry').hidden=true;
 }
 if(el('tryScoring'))el('tryScoring').onclick=openScrimmage;
 el('reveal').onclick=()=>{
  const visible=el('password').type==='password';
  el('password').type=visible?'text':'password';
  el('reveal').textContent=visible?'Hide password':'Show password';
  el('reveal').setAttribute('aria-pressed',String(visible));
 };
 el('switch').onclick=()=>{say('');login(!create);};
 click('pairBench',async()=>{
  if(inApp())return nativeProgram('court');
  try{await setPersistence(auth,browserSessionPersistence);await signInAnonymously(auth);}
  catch{return 'This iPad could not connect. Check Wi-Fi and try Pair iPad again. If it still fails, ask your CoachSense administrator to check Anonymous sign-in.';}
 });
 const google=el('google'),apple=el('apple'),card=google.closest('.sign-card');
 const hint=el('loginHint'),keep=el('keepCoach');
 const email=el('email'),password=el('password');
 if(inApp()){
  card.classList.add('ipad-login');
  if(el('tryScoring'))view.querySelector('.pair-entry').append(el('tryScoring'));
  if(!inviteId()&&!staffRoute(location.hash)&&!hubLink(location.hash))card.querySelector('.coach-intro').hidden=true;
  const feedback=document.createElement('p');
  feedback.id='loginFeedback';feedback.setAttribute('role','status');
  hint.after(feedback);
  hint.textContent='Use your CoachSense password here. If you joined through Google, open CoachSense in Safari or request a password using the same email.';
  el('pairBench').textContent='Join game on this iPad';
  el('pairBench').previousElementSibling.querySelector('p').textContent='No sign-in needed. Enter the code from the lead iPad.';
  available.then(list=>{
   if(!card.isConnected)return;
   google.hidden=!list.includes('google');
   apple.hidden=!list.includes('apple');
   if(list.length)hint.textContent='Already have a team? Use your original sign-in. Add another in Account & privacy.';
   if(!list.length)card.querySelector('.divider').hidden=true;
  });
 }
 const run=(kind,fn)=>attempt(kind,async()=>{
  const controls=[...card.querySelectorAll('button,input')].filter(b=>!b.disabled);
  controls.forEach(b=>b.disabled=true);
  try{
   if(kind!=='reset'&&inApp())await setPersistence(auth,keep.checked?browserLocalPersistence:browserSessionPersistence);
   if(!card.isConnected)return;
   return await fn();
  }finally{controls.forEach(b=>b.disabled=false);}
 }).catch(e=>signInHelp(e.code,!google.hidden,kind==='provider'));
 for(const method of ['google','apple']){
  click(method,()=>run('provider',async()=>{
   if(!inApp())return signInWithPopup(auth,new GoogleAuthProvider());
   const cred=await getCredential(method);
   if(card.isConnected&&!auth.currentUser)return signInWithCredential(auth,cred);
  }));
 }
 submit('credentials',()=>run('password',()=> (create?createUserWithEmailAndPassword:signInWithEmailAndPassword)(auth,email.value.trim(),password.value)));
 if(!create)click('reset',()=>{
  if(!email.reportValidity())return 'Enter your team email first.';
  return run('reset',async()=>{
   await sendPasswordResetEmail(auth,email.value.trim());
   return 'If an account exists, check your email. Look in spam too. Use the newest link. This changes only your CoachSense password.';
  });
 });
}
function show(user){
 help.hidden=true;help.onclick=()=>coachHelp();
 applyBrand(document.body,null);
 document.querySelectorAll('dialog[open]').forEach(panel=>panel.close());
 stop();
 view.classList.remove('signed');
 say('');
 if(!user)return login();
 view.innerHTML='<h1>My programs</h1><p id="account"></p><div id="content"></div><button id="out">Sign out</button>';
 el('account').textContent=user.email;
 click('out',()=>signOut(auth));
 if(user.isAnonymous){
  view.querySelector('h1').textContent='Manager station';
  el('out').textContent='Leave station';
  stop=pairingScreen(db,user,el('content'));return;
 }
 if(!user.emailVerified){
  el('content').innerHTML='<p>Confirm your email first. Send the link, open it in your email, then return to CoachSense.</p><button class="primary" id="verify">Send verification email</button><button id="check">I verified my email</button>';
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
 // A prepared offline court belongs to this UID. Its normal grant checks resume on reconnect.
 if(!navigator.onLine&&!inviteId()&&savedCourt(user.uid)){stop=workspace(user);return;}
 stop=routeAccount(db,user,el('content'),()=>workspace(user));
}
import {asset,mediaId,mediaEditor,showPhoto,mediaUrl} from './team-media.js';
import {getDoc,doc,deleteDoc,serverTimestamp,runTransaction} from 'firebase/firestore';
const safe=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const btn=(text,act,id='',cls='')=>`<button class="${cls}" data-act="${act}" data-id="${safe(id)}">${act==='nav'?icon(id):['season','trends','upload'].includes(act)?icon(act):''}${safe(text)}</button>`;
const field=(label,key,value='',max=80,type='text')=>`<label>${safe(label)}<input name="${key}" required type="${type}" maxlength="${max}" value="${safe(value)}"></label>`;
const select=(label,key,values,current)=>`<label>${safe(label)}<select name="${key}">${values.map(x=>`<option ${x===current?'selected':''}>${safe(x)}</option>`).join('')}</select></label>`;

import {installOutsideTap,canLeave,cancelPanel,resetEdits} from '../offline-app/src/outside.js';
const dialog=el('editor');
installOutsideTap(panel=>{
 // Only coach panels opt in. A live scoring workspace, pairing handoff,
 // upload or recovery operation must never end on a stray tap.
 if(panel.matches('.game-finder,.coach-help,.tour,.devices,.bench-brief,.station-check,.pending-sheet,.spot-picker,.view-picker,.book-sheet,.objective-trends,.season,.live-view,.full-photo,.score-art,.pilot')){
  return cancelPanel(panel);
 }
 if(panel===dialog&&panel.querySelector('form button:disabled'))return;
 if(panel.querySelector('[aria-busy=true]'))return;
 if(panel.matches('#editor,.identity-panel:not(.athlete-editor),.individual-stats,.objective-editor,.repair-sheet,.coach-options,.team-media,.postgame,.center:not(.doc-review)')&&canLeave(panel))cancelPanel(panel);
});
async function courtPhotos(ref,players){
 const read=faceReader(ref,'portraits');
 const photos=await Promise.all(players.map(async x=>{
  const src=await read(x.playerId);
  if(!src)return null;
  const image=new Image();image.src=src;
  try{
   await image.decode();
   const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
   canvas.getContext('2d').drawImage(image,0,0,64,64);
   return [x.jersey,canvas.toDataURL()];
  }catch{return null;}
 }));
 return Object.fromEntries(photos.filter(Boolean));
}
function edit(title,html,save,verb='Save'){
 resetEdits(dialog);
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
 help.hidden=false;
 help.onclick=()=>openHelp();
 function openHelp(tab){
  const program=active?.data(),key=active?.id;
  if(program?.sport==='football')return edit('Football essentials','<p>Choose your level above the roster. Add one player or download the template and import a team.</p><p>Under Schedule, add matchups. In the updated app the head coach can choose Start on iPad while online, then score offline. Open Football to resume. Lock the final and reconnect with this program open. Choose Track online for web scoring with a reliable connection.</p><p>In the app tap Add iPads. On each helper, open Football and enter the code under Assistant iPad. Compare the numbers before approving. Open Staff to assign each unit. Only one person should enter each play. Staff is where the head coach approves access. Connect to the internet to make changes.</p>',()=>{},'Got it');
  const current=program&&sportOf(program)==='basketball'&&program.members.includes(uid);
  return coachHelp({member:!!current,owner:program?.owner===uid,teams:!!program?.teams?.length,games:!!games.length},action=>{
   if(closed||!current||active?.id!==key||!active.data().members.includes(uid))return;
   if(['team','onboard'].includes(action.act)&&active.data().owner!==uid)return;
   perform(action);
  },tab);
 }
 const uid=user.uid,programs=collection(db,'programs');
 let requested=false,joined=false,all=[],active,page='Home',filter='',games=[],requests=[],subs=[],closed=false;
 const football=footballOffice({db,uid,dialog,edit,select,field,btn,safe});
 const fieldApp=inApp()&&navigator.userAgent.includes('CoachSenseField/43');
 const currentField=()=>!closed&&auth.currentUser?.uid===uid&&active?.data().sport==='football'&&active.data().owner===uid?active.ref:null;
 let fieldFixture='';
 async function refreshField(){
  const ref=currentField();
  if(!fieldApp||!ref)return;
  const fixture=await nativeProgram('fieldStatus',{program:ref.id,uid}).catch(()=>'');
  if(currentField()?.id!==ref.id)return;
  if(fieldFixture!==fixture){fieldFixture=fixture;draw();}
  window.dispatchEvent(new Event('coachSync'));
 }
 if(fieldApp)window.addEventListener('fieldStatus',refreshField);
 const stopField=fieldApp?fieldPublisher(uid,currentField,nativeProgram):()=>{};
 const autoCourt=navigator.userAgent.includes('CoachSenseGameDay/35H')&&inApp();
 let photoCheck='',photoBusy=false;
 async function refreshCourt(force=false){
  if(!autoCourt||closed||photoBusy||!navigator.onLine||active?.data().owner!==uid||sportOf(active.data())!=='basketball')return;
  const ref=active.ref;
  photoBusy=true;
  try{
   const raw=await nativeProgram('activeRoster',{program:ref.id,uid});
   if(!raw)return;
   const target=JSON.parse(raw);
   if(!force&&target.game===photoCheck)return;
   const directory=await readDirectory(db,ref.id,active.data().teams);
   const players=lineup(directory.players,target.team);
   const faces=await courtPhotos(ref,players);
   if(closed||active?.id!==ref.id||auth.currentUser?.uid!==uid||active.data().owner!==uid)return;
   const photos={...target,roster:gameRoster(players),ids:players.map(x=>x.playerId),faces};
   await nativeProgram('photos',{value:JSON.stringify(photos)});
   photoCheck=target.game;
  }catch{/* A missing connection must never interrupt scoring. */}
  finally{photoBusy=false;}
 }
 const retryPhotos=()=>refreshCourt(true);
 function showCourtSeason(event){
  const {team,program}=event.detail||{};
  if(closed||!navigator.onLine||auth.currentUser?.uid!==uid||active?.id!==program||
     sportOf(active.data())!=='basketball'||!allowed(active.data(),uid,'results')||!active.data().teams.includes(team))return;
  event.preventDefault();
  seasonPanel?.close();
  seasonPanel=openSeason(db,program,games,team,active.data().season);
  seasonPanel.addEventListener('close',e=>{if(seasonPanel===e.target)seasonPanel=null;},{once:true});
 }
 if(autoCourt){
  window.addEventListener('online',retryPhotos);
  window.addEventListener('courtRoster',retryPhotos);
  window.addEventListener('courtSeason',showCourtSeason);
 }
 const stopPublishing=autoPublish(db,uid,()=>!closed&&active?.data().owner===uid&&sportOf(active.data())==='basketball'?active.id:null);
 let hub;
 function launchHub(){hub?.close();hub=openHub(db,user);}
 if(hubLink(location.hash))launchHub();
 const join=location.hash.match(/^#join=([a-zA-Z0-9]{20})$/)?.[1];
 const prefKey='coachiq-default:'+JSON.stringify([app.options.projectId,uid]);
 function preferred(){try{return localStorage.getItem(prefKey);}catch{return null;}}
 let sizes={},scope='';
 let tourPanel,confirmed=false,setupPanel,settingsPanel,pilotPanel,findPanel,highlight='',notice='';
 let link=staffRoute(location.hash);
 function dismissLink(){
  link=null;
  history.replaceState(null,'',location.pathname+location.search);
 }
 function showGame(id){
  if(!games.some(g=>g.id===id)){
   notice='Can’t find this game. Check the school and team, or ask the coach for a new link.';
   draw();return;
  }
  if(active?.data().sport==='football'){
   const target=games.find(g=>g.id===id);
   filter=target.team;highlight=id;page='Schedule';draw();
  }else{
   highlight=id;page=games.find(g=>g.id===id).us!=null?'History':'Game Day';filter='';search='';draw();
  }
  const card=[...view.querySelectorAll('[data-match-id]')].find(c=>c.dataset.matchId===id);
  if(card){
   card.tabIndex=-1;card.focus({preventScroll:true});card.scrollIntoView({block:'center'});
  }
 }
 function resolveLink(){
  if(!link||!confirmed||active?.id!==link.program||status.games!=='')return;
  const id=link.game;dismissLink();showGame(id);
 }
 function find(){

  if(!active||document.querySelector('dialog[open]'))return;
  const footballSearch=sportOf(active.data())==='football';
  const links=()=>footballSearch?footballLinks(active?.data(),uid):destinations(active?.data(),uid,true);
  const programId=active.id;
  function primary(g){
   const p=active?.data();
   if(!g||active?.id!==programId||!p?.members.includes(uid))return null;
   const football=p.sport==='football';
   if(football!==footballSearch)return null;
   const native=football?fieldApp:nativeScoring();
   if(native&&p.owner===uid&&allowed(p,uid,'results')){
    const action=nativeMatch(g,football?'football':'basketball',fieldFixture);
    if(action)return action;
   }
   return football?[g.us==null?'Track football':'Game report','fb-live']:gameAction(g,allowed(p,uid,'results'));
  }
  findPanel=finder(active.data().name,()=>games,today(),showGame,links,(act,id)=>{
   if(active?.id===programId&&links().some(([,a,k])=>a===act&&k===id))perform({act,id});
  },g=>{
   const item=primary(g);
   if(!item)return null;
   const [label,act]=item;
   return {label,run(){
    const latest=games.find(row=>row.id===g.id);
    const next=primary(latest);
    if(next&&next[0]===label&&next[1]===act&&latest.team===g.team&&latest.opponent===g.opponent&&latest.day===g.day&&latest.time===g.time&&latest.site===g.site)return act==='show-game'?showGame(g.id):perform({act,id:g.id});
    if(active?.id===programId&&latest)showGame(g.id);
   }};
  });
 }
 function shortcut(e){
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'&&active&&!document.querySelector('dialog[open]')){
   e.preventDefault();find();
  }
 }
 document.addEventListener('keydown',shortcut);
 const grants=()=>all.filter(d=>sportOf(d.data())==='basketball').map(d=>({id:d.id,results:allowed(d.data(),uid,'results')}));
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
 let filmPanel,report,seasonPanel,playersPanel,practicePanel,scoutPanel,search='';
 function waiting(){
  try{return pendingCounts(localStorage,active?.id,uid);}catch{return null;}
 }
 function refreshPending(){
  if(closed)return;
  const box=el('local-queue');
  if(!box)return;
  const counts=waiting();
  box.replaceChildren();box.hidden=counts?.size===0;
  if(!counts){box.textContent='This device can’t save plays right now. Pause scoring and check the space available on this device.';return;}
  for(const [game,n] of counts){
   const match=games.find(g=>g.id===game);
   const line=document.createElement('div');
   line.textContent=n+' local '+(n===1?'change':'changes')+' to check on this device. Stay signed in. Reconnect and check the play log. Do not enter the play twice. ';
   if(match?.crew){
    const button=document.createElement('button');
    button.textContent='Review '+match.team+' vs '+match.opponent;
    button.dataset.act='shared';button.dataset.id=game;
    line.append(button);
   }else line.textContent+='Check schedule access before leaving.';
   box.append(line);
  }
 }
 function afterBoard(e){if(e.target.matches?.('.shared-board'))refreshPending();}
 document.addEventListener('close',afterBoard,true);
 window.addEventListener('storage',refreshPending);
 const status={};
 function refreshConnection(){
  if(tourPanel?.open)tourPanel.refresh();
  const state=connection(status,navigator.onLine);
  const note=el('network-note');
  if(!note)return;
  if(active?.data().sport==='football'&&!navigator.onLine)state.note='Reconnect to load your roster and save changes.';
  note.hidden=!state.note;
  note.querySelector('strong').textContent=state.label;
  note.querySelector('span').textContent=state.note;
  note.querySelector('button').hidden=!state.retry;
 }
 function track(key,snapshot){
  status[key]=snapshot.metadata.hasPendingWrites?'Saving…':snapshot.metadata.fromCache?'Connecting…':'';
  refreshConnection();
  say(Object.values(status).find(Boolean)||'Connected · Changes saved');
 }
 let club={},plans=[],planOff,planKey='';
 const homeKey=()=>JSON.stringify(['club-home',uid,active?.id]);
 function dailyPlans(enabled){
  const day=today(),key=enabled?active.id+day:'';
  if(key===planKey)return;
  planOff?.();planKey=key;plans=[];
  if(!enabled)return;
  planOff=onSnapshot(query(collection(active.ref,'practices'),where('data.day','==',day)),snap=>{
   if(closed||key!==planKey)return;
   plans=snap.docs.map(d=>d.data()).filter(r=>r.kind==='plan').map(r=>r.data);
   if(page==='Home'&&plans.length)draw();
   else if(page==='Home'&&snap.docChanges().length)draw();
  },()=>{if(key===planKey){plans=[];draw();}});
 }
 const media=new Map(),covers=new Map();
 function watchPhotos(team){
  const program=active;
  const desired=new Set(['',team].map(t=>mediaId('photo',t)));
  for(const [key,off] of covers)if(!desired.has(key)){
   off();covers.delete(key);media.delete(key);
  }
  for(const key of desired)if(!covers.has(key)){
   const off=onSnapshot(doc(program.ref,'teamMedia',key),snap=>{
    if(closed||active?.id!==program.id||covers.get(key)!==off)return;
    if(!snap.exists()&&!media.has(key))return;
    if(snap.exists())media.set(key,snap.data());else media.delete(key);
    if(page==='Home')draw();
   },()=>{if(covers.get(key)===off){media.delete(key);draw();}});
   covers.set(key,off);
  }
 }
 let closeGrid;
 function clear(){
  closeGrid?.();football.reset();
  document.querySelector('dialog.coach-help[open]')?.close();
  for(const el of document.querySelectorAll('.iq-preview[open],.iq-office[open],.score-art[open],.identity-panel[open]'))el.close();
  dailyPlans(false);club={};setClub(null);
  document.querySelector('dialog.team-media[open]')?.close();
  document.querySelector('dialog.full-photo[open]')?.close();
  for(const off of covers.values())off();
  covers.clear();media.clear();
  applyBrand(document.body,null);
  tourPanel?.close();
  findPanel?.close();highlight='';notice='';
  document.querySelector('dialog.devices')?.close();
  document.querySelector('dialog.shared-board')?.close();
  document.querySelector('dialog.live-view')?.close();
  setupPanel?.close();
  settingsPanel?.close();
  pilotPanel?.close();
  scoutPanel?.close();practicePanel?.close();playersPanel?.close();seasonPanel?.close();filmPanel?.close();report?.close();search='';
  subs.forEach(fn=>fn());
  fieldFixture='';subs=[];games=[];requests=[];filter='';page='Home';formWindow='all';
  dialog.close();
  delete status.games;delete status.requests;
 }
 function choose(next){
  if(active?.id!==next?.id)clear();
  if(next?.data().sport==='football'&&JSON.stringify(next.data().staff)!==JSON.stringify(active?.data().staff))closeGrid?.();
  if(next?.data().sport==='football'&&JSON.stringify(next.data().staff?.[uid])!==JSON.stringify(active?.data().staff?.[uid])){
   closeGrid?.();football.reset();dialog.close();
  }
  active=next;
  if(fieldApp&&currentField())refreshField();
  // Membership rules read the committed parent. Listening during a local
  // create can permanently fail both child listeners with permission-denied.
  if(next&&!subs.length&&!next.metadata.hasPendingWrites){
   if(sportOf(next.data())==='basketball'){
   subs.push(watchBoard(next.ref,uid));
   subs.push(onSnapshot(doc(next.ref,'identity','current'),snap=>{
    if(closed||next.id!==active?.id)return;
    club=snap.data()||{};draw();
   },()=>{if(!closed&&next.id===active?.id){club={};draw();}}));
   }
   subs.push(onSnapshot(query(collection(next.ref,'teamMedia'),where('kind','in',['logo','opponent'])),snap=>{
    if(closed||next.id!==active?.id)return;
    for(const change of snap.docChanges()){
     if(change.type==='removed')media.delete(change.doc.id);
     else media.set(change.doc.id,change.doc.data());
    }
    document.querySelector('dialog.team-media[open]')?.refresh();
    if(snap.docChanges().length)draw();
   },()=>{if(!closed&&next.id===active?.id)say('Logo library unavailable. Check program access.');}));
   for(const key of next.data().owner===uid?['games','requests']:['games']){
     status[key]='Connecting…';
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
      if(!s.docChanges().length&&!(key==='games'&&!s.metadata.fromCache&&(!s.size||games.length!==s.size))){
       if(key==='games')resolveLink();
       return;
      }
      const rows=s.docs.map(d=>({...d.data(),id:d.id}));
      if(key==='games'){
       if(next.data().sport==='football'&&!rows.length&&!games.length){refreshConnection();return;}
       games=rows;
       resolveLink();
       practicePanel?.updateGames?.(games);
      }else requests=rows;
      draw();
     },err=>{
      if(closed||next.id!==active?.id)return;
      status[key]='Could not load '+key;
      refreshConnection();say(status[key]);
      console.error('Could not load',key,err.code);
     }));
   }
  }
  draw();
 }
 function draw(){
  void refreshCourt();
  const p=active?.data(),head=p?.owner===uid,info=p?.staff?.[uid]||{};
  if(findPanel?.open)findPanel.refresh();
  applyBrand(document.body,p);
  setClub(p,club,media);
  const prefs=preferences(homeKey());
  const teams=(p?.teams||[]).filter(t=>typeof t==='string');
  const can=key=>allowed(p,uid,key);
  dailyPlans(!!(p&&sportOf(p)==='basketball'&&subs.length&&can('practice')));
  document.querySelector('.objective-trends[open]')?.close();
  const board=document.querySelector('dialog.shared-board[open]');
  if(board)board.refreshMatch(p,games);
  const devices=document.querySelector('dialog.devices[open]');
  if(devices&&!devices.matchesContext(p,games))devices.close();
  if(tourPanel?.open&&!tourPanel.matchesProgram(p,games))tourPanel.close();
  if(setupPanel?.open&&(!head||setupPanel.context!==JSON.stringify([p.teams,p.season,p.name])))setupPanel.close();
  if(settingsPanel?.open&&(settingsPanel.context!==JSON.stringify(p)||settingsPanel.games!==games))settingsPanel.close();
  if(pilotPanel?.open&&pilotPanel.games!==games)pilotPanel.close();
  if(pilotPanel?.open&&(!p||pilotPanel.context!==JSON.stringify([p.staff,p.members,p.teams,p.season])))pilotPanel.close();
  if(dialog.open&&dialog.dataset.resultsProgram&&!can('results'))dialog.close();
  if(scoutPanel?.open&&(!p||!can('scout')||scoutPanel.context!==JSON.stringify([p.staff,p.members,p.teams,p.season])))scoutPanel.close();
  if(scoutPanel?.open)scoutPanel.updateSchedule(games);
  if(practicePanel?.open&&(!can('practice')||practicePanel.context!==JSON.stringify([p.season,p.teams,p.staff,p.members])))practicePanel.close();
  if(playersPanel?.open&&(!can('results')||!playersPanel.matchesSchedule(games)))playersPanel.close();
  if(seasonPanel?.open&&(!can('results')||!seasonPanel.matchesSchedule(games)))seasonPanel.close();
  if(filmPanel?.open&&(!can('results')||!games.some(g=>g.id===filmPanel.dataset.game&&g.us!=null&&g.revision===filmPanel.revision&&g.us===filmPanel.us&&g.them===filmPanel.them)))filmPanel.close();
  if(report?.open&&(!can('results')||!games.some(g=>g.id===report.dataset.game&&g.us!=null)))report.close();
  const person=id=>id===p.owner?'Head coach':p.staff?.[id]?.name||'Assistant · '+id.slice(-5);
  const role=head?'Head coach':info.role||'Assistant coach';
  const menu=all.map(d=>`<option value="${safe(d.id)}" ${active?.id===d.id?'selected':''}>${safe(d.data().name)} · ${d.data().sport==='football'?'Football':'Basketball'}</option>`).join('');
  let bindHistory;
  const date=today();
  document.title=p?.sport==='football'?'CoachSense · Football':'CoachSense · GameDay';
  view.classList.toggle('signed',!!p);
  const welcome=!p&&!all.length&&!status.programs&&(!join||joined);
  let html=p||welcome||!menu?'':`<div class="bar">${menu?`<select aria-label="Switch program" id="program">${menu}</select>`:'<h1>My programs</h1>'}${btn('+ Program','new')}</div>`;
  const saved=savedCourt(uid);
  if(p?.sport!=='football'&&canResume(saved)){
   html+=btn('Reopen on this device · '+saved.team+' vs '+saved.opponent,'resume','','primary');
  }
  if(join&&!joined&&!requested&&!all.some(d=>d.id===join))html+=`<article>Request staff access using ${safe(user.email)}. The head coach must approve you.${btn('Request access','join','','primary')}</article>`;
  if(requested&&!all.some(d=>d.id===join))html+='<p>Request sent. Your team will appear here when the head coach approves you.</p>';
  if(notice)html+='<div role="status" class="launch-note">'+safe(notice)+btn('Dismiss','dismiss')+'</div>';
  if(welcome&&inApp())html+='<p class="staff-callout">Already have a team? Check that '+safe(user.email)+' is the account you used before. If your program is missing, sign out and use your original sign-in.</p>';
  if(welcome)html+=firstVisit(btn);
  else if(!p&&!menu&&status.programs&&!join&&!saved)html+='<p role="status">Checking for your programs…</p>';
  else if(p){
   const identity=brand(p);
   if(page==='Home'&&subs.length)watchPhotos(filter);
   const cover=page==='Home'&&asset(media,'photo',filter);
   const logoSrc=asset(media,'logo',filter)||identity.logo;
   const badge=logoSrc?`<img alt="" src="${logoSrc}">`:`<b>${safe(identity.mark)}</b>`;
   const nextScope=JSON.stringify([active.id,page,filter]);
   if(scope!==nextScope){scope=nextScope;sizes={};}
   const shown=games.filter(g=>page==='Staff'||!filter||filter===g.team).sort(byTip);
   const {finals,future,past}=gameGroups(shown,date);
   const options={opponentLogo:g=>asset(media,'opponent',g.team,g.opponent),page,can,head,basketball:sportOf(p)==='basketball',today:date,btn,safe};
   const cards=rows=>rows.map(g=>fixture(g,options)).join('')||'<p class="empty-match">No games here yet.</p>';
   const batch=(list,key)=>{
    const {visible,left}=scheduleBatch(list,sizes[key]||16,highlight);
    return cards(visible)+(left?btn('Show '+Math.min(16,left)+' more · '+left+' remaining','more-games',key,'load-games'):'');
   };
   const schedule=page==='Home'||page==='Game Day';
   const featured=page==='Game Day'&&options.basketball&&future.length>0;
   const teamFilter=`<select id="filter" aria-label="Filter teams"><option value="">All teams</option>${teams.map(t=>`<option ${t===filter?'selected':''}>${safe(t)}</option>`).join('')}</select>`;
   if(!options.basketball){
    if(['Playbook','Analytics','Coordinator','Depth chart','Roster'].includes(page)&&!filter)filter=teams[0]||'';
    const picker=['Playbook','Analytics','Coordinator','Depth chart','Roster'].includes(page)?teamFilter.replace('<option value="">All teams</option>',''):teamFilter;
    html+=footballView({fieldFixture,fieldApp,p,role,head,can,page,menu,teamFilter:picker,filter,cover,badge,shown,date,btn,safe,preferred:preferred()===active.id,error:status.games});
    html+='<div id="network-note" class="launch-note" hidden><strong></strong> <span></span>'+btn('Retry','retry-list')+'</div>';
   }else{
   html+=programBar(menu,btn)+`<div class="program-bar${page==='Home'?' team-page':''}${cover?' has-photo':''}">
   ${cover?'<button type="button" class="show-photo team-frame" aria-label="View full team photo"><img alt="" class="team-photo" src="'+cover+'"></button>':''}
   <div class="crest" style="--school:${/^#[0-9a-f]{6}$/i.test(p.color)?p.color:'#36be99'}">${badge}</div>
   <div class="program-name"><small>${all.length>1?'Basketball · ':''}${filter?safe(filter)+' · ':''}${safe(p.season||'Season not set')} · ${safe(role)}</small>
   <h1>${safe(p.name)}</h1>${club.motto?'<div class="club-motto">'+safe(club.motto)+'</div>':''}</div>
   <div class="program-tools">${head&&page==='Home'?btn('Photos & logos','media'):''}${schedule&&teams.length?teamFilter+(can('schedule')?btn('+ Game','game','','primary'):''):''}</div></div>
   <div id="local-queue" class="launch-note" role="status" hidden></div>
   <div id="network-note" class="launch-note" role="status" hidden><div><strong></strong> <span></span></div>${btn('Retry','retry-list')}</div>
   <div class="workspace">${navigation(page,can,requests,btn,prefs.hidden,head)}<div class="desk">`;
   const walkthroughLink=options.basketball?btn('Program walkthrough','walkthrough'):'';
   const shortcuts=can('results')&&options.basketball?'<div class="shortcuts">'+btn('Season analytics','season')+btn('Game plan trends','trends')+(head&&teams.length&&page==='Home'?btn('Import roster','upload'):'')+'</div>':'';
   if(options.basketball&&page==='Staff'){
    html+=staffGuide(p,uid,future,btn,safe);
    html+='<div class="tour-open">'+btn('Program walkthrough','walkthrough')+'<small>Game prep · Staff roles · Recovery</small></div>';
   }
   if(page==='Home'&&head&&!teams.length&&options.basketball){
    html+='<div class="first-program"><small>FIRST TEAM</small><h2>Which team will you coach?</h2><p>Add one level, like Varsity. Next, bring in your roster and schedule.</p>'+btn('Add your first team','team','','primary')+'</div>';
   }
   const firstSeason=page==='Home'&&head&&!games.length&&status.games==='';
   if(firstSeason&&teams.length){
    html+='<div class="first-program"><small>GET STARTED</small><h2>Set up your season</h2><p>Import a roster or schedule with Season setup. Review names and dates before saving. Playing today? Tap + Game above to add one matchup.</p>'+btn('Season setup','onboard','','primary')+btn('Try a practice game','rehearse')+'</div>';
   }
   if(page==='Game Day'&&head&&teams.length)html+=btn('Season setup','onboard');
   if(page==='Game Day'&&options.basketball){
    const selected=featured?future.shift():null;
    if(selected){

     html+='<div class="bench-next">'+fixture(selected,options,true)+pregame(p,selected,uid,btn,safe)+'</div>';
    }
    html+=
    inApp()?'<details class="bench-guide"><summary>How to connect iPads</summary><p>Use the same CoachSense build on every iPad. Turn on Wi-Fi and Bluetooth. Allow Local Network access.</p><ol><li>Program owner · Open an unused scheduled game while online. Tap Start game · 2–8 iPads, assign stats and tap Show join code.</li><li>Manager · Stay signed out. Open Basketball → Join game. Enter the code for your iPad number.</li><li>Lead coach · Compare both screens. Tap Numbers match only if the numbers agree. Wait for Synced.</li></ol></details>':
    '<details class="bench-guide"><summary>How to connect another device</summary><ol><li><b>Lead coach</b> · Open Assign stats. Add a manager, choose duties and publish setup.</li><li><b>Game manager</b> · Stay signed out. Tap Pair iPad and show the code to the lead coach.</li><li><b>Lead coach</b> · Enter that code under the manager and tap Pair iPad. Check Synced on both screens.</li></ol><p>Already on staff? Sign in and tap Find game or tool. Your coach can also send you a game link from More. You still need staff access.</p><a href="/ipad-check.html" target="_blank" rel="noopener">Open gym rehearsal ↗</a></details>';
   }
   if(page==='History'||page==='Game Day')html+=shortcuts;
   if(page==='History'){
    html+='<h2>Game history</h2><div class="bar"><select id="filter" aria-label="Filter teams"><option value="">All teams</option>'+
     teams.map(t=>`<option ${t===filter?'selected':''}>${safe(t)}</option>`).join('')+
     `</select><input type="search" id="search" aria-label="Opponent or date" placeholder="Opponent or date, like 3/14" value="${safe(search)}"><button id="resetHistory">Clear filters</button></div><div id="historyRows"></div>`;
    bindHistory=()=>{
     el('resetHistory').onclick=()=>{search=filter=highlight='';sizes.history=16;draw();el('search').focus();};
     function update(){
      el('resetHistory').hidden=!filter&&!search;
      const rows=finals.filter(gameFilter(search,date));
      const avg=key=>(rows.reduce((sum,g)=>sum+g[key],0)/rows.length).toFixed(1);
      el('historyRows').innerHTML=rows.length?
       `<div class="counts"><div>Games<b>${rows.length}</b></div><div>Avg scored<b>${avg('us')}</b></div><div>Avg allowed<b>${avg('them')}</b></div></div>`+batch(rows,'history'):
       '<p>No results found. History only shows final scores. Open Game Day for games still in progress.</p>';
     }
     el('search').oninput=e=>{search=e.target.value;sizes.history=16;update();};
     update();
    };
    if(can('results')&&options.basketball)html+='<details class="bench-guide"><summary>How do I review a game or match film?</summary><p>Shared iPads · Open Box score for the report and play log. Single tracker · Game report needs a final cloud backup. Score-only games have no play times.</p><p>Film Room · Choose your local recording. Pause at the selected basket and tap Sync here. Check each period after a camera break. The clock is optional.</p></details>';
   }
   if(page==='Home'||page==='Game Day'){
    if(!teams.length&&!(page==='Home'&&head&&options.basketball))html+=head?btn('Add your first team','team','','primary'):'<p>Waiting for the head coach to add teams.</p>';
    const home=page==='Home';
    if(home)html+=headquarters({info:club,teams,finals,plans:plans.filter(d=>d.season===(p.season||'')),today:date,filter,prefs,safe});
    if(home&&future.length)html+=nextGame(future[0],finals,options)+(options.basketball?pregame(p,future[0],uid,btn,safe):'');
    if(home){
     const custom=prefs.pins.filter(k=>choices(can,head).includes(k)).map(k=>btn(quickLinks[k][0],'pin',k)).join('');
     html+='<div class="home-tools">'+(custom||shortcuts+walkthroughLink)+'</div>';
     if(!firstSeason&&!prefs.hidden.includes('overview'))html+=coachHome(finals,formWindow,safe);
    }
    if(home&&future.length){
     if(future.length>1)html+='<h2>On deck</h2>'+cards(future.slice(1,3));
    }else if(teams.length&&(future.length||(!past.length&&!home&&!featured)))html+='<h2>'+(home?'Up next':'Scheduled games')+'</h2>'+batch(future,'future');
    if(home&&teams.length&&!future.length&&!past.length&&(!head||games.length))html+='<p class="empty-match">'+(can('schedule')?'Use + Game to schedule your next matchup.':'No upcoming games scheduled.')+'</p>';
    if(past.length)html+=`<h2>Awaiting a final · ${past.length}</h2>${(home?cards(past.slice(0,2)):batch(past,'past'))}`;
    if(home&&(future.length>3||past.length>2))html+=btn('View full schedule','schedule-list');
    if(finals.length||!home)html+=`<h2>Results</h2>${(home?cards(finals.slice(0,3)):batch(finals,'finals'))}`;
    if(home&&finals.length>3)html+=btn('All results','all-finals');
    if(!nativeScoring()||!head)html+=`<p class="fallback">Use Start / resume for scheduled games. The <a href="https://coachcdubb.github.io/CoachIQIQ/" target="_blank" rel="noopener">standalone tracker ↗</a> saves separately.</p>`;
    if(page==='Home'){
     const recent=[...shown].sort((a,b)=>(b.at?.seconds||0)-(a.at?.seconds||0))[0];
     if(recent&&!prefs.hidden.includes('activity'))html+=`<h2>Latest activity</h2><p>${safe(person(recent.by))} updated ${safe(recent.team)} vs ${safe(recent.opponent)} · ${safe(recent.at?.toDate().toLocaleString()||'Saving')}</p>`;
    }
   }
   if(page==='Teams'){
    html+='<div class="bar"><h2>Teams</h2>'+(head?btn('+ Add team','team','','primary'):'')+'</div>';
    html+='<div class="settings-grid">'+teams.map(t=>{
     const rows=games.filter(g=>g.team===t).sort(byTip);
     const {future,finals,past}=gameGroups(rows,date);
     const next=future[0];
     const mark=asset(media,'logo',t)||identity.logo;
     return `<article><h3>${mark?'<img alt="" class="level-mark" src="'+mark+'">':icon('Teams')}${safe(t)}</h3>
      <p>${finals.length?'All seasons · '+formStrip(finals).record:'No finals yet'}${past.length?' · '+past.length+' awaiting a final':''}</p>
      <p>${next?'Next · '+safe(next.day)+' vs '+safe(next.opponent):'No upcoming games'}</p>
      ${btn('Open schedule','open',t)}</article>`;
    }).join('')+'</div>';
   }
   if(page==='Settings'){
    const available=options.basketball?gameGroups([...games].sort(byTip),date):null;
    const pending=available?[...available.future,...available.past]:[];
    const preferred=pending.find(g=>g.id===highlight)||pending.find(g=>g.team===filter);
    html+='<div class="settings-title"><h2>Settings</h2><input id="settings-filter" type="search" aria-label="Search settings" placeholder="Try iPad, roster or larger buttons"><button id="resetSettings">Clear search</button></div><div id="settings-hint" role="status"></div><div class="settings-grid">';
    html+='<article><h3>'+icon('Teams')+'Program identity</h3><p>'+(head?'Team motto, season dates and branding. ':'')+'Choose your Home layout and shortcuts.</p>'+btn('Customize Home','identity')+(head?btn('Photos & logos','media')+btn('School branding','settings'):'')+'</article>';
    const setting=(name,title,body,controls)=>'<article><h3>'+icon(name)+title+'</h3><p>'+body+'</p>'+controls+'</article>';
    if(head&&options.basketball)html+=setting('Teams','Coach Board','Pick what your coaches see during play, at timeouts and at halftime. Set when alerts appear.',btn('Customize Coach Board','coach-board'));
    if(head&&options.basketball)html+=setting('Teams','Competition setup','Check rosters and prepare iPads. Use Season setup to import roster and schedule documents.',btn('Competition setup','launch','','primary')+(teams.length?btn('Season setup','onboard'):''));
    if(head)html+=setting('Teams','Public team update','Anyone with this link can read the update. Use PlayerIQ for private information.',btn('Athlete page','athletes'));
    html+=setting('Game Day','Game & iPads','Choose a game to pair iPads, assign stats and set the optional shot clock. Game managers start signed out and tap Pair iPad.',
     pending.length?'<select id="setup-game" aria-label="Game for iPad settings">'+pending.map(g=>'<option '+(g===preferred?'selected ':'')+'value="'+safe(g.id)+'">'+safe(matchupTime(g)+' · '+g.team+' vs '+g.opponent)+'</option>').join('')+'</select>'+btn(head?'Assign stats':'My iPad','setup-game','','primary'):btn('Open Game Day','schedule-list'));
    html+=setting('Settings','This device','Change screen colors or check whether this iPad can save games without Wi-Fi.',btn(el('theme').textContent,'display-mode')+btn('Larger controls · '+(document.body.classList.contains('coach-large')?'On':'Off'),'larger')+btn('Device checks','pilot')+(options.basketball?btn('Two-iPad gym check ↗','gym'):''));
    if(options.basketball)html+=setting('Game Day','Coach help','Learn a task or rehearse without changing a score. Use the walkthrough to check your own program.',btn('Video lessons','lessons')+btn('Try a practice game','rehearse')+btn('Program walkthrough','walkthrough'));
    html+=setting('Settings','Account & privacy','Review permissions, email, password and sign-in. Protect records on shared devices.',btn('Account & privacy','privacy'));
    if(options.basketball&&can('results'))html+=setting('Game Day','Backup & recovery','Review cloud saves, check a downloaded game or reopen a shared board.',btn('Backup & recovery','backups'));
    html+=setting('Teams','Program','Use the menu above your school banner to switch programs. A new season starts with Season rollover in Players.',btn('My program','homebase','','primary'));
    html+=setting('Settings','Development Hub','Private sport rooms for product partners. Keep school information out.',btn('Development Hub','hub'));
    html+=setting('Staff','People & access','Manage your team directory and review staff access.',btn('Staff','nav','Staff')+btn('Teams','nav','Teams')+(can('results')?btn('Players','nav','Players'):'')+(head&&teams.length?btn('Import roster','upload'):''));
    html+='</div>';
   }
   }
   if(page==='Staff'){
    if(head)html+=`<h2>Invite staff</h2><p>Send the invitation privately to each staff member. Approve only verified email addresses you recognize.</p>${btn('Copy invitation link','invite','','primary')}
    ${requests.map(r=>`<div class="row">${safe(r.email)}${btn('Review','review',r.id)}${btn('Decline','decline',r.id)}</div>`).join('')}`;
    html+=`<h2>Staff · ${p.members.length}/25</h2>${p.members.map(id=>`<div class="row"><div>${safe(person(id))}<br><small>${id===p.owner?'Program owner':safe((p.staff?.[id]?.role||'Assistant coach')+' · '+(options.basketball?accessLine(p,id):[['schedule','Schedule'],['results','Scores'],['editRoster','Edit roster'],['editDepth','Edit charts'],['viewPlan','View plans'],['editPlan','Edit plans'],['viewRoster','View roster']].filter(([key])=>allowed(p,id,key)).map(([,name])=>name).join(', ')||'Schedule view only'))}</small></div>${head&&id!==uid?btn('Permissions','review',id)+btn('Remove','remove',id):''}</div>`).join('')}`;
   }
  }
  if(p)html+='</div></div>';
  // A live schedule or media snapshot should not silently change the coach's target.
  const oldSettings=el('settings-filter')?.value||'';
  const previousFocus=['settings-filter','search'].includes(document.activeElement?.id)?document.activeElement.id:'';
  const cursor=previousFocus?document.activeElement.selectionStart:null;
  const chosenGame=el('setup-game')?.value;
  const chosenScore=el('scorePick')?.value;
  const openMatch=view.querySelector('[data-match-id]:has(.match-more[open])')?.dataset.matchId;
  const navLeft=view.querySelector('nav')?.scrollLeft||0;
  const expanded=view.querySelector('nav')?.classList.contains('expanded');
  view.innerHTML=html+`<div class="bar account">${safe(user.email)}${page==='Settings'&&p?'':btn('Development Hub','hub')}${btn('Sign out','out')}</div>`;
  view.querySelector('.fb-tabs .primary')?.setAttribute('aria-current','page');
  if(p?.sport==='football')football.show(active.ref,filter||teams[0],can('editRoster'),can('editDepth'),p.name,head,games,can('editPlan'),can('viewPlan')&&can('viewRoster'),can('viewRoster'));
  const setupGame=el('setup-game');
  const wrongTeam=setupGame&&filter&&!games.some(g=>g.id===setupGame.value&&g.team===filter);
  if(setupGame&&(chosenGame!=null||wrongTeam)){
   if(chosenGame&&[...setupGame.options].some(o=>o.value===chosenGame))setupGame.value=chosenGame;
   else{
    setupGame.add(new Option(!chosenGame&&filter?'No open games for '+filter+' · Choose another team’s game':'Game changed · select another matchup','',true,true),0);
    setupGame.firstElementChild.disabled=true;
    const button=view.querySelector('[data-act=setup-game]');
    button.disabled=true;setupGame.onchange=()=>button.disabled=false;
   }
  }
  if(openMatch)for(const card of view.querySelectorAll('[data-match-id]')){
   if(card.dataset.matchId===openMatch&&card.querySelector('.match-more'))card.querySelector('.match-more').open=true;
  }
  refreshConnection();refreshPending();
  if(highlight)for(const card of view.querySelectorAll('[data-match-id]'))card.classList.toggle('found-game',card.dataset.matchId===highlight);
  if(el('program'))el('program').onchange=e=>{if(link)dismissLink();choose(all.find(d=>d.id===e.target.value));};
  view.querySelector('nav button.primary')?.setAttribute('aria-current','page');
  const nav=view.querySelector('nav');
  if(nav){
   nav.scrollLeft=navLeft;
   const toggle=nav.querySelector('.nav-toggle');
   function expand(value){
    nav.classList.toggle('expanded',value);
    toggle.setAttribute('aria-expanded',String(value));
    toggle.textContent=value?'Close':'More';
    const selected=nav.querySelector('[data-act=nav].primary');
    if(selected)selected.setAttribute('aria-current','page');
    toggle.classList.toggle('active-section',!!selected&&[...nav.querySelectorAll('[data-act=nav]')].indexOf(selected)>=3);
   }
   expand(!!expanded);
   toggle.onclick=()=>expand(!nav.classList.contains('expanded'));
  }
  bindHistory?.();
  const settingsFilter=el('settings-filter');
  if(settingsFilter){
   settingsFilter.value=oldSettings;
   el('resetSettings').onclick=()=>{settingsFilter.value='';settingsFilter.oninput();settingsFilter.focus();};
   settingsFilter.oninput=()=>{
    el('resetSettings').hidden=!settingsFilter.value;
    const words=toolWords(settingsFilter.value);
    let count=0;
    for(const item of view.querySelectorAll('.settings-grid article')){
     const hints=item.querySelector('[data-act=larger]')?' size text font buttons easier read make display big':
      item.querySelector('[data-act=onboard]')?' upload excel pdf sheets add player':
      item.querySelector('[data-act=setup-game], [data-act=schedule-list]')?' second device connect sync':'';
     const terms=hints+' '+[...item.querySelectorAll('h3,p,button')].map(n=>n.textContent).join(' ').toLowerCase();
     item.hidden=!words.every(word=>terms.includes(word));
     if(!item.hidden)count++;
    }
    el('settings-hint').textContent=count?'':'No matching settings. Try “roster”, “branding” or “iPad”.';
   };
   settingsFilter.oninput();
  }
  if(previousFocus&&el(previousFocus)){
   const target=el(previousFocus);
   target.focus({preventScroll:true});
   if(cursor!=null)target.setSelectionRange(cursor,cursor);
  }

  for(const el of view.querySelectorAll('.match-more'))el.ontoggle=()=>{
   if(el.open)for(const other of view.querySelectorAll('.match-more[open]'))if(other!==el)other.open=false;
  };
  const expandPhoto=view.querySelector('.show-photo');
  if(expandPhoto)expandPhoto.onclick=()=>showPhoto(asset(media,'photo',filter),p.name);
  const picker=el('scorePick');
  if(picker){
   const plot=el('trendPlot');
   function highlight(){
    const index=picker.selectedIndex;
    plot.querySelectorAll('[data-point]').forEach(point=>point.classList.toggle('picked',Number(point.dataset.point)===index));
   }
   plot.onclick=e=>{
    const rect=plot.getBoundingClientRect();
    const fraction=Math.min(1,Math.max(0,((e.clientX-rect.left)*540/rect.width-12)/516));
    picker.selectedIndex=Math.round(fraction*(picker.options.length-1));
    picker.dispatchEvent(new Event('change'));
   };
   highlight();
   picker.onchange=e=>{
   highlight();
   const sample=games.find(g=>g.id===e.target.value);
   if(sample)el('scoreRead').textContent=sample.team+' '+sample.us+' – '+sample.them+' '+sample.opponent;
  };
   if(chosenScore&&[...picker.options].some(o=>o.value===chosenScore)){
    picker.value=chosenScore;picker.dispatchEvent(new Event('change'));
   }
  }
  if(el('formWindow'))el('formWindow').onchange=e=>{formWindow=e.target.value;draw();el('formWindow')?.focus({preventScroll:true});};
  view.querySelector('[data-act=larger]')?.setAttribute('aria-pressed',String(document.body.classList.contains('coach-large')));
  if(el('filter'))el('filter').onchange=e=>{filter=e.target.value;highlight='';draw();};
 }

 view.onclick=async e=>{
  const button=e.target.closest('[data-act]');
  if(!button)return;
  const menu=button.closest('.match-more');
  if(menu)menu.open=false;
  return perform(button.dataset);
 };
 async function perform({act,id,live=false,rosterFailed=false}){
  const ref=active?.ref,p=active?.data();
  const invite=location.origin+location.pathname+'#join='+active?.id;
  try{
   if(act==='hub')return launchHub();
   const isFootball=p?.sport==='football';
   if(act==='find')return find();
   if(isFootball){
    if(act==='fb-resume'&&fieldApp&&currentField()&&fieldFixture===id){
     await nativeProgram('fieldResume');return;
    }
    if(act==='fb-field'&&fieldApp&&currentField()){
     const game=games.find(g=>g.id===id&&g.us==null);
     if(!game)return;
     edit('Start on this iPad', '<h3>'+safe(game.team)+' vs '+safe(game.opponent)+'</h3><p>'+safe(game.day)+' · '+safe(game.site)+'</p><p>Download your roster and playbook. Approved headshots appear on the lead for this session only. Tap Add iPads to pair helpers before kickoff. Only score in Football for this game.</p><p>Lock the final to send the score, plays, player credits, calls and notes to this program when online. Only use a school-approved iPad.</p>',async()=>{
      const packet=await prepareField(ref,uid,game);
      packet.photos=await fieldPhotos(ref,packet);
      if(!dialog.open||currentField()?.id!==ref.id)throw Error('Reopen the football program.');
      await nativeProgram('fieldStart',{value:JSON.stringify(packet)});
     },'Download and open Football');
     return;
    }
    if(act==='fb-live'){
     const game=games.find(g=>g.id===id);
     if(game){closeGrid?.();closeGrid=openFootball({db,uid,ref,game,p,onHome:()=>perform({act:'fb-tab',id:'Home'})});}
     return;
    }
    if(act==='fb-default'){
     if(preferred()===active.id)localStorage.removeItem(prefKey);else localStorage.setItem(prefKey,active.id);
     draw();return;
    }
    if(act==='fb-tab'&&footballTabs.includes(id)){highlight='';page=id;draw();view.querySelector('.fb-tabs .primary')?.focus({preventScroll:true});window.scrollTo(0,0);return;}
    if(act.startsWith('fb-'))return await football.action({act,id,p,ref,team:filter||p.teams[0],games,can:key=>allowed(p,uid,key)});
    if(!['team','new','settings','media','review','invite','remove','decline','out','privacy','join','dismiss','retry-list','coach-help','larger'].includes(act))return;
   }
   if(act==='coach-help')return openHelp(0);
   if(act==='lessons')return openHelp(1);
   if(act==='rehearse')return openHelp(2);
   if(act==='larger'){
    largeControls(!document.body.classList.contains('coach-large'));
    return;
   }
   if(act==='graphic'&&allowed(p,uid,'results')){
    const game=games.find(g=>g.id===id&&g.us!=null);
    if(game)return await finalArt(game,p);
    return;
   }
   if(act==='pin'&&choices(k=>allowed(p,uid,k),p?.owner===uid).includes(id)){
    const [,action,target]=quickLinks[id];
    return perform({act:action,id:target});
   }
   if(act==='nav'&&id==='PlayerIQ'&&p?.owner===uid){
    return coachIQ({p,motto:club.motto||'',logo:asset(media,'logo',''),store:iqStore({db,ref,p,games,club})});
   }
   if(act==='athletes'&&p?.owner===uid){
    const pages=collection(ref,'athletePages');
    return athleteEditor({teams:p.teams||[],p,motto:club.motto||'',games,today:today(),store:{
     list:async()=>(await getDocsFromServer(pages)).docs.map(d=>({...d.data(),id:d.id})),
     link:id=>location.origin+location.pathname+'#athletes='+ref.id+'.'+id,
     remove:r=>deleteDoc(doc(pages,r.id)),
     publish:(draft,prior)=>runTransaction(db,async tx=>{
      const path=doc(pages,prior?.id||crypto.randomUUID());
      if(prior){
       const saved=(await tx.get(path)).data();
       if(!saved?.at.isEqual(prior.at))throw Error('Link changed');
      }
      if(active?.id!==ref.id||closed)throw Error('Program changed');
      tx.set(path,{...draft,at:serverTimestamp()});
     })
    }});
   }
   if(act==='coach-board'&&p?.owner===uid)return programBoard(db,uid,ref.id,()=>draw());
   if(act==='identity'&&p){
    const owner=p.owner===uid,key=homeKey(),original=club;
    return editIdentity({info:club,owner,prefs:preferences(key),links:choices(k=>allowed(p,uid,k),owner),
     save:async(values,prefs)=>{
      if(owner&&Object.entries(values).some(([k,v])=>v!==(original[k]??(typeof v==='boolean'?false:'')))){
       const path=doc(ref,'identity','current');
       try{
        await runTransaction(db,async tx=>{
         const prior=(await tx.get(path)).data();
         if(active?.id!==ref.id||closed||prior?.version!==original.version)throw Error();
         tx.set(path,{...values,version:(original.version||0)+1});
        });
       }catch{throw Error('Could not save. Reconnect and reopen to check for changes.');}
      }
      try{localStorage.setItem(key,JSON.stringify(prefs));}catch{throw Error('Couldn’t save this setting. Check the space available on this device.');}
      if(!closed&&active?.id===ref.id)draw();
     }});
   }
   if(act==='media'&&p?.owner===uid){
    const target=k=>doc(ref,'teamMedia',k);
    return mediaEditor({school:p.name,teams:p.teams||[],games,initial:filter,media,
     load:async k=>(await getDoc(target(k))).data(),
     save:(k,item,expected)=>runTransaction(db,async tx=>{
      const prior=await tx.get(target(k));
      if(mediaUrl(prior.data())!==expected)throw Error('Image changed');
      if(closed||active?.id!==ref.id)throw Error('Program changed');
      if(item)tx.set(target(k),item);else tx.delete(target(k));
     })});
   }
   if(act==='more-games'&&['future','past','finals','history'].includes(id)){
    const seen=new Set([...view.querySelectorAll('[data-match-id]')].map(el=>el.dataset.matchId));
    sizes[id]=(sizes[id]||16)+16;draw();
    const target=[...view.querySelectorAll('[data-match-id]')].find(el=>!seen.has(el.dataset.matchId));
    if(target){target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView({block:'start'});}
    return;
   }
   if(act==='tour-game'&&p)return showGame(id);
   if(['walkthrough','pregame'].includes(act)&&p&&sportOf(p)==='basketball'){
    if(act==='pregame'&&!games.some(g=>g.id===id&&g.us==null))return showGame(id);
    tourPanel=walkthrough({program:active.id,p,games,uid,today:today(),filter,perform,waiting,selected:act==='pregame'?id:undefined,
     connected:()=>navigator.onLine&&status.programs===''&&status.games===''});
    return;
   }
   if(p?.owner===uid&&((act==='launch'&&sportOf(p)==='basketball')||(act==='onboard'&&p.teams?.length))){
    const store=setupStore(db,active.id,uid,p);
    setupPanel=act==='launch'?programLaunch(p,store,perform,today,waiting):
     seasonSetup(p,p.teams.includes(id)?id:filter,store,perform,IS_PRODUCTION);
    setupPanel.context=JSON.stringify([p.teams,p.season,p.name]);
    return;
   }
   if(act==='dismiss'){notice='';draw();return;}
   if(act==='retry-list'){
    if(!active)return;
    football.reset();subs.forEach(stop=>stop());subs=[];
    choose(active);return;
   }
   if(act==='staff-game'){
    const url=location.origin+location.pathname+'#game='+active.id+'/'+id;
    const parent=active.id;
    try{
     await navigator.clipboard.writeText(url);
     if(closed||active?.id!==parent)return;
     const b=[...view.querySelectorAll('[data-act=staff-game]')].find(x=>x.dataset.id===id);
     if(b){b.textContent='Copied · Staff only';setTimeout(()=>b.textContent='Copy staff game link',3000);}
    }catch{if(!closed&&active?.id===parent)prompt('Copy for existing staff only. This link does not grant access.',url);}
    return;
   }
   if(p&&(['privacy','homebase'].includes(act)||(act==='backups'&&allowed(p,uid,'results')&&sportOf(p)==='basketball'))){
    const counts=waiting();
    settingsPanel=center({available,connectAccount,mode:act,user,p,id:active.id,games,go:perform,preferred:preferred(),
     project:app.options.projectId,production:IS_PRODUCTION,
     pending:!counts?'Can’t check for unsent plays. Keep this browser open.':counts.size?counts.size+(counts.size===1?' game has':' games have')+' changes to check on this device.':'There are no shared plays waiting to send from this account and program on this device.',
     setDefault:value=>value?localStorage.setItem(prefKey,value):localStorage.removeItem(prefKey),
     reset:()=>sendPasswordResetEmail(auth,user.email),
     tabOnly:async()=>{
      await setPersistence(auth,browserSessionPersistence);
      if(auth.currentUser?.uid===uid){forgetCourt(uid);draw();}
     }});
    return;
   }
   if(act==='out'){
    let outstanding=true;
    try{outstanding=pendingCounts(localStorage,null,uid).size>0;}catch{}
    if(outstanding&&!confirm('Some plays may still be on this device. Stay signed in and check Shared stats for each program first. If you sign out, you’ll need this browser and account to recover them. Sign out anyway?'))return;
    await setPersistence(auth,browserSessionPersistence);
    return await signOut(auth);
   }
   if(act==='setup-game')return perform({act:'devices',id:el('setup-game').value});
   if(act==='gym')return window.open('/ipad-check.html','_blank','noopener,noreferrer');
   if(act==='pilot'){
    pilotPanel=openPilot(auth,db,active.id,p,games,draw);
    return;
   }
   if(act==='resume'){
    const saved=savedCourt(uid);
    if(canResume(saved))openCourt(auth,db,saved,[],all.find(d=>d.id===saved.program)?.data());
    return;
   }
   if((act==='season'||act==='rematch')&&allowed(p,uid,'results')&&sportOf(p)==='basketball'){
    const next=act==='rematch'?games.find(g=>g.id===id):null;
    seasonPanel=openSeason(db,active.id,games,next?.team||filter,p.season,next);
    seasonPanel.addEventListener('close',e=>{if(seasonPanel===e.target)seasonPanel=null;},{once:true});
   }
   if(act==='film'&&allowed(p,uid,'results')&&sportOf(p)==='basketball'){
    const g=games.find(x=>x.id===id&&x.us!=null);
    if(g){
     filmPanel=openFilm(db,active.id,g,uid);
     Object.assign(filmPanel,{revision:g.revision,us:g.us,them:g.them});
     filmPanel.addEventListener('close',e=>{if(filmPanel===e.target)filmPanel=null;},{once:true});
    }
    return;
   }
   if(act==='report'){
    const g=games.find(x=>x.id===id);
    if(g?.us!=null&&sportOf(p)==='basketball'){
     report=openReport(db,{...g,program:active.id,branding:brand(p)});
     report.addEventListener('close',e=>{if(report===e.target)report=null;},{once:true});
    }
   }
   if(act==='trends'&&allowed(p,uid,'results'))return trends(games,p,filter);
   if((act==='ipad-game'||act==='ipad-solo')&&inApp()&&p.owner===uid&&sportOf(p)==='basketball'){
    const g=games.find(x=>x.id===id&&x.us==null);
    if(!g)return;
    if(g.crew?.ipad){
     if(!autoCourt)return nativeProgram('court');
     const resume={uid,program:ref.id,fixture:id,game:g.crew.ipad};
     await nativeProgram('start',{value:JSON.stringify({resume})});
     if(resume.game===photoCheck)void refreshCourt(true);
     return;
    }
    if(g.crew)return;
    const modern=navigator.userAgent.includes('CoachSenseGameDay/35'),one=modern&&act==='ipad-solo';
    edit((one?launchLabels.solo:modern?launchLabels.crew:'Two iPads')+' · '+g.team+' vs '+g.opponent,
     (one?'<p>Score on this iPad. You can add helpers later in Game options.</p>':
     '<p>This is the lead iPad. Choose each helper’s stats next. On the other iPads, open Basketball and tap Join game.</p><p>Keep Wi-Fi and Bluetooth on. No internet is needed during play.</p>')+
     (modern?'<p>Your roster and available photos load automatically.</p>':'')+
     '<p>Start while online. Plays save to this school game when connected.</p>',async values=>{
      const directory=await readDirectory(db,ref.id,p.teams);
      if(closed||active?.id!==ref.id||!dialog.open||!games.some(x=>x.id===id&&!x.crew&&x.us==null))throw Error('Open the scheduled game again.');
      const records=await Promise.all(['live','recovery','devicePlans','statBoards'].map(key=>getDocFromServer(doc(ref,key,id))));
      if(records.some(s=>s.exists()))throw Error('A tracker or device plan already exists. Continue with the original setup.');
      if(closed||active?.id!==ref.id||!dialog.open||auth.currentUser?.uid!==uid)throw Error('Reopen this game.');
      const players=lineup(directory.players,g.team);
      const roster=gameRoster(players);
      const data=matchup({format:'CoachIQ matchup 1',team:g.team,opponent:g.opponent,day:g.day,time:g.time,roster:roster.map(r=>r.jersey)});
      const binding={program:ref.id,uid,fixture:id,site:g.site,roster};
      if(modern){
       binding.maps=true;binding.ids=players.map(x=>x.playerId);
       binding.logos=[asset(media,'logo',g.team)||brand(p).logo,asset(media,'opponent',g.team,g.opponent)];
       binding.faces=await courtPhotos(ref,players);
       if(navigator.userAgent.includes('CoachSenseCourt/36F')){
        binding.effort=true;
        if(navigator.userAgent.includes('CoachSenseBoard/37')){
         binding.coaching=true;
         binding.layout=boardDefaults(db,uid,ref.id,true).read()||null;
         binding.finals=games.filter(x=>x.team===g.team&&Number.isInteger(x.us)&&Number.isInteger(x.them)&&x.id!==id&&
          (x.season||'')===(g.season||'')).sort((a,b)=>b.day.localeCompare(a.day)).slice(0,100)
          .map(({day,opponent,us,them})=>({day,opponent,us,them}));
        }
        const scout=(await getDocFromServer(doc(ref,'scouts',id))).data()?.data;
        if(scout){
         const {focus,offense,defense,transition,special}=scout;
         binding.brief={focus,offense,defense,transition,special,goals:publicGoals(scout.goals)};
        }
       }
      }
      if(closed||active?.id!==ref.id||!dialog.open||auth.currentUser?.uid!==uid)throw Error('Reopen this game.');
      await nativeProgram('start',{value:JSON.stringify({data,binding,one,color:brand(p).primary})});
     },one?'Start game':modern?'Choose iPads':'Set up two iPads');
    return;
   }
   if(act==='shared'){
    const game=games.find(g=>g.id===id);
    if(game?.crew)openShared(db,active.id,game,p,uid,()=>perform({act:'assign',id,live:true}));
    return;
   }
   if(act==='devices'||act==='assign'&&p.owner===uid){
    const game=games.find(g=>g.id===id);
    if(!game||game.crew?.ipad||game.us!=null||sportOf(p)!=='basketball')return;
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
   if(act==='nearby-file'&&allowed(p,uid,'results')&&sportOf(p)==='basketball'){
    const g=games.find(x=>x.id===id&&!x.crew&&x.us==null);
    if(!g)return;
    const filename='CoachSense-'+g.day+'-'+(g.time||'game').replace(':','')+'.json';
    edit('Save for nearby iPads','<p>'+safe(g.team+' vs '+g.opponent+' · '+matchupTime(g))+'</p>'+
     '<p>Requires the installed CoachSense iPad app. Save this file to Files and open it on the lead iPad. It contains team names, date, tip time and jersey numbers only.</p>'+
     '<p>Use one tracking method. Nearby games stay separate from the school record. Enter the final manually after the game.</p>',async()=>{
      const directory=await readDirectory(db,ref.id,p.teams);
      if(closed||active?.id!==ref.id||!dialog.open||!games.some(x=>x.id===id&&!x.crew&&x.us==null))throw Error('Reopen the scheduled game and try again.');
      const data=matchup({format:'CoachIQ matchup 1',team:g.team,opponent:g.opponent,day:g.day,time:g.time,roster:lineup(directory.players,g.team).map(r=>r.jersey)});
      const a=document.createElement('a');
      a.download=filename;
      const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
      a.href=url;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
     },'Save matchup');
    return;
   }
   if(act==='track'||act==='tracker-options'||act==='recover'){
    if(sportOf(p)!=='basketball')throw Error('Unsupported sport');
    const g=games.find(x=>x.id===id);
    if(!g||g.crew||!allowed(p,uid,'results')||document.querySelector('dialog.court[open]'))return;
    const match={program:active.id,id,team:g.team,opponent:g.opponent,day:g.day,season:p.season||''};
    if(act==='recover')return await recover(db,{...match,us:g.us,them:g.them},uid,()=>{
     if(!closed&&auth.currentUser?.uid===uid&&canResume(match))openCourt(auth,db,match,[],p);
    });
    const valid=()=>!closed&&auth.currentUser?.uid===uid&&active?.id===match.program&&canResume(match)&&
     games.some(x=>x.id===id&&!x.crew&&x.us===g.us&&x.team===match.team&&x.opponent===match.opponent&&x.day===match.day);
    if(act==='track'&&g.us==null&&valid()){
     // Open the local save first. A roster request must never delay a resume.
     return openCourt(auth,db,match,[],p,{loadRoster:async panel=>{
      try{
       const data=await readDirectory(db,match.program,p.teams);
       if(valid())return lineup(data.players,g.team);
       panel.close();
      }catch{
       if(!panel.open)return;
       panel.close();
       if(valid())await perform({act:'tracker-options',id,rosterFailed:true});
      }
     }});
    }
    const enabled=deviceFor(uid,match);
    edit(g.team+' vs '+g.opponent,
     (g.us!=null?'<p>Final already posted. Use Game report for a backed-up final or reopen on the original device. Do not start another game.</p>':'')+
     (rosterFailed?'<p><strong>Roster unavailable.</strong> Reconnect and try again, or choose manual entry below.</p>':'')+
     '<p><strong>Tracker options</strong> · Choose what to save and how to load the roster.</p>'+
     (g.us!=null?'':enabled?'<p>Automatic cloud backup enabled for this game.</p>':'<label><input type="checkbox" name="cloud"> Automatically back up this game</label><p>Includes player names, game details and notes. Only enable with school approval. Staff with results access can recover the game.</p>')+
     (g.us!=null?'':'<p>Your roster loads automatically. Check names and numbers. Edited players won’t link to season stats.</p><label><input type="checkbox" name="manual"> Enter players myself or start without a roster</label>')+
     '<label><input type="checkbox" name="trusted"> Keep me signed in to reopen offline</label>'+
     '<p>Personal device only. This replaces your offline shortcut. Leave unchecked on a shared iPad.</p>',
     async({trusted,cloud,manual})=>{
      let players=[];
      if(!manual&&g.us==null){
       try{
        const data=await readDirectory(db,match.program,p.teams);
        players=lineup(data.players,g.team);
       }catch{
        throw Error('Could not load your roster. Reconnect and try again or check “Enter players myself or start without a roster”.');
       }
      }
      if(!valid()||!dialog.open)return;
      if(trusted)await remember(auth,match);
      if(!valid()||!dialog.open)return;
      if(cloud)enable(uid,match);
      openCourt(auth,db,match,players,p,{direct:g.us==null});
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
   if(act==='nav'&&id==='Practice'&&allowed(p,uid,'practice')){
    startPractice(filter);
    return;
   }
   if(act==='schedule-list'||act==='all-finals'){
    if(act==='all-finals'&&id==='film'){filter='';highlight='';}
    page=act==='schedule-list'?'Game Day':'History';search='';draw();window.scrollTo(0,0);return;
   }
   if(act==='tour-roster'&&allowed(p,uid,'results')){
    const game=games.find(g=>g.id===id);
    if(!game)return;
    playersPanel=openPlayers(db,active.id,p,p.owner===uid,games,false,game.team);
    return;
   }
   if((act==='nav'&&id==='Players'&&allowed(p,uid,'results'))||(act==='upload'&&p.owner===uid)){
    playersPanel=openPlayers(db,active.id,p,p.owner===uid,games,act==='upload',filter);
    playersPanel.addEventListener('close',e=>{if(playersPanel===e.target)playersPanel=null;},{once:true});
    return;
   }
   if(act==='display-mode'){el('theme').click();draw();return;}
   if(act==='nav'&&id==='Settings'&&highlight)filter=games.find(g=>g.id===highlight)?.team||filter;
   if(act==='nav'&&['Home','Game Day','History','Teams','Staff','Settings'].includes(id)){if(id!=='Settings')highlight='';page=id;view.querySelector('nav')?.classList.remove('expanded');draw();view.querySelector('nav button.primary')?.focus({preventScroll:true});window.scrollTo(0,0);}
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
   if(act==='new'||act==='settings'){
    if(act==='settings'&&p.owner!==uid)return;
    edit(act==='new'?'Create program':'School branding',
    (act==='new'?'<p class="create-intro">One program per sport. Add team levels like Varsity and JV inside it. Joining a staff? Use your invitation link instead.</p><div class="program-fields">':'')+
    (act==='new'?'<label>Sport<select name="sport"><option value="basketball">Basketball</option><option value="football">Football</option></select></label><small>Sport cannot be changed after creation. Each program has separate teams and staff.</small>':'')+
    (act==='new'||isFootball?select('Football rules','ruleset',Object.keys(rulesets),act==='new'?'High school':p.ruleset):'')+
    field('Program name','name',act==='new'?'':p.name)+
    (act==='new'?'<label>Team level (optional)<input name="firstTeam" maxlength="50" placeholder="Varsity"></label>':'')+
    field('Season','season',act==='new'?'':p.season,30)+
    (act==='new'?'</div><details class="optional-brand"><summary>School colors and logo · Optional</summary><p>You can change these later in Settings.</p>':'')+
    '<div class="brand-edit"></div>'+
    '<label>School logo (optional)<input type="file" name="file" accept="image/png,image/jpeg,image/webp"></label>'+
    (act==='settings'?'<label><input type="checkbox" name="remove"> Remove logo</label>':'</details>'),
    async({file,name,color,secondary,accent,monogram,season,remove,firstTeam,sport,ruleset})=>{
     if(!name||!season)throw Error('Enter a name and season.');
     const data={name,season,color,secondary,accent,monogram:monogram.toUpperCase().slice(0,4)};
     if((act==='new'?sport:p.sport)==='football')data.ruleset=ruleset;
     if(file.size||remove)data.logo=remove?'':await logo(file);
     if(act==='new'){
      const created=await addDoc(programs,{...data,sport,owner:uid,members:[uid],teams:firstTeam?[firstTeam]:[]});
      if(!closed)choose(all.find(d=>d.id===created.id)||active);
     }else await updateDoc(ref,data);
    },act==='new'?'Create program':'Save');
    if(act==='new'){
     dialog.querySelector('[name=name]').placeholder='Example: Emberbay Comets';
     dialog.querySelector('[name=season]').placeholder='Example: 2026–27';
     const branding=dialog.querySelector('.optional-brand');
     branding.addEventListener('invalid',()=>{branding.open=true;},true);
     const sport=dialog.querySelector('[name=sport]'),rules=dialog.querySelector('[name=ruleset]');
     sport.onchange=()=>{rules.closest('label').hidden=rules.disabled=sport.value!=='football';};
     sport.onchange();
    }
    brandEditor(dialog.querySelector('form'),act==='new'?{}:p,logo);
    return;
   }
   if(act==='team')edit('Add team',field(isFootball?'Team name, e.g. Varsity':'Team name, e.g. Varsity Boys','team','',50),async({team})=>{
    if(!team||p.teams?.some(t=>t.toLowerCase()===team.toLowerCase()))throw Error('Enter a unique team name.');
    await updateDoc(ref,{teams:arrayUnion(team)});
   });
   if(act==='game')edit('Schedule game',select('Team','team',p.teams,filter)+field('Opponent','opponent')+field('Game date','day','',10,'date')+select('Location','site',['Home','Away','Neutral'])+'<label>Tip time at the gym (optional)<input type="time" name="time"></label>',async data=>{
    if(!data.time)delete data.time;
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
   if(act==='delete'&&p?.owner===uid){
    const game=games.find(g=>g.id===id);
    if(!game)return;
    return removeGame(db,ref,game,()=>{
     if(closed||active?.id!==ref.id||active.data().owner!==uid||auth.currentUser?.uid!==uid)return 'Only the program owner can remove this game.';
     if(!navigator.onLine)return 'Reconnect to the internet before removing a game.';
     const pending=waiting();
     if(!pending)return 'Could not check for unsent plays. Check storage on this device first.';
     if(pending.has(id))return 'Open Shared stats and sync the unsent plays on this device first.';
     return '';
    });
   }
   if(act==='decline')await deleteDoc(doc(ref,'requests',id));
   if(act==='remove'&&confirm('Remove this person from all program teams?'))await updateDoc(ref,{members:arrayRemove(id),['staff.'+id]:deleteField()});
   if(act==='review'&&p.owner===uid){
    const request=requests.find(r=>r.id===id),info=p.staff?.[id]||{};
    edit(request?'Review '+request.email:'Staff permissions',
     field('Display name','name',info.name,60)+(isFootball?select('Role','role',footballRoles,info.role||'Read only')+
     '<p>Everyone can see staff and schedules. Read only turns off all extra permissions. Editing a roster includes viewing it.</p>'+
     [['schedule','Schedule games'],['results','Enter and edit final scores'],['viewRoster','View all team rosters'],['editRoster','Edit all team rosters'],['editDepth','Edit depth charts and packages (includes roster viewing)'],['viewPlan','View Playbook and Coordinator game plans (includes rosters)'],['editPlan','Edit Playbook, Coordinator game plans and game availability (includes viewing)']].map(([key,text])=>'<label><input type="checkbox" name="'+key+'" '+(info[key]?'checked':'')+'> '+text+'</label>').join(''):
     select('Role','role',roles,info.role)+
     select('Access preset','preset',['Custom',...presets.map(r=>r[0])],'Custom')+
     '<div class="access-summary" data-access-note role="status"></div>'+
     '<p>All staff can see all teams. Read only disables all permissions. Practice grants roster access. Development also requires Practice.</p>'+
     `<label><input type="checkbox" name="schedule" ${info.schedule?'checked':''}> Schedule games</label>
     <label><input type="checkbox" name="results" ${info.results?'checked':''}> Enter and edit final scores</label>
     <label><input type="checkbox" name="scout" ${info.scout?'checked':''}> View and edit scouting plans and staff notes</label>
     <label><input type="checkbox" name="practice" ${info.practice?'checked':''}> Plan practices, view rosters and take attendance</label>
     <label><input type="checkbox" name="development" ${info.development?'checked':''}> View and record private goals and evaluations</label>`),
     async({name,role,schedule,results,scout,practice,development,viewRoster,editRoster,editDepth,viewPlan,editPlan})=>{
      if(!name)throw Error('Enter a staff name.');
      await runTransaction(db,async tx=>{
       const latest=(await tx.get(ref)).data(),r=doc(ref,'requests',id);
       if(request?(await tx.get(r)).data()?.email!==request.email:!latest.members.includes(id))throw Error('Staff list changed. Reopen Staff.');
       if(!request&&JSON.stringify(latest.staff?.[id]||{})!==JSON.stringify(info))throw Error('Permissions changed on another device. Reopen Staff before saving.');
       if(request&&latest.members.includes(id))throw Error('Already approved. Reopen Staff.');
       if(request&&latest.members.length>=25)throw Error('All 25 staff spots are filled.');
       const enabled=role!=='Read only';
       tx.update(ref,{members:arrayUnion(id),['staff.'+id]:{name,role,schedule:enabled&&!!schedule,results:enabled&&!!results,...(isFootball?{viewRoster:enabled&&!!(viewRoster||editDepth||viewPlan||editPlan),viewPlan:enabled&&!!(viewPlan||editPlan),editPlan:enabled&&!!editPlan,editRoster:enabled&&!!editRoster,editDepth:enabled&&!!editDepth}:{scout:enabled&&!!scout,practice:enabled&&!!practice,development:enabled&&!!practice&&!!development})}});
       if(request)tx.delete(r);
      });
     },request?'Approve staff member':'Save permissions');
    if(isFootball){
     const role=dialog.querySelector('[name=role]');
     role.onchange=()=>dialog.querySelectorAll('input[type=checkbox]').forEach(x=>x.disabled=role.value==='Read only');
     role.onchange();
    }else setupAccess(dialog.querySelector('form'));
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
   all=s.docs;
   if(!s.metadata.fromCache&&!s.metadata.hasPendingWrites)enforceAccess();
   return;
  }
  all=s.docs;
  if(!s.metadata.fromCache&&!s.metadata.hasPendingWrites){confirmed=true;enforceAccess();}
  if(link&&confirmed&&!s.metadata.fromCache&&!s.metadata.hasPendingWrites){
   const target=all.find(d=>d.id===link.program);
   if(target){choose(target);resolveLink();return;}
   dismissLink();
   choose(all.find(d=>d.id===active?.id)||all[0]);
   notice='This game link requires staff access. Check your account or ask the coach for an invitation.';draw();return;
  }
  if(join&&!joined&&all.some(d=>d.id===join)){joined=true;requested=false;history.replaceState(null,'',location.pathname);choose(all.find(d=>d.id===join));return;}
  choose(all.find(d=>d.id===active?.id)||all.find(d=>d.id===preferred())||all[0]);
 },()=>{
  if(closed)return;
  all=[];active=undefined;confirmed=true;
  document.querySelectorAll('dialog[open][data-results-program]').forEach(panel=>panel.close());
  clear();view.innerHTML=btn('Sign out','out');
  say('Cannot load programs. Check published rules and sign in again.');
 });
 return ()=>{
  document.removeEventListener('keydown',shortcut);
  document.removeEventListener('close',afterBoard,true);
  window.removeEventListener('storage',refreshPending);
  help.hidden=true;help.onclick=()=>coachHelp();
  hub?.close();closed=true;window.removeEventListener('online',retryPhotos);window.removeEventListener('courtRoster',retryPhotos);window.removeEventListener('courtSeason',showCourtSeason);window.removeEventListener('fieldStatus',refreshField);stopField();stopPublishing();unsubscribe();clear();view.onclick=null;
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
const athleteMode=hash=>hash.startsWith('#athletes=');
if(athleteMode(location.hash)){
 const route=athleteRoute(location.hash);
 document.querySelector('main').replaceChildren(view);
 document.querySelector('header small').textContent='ATHLETES';
 view.className='athlete-reader';
 view.textContent='Opening team update…';
 const unavailable=()=>view.textContent='This update is unavailable. Check your connection or ask your coach for a new link.';
 if(!route)unavailable();
 else getDocFromServer(doc(db,'programs',route[0],'athletePages',route[1])).then(snap=>{
  const data=snap.data();
  if(!data)return unavailable();
  const left=data.at.toMillis()+604800000-Date.now();
  if(left<=0)return unavailable();
  renderAthlete(view,data);
  setTimeout(unavailable,Math.min(left,604800000));
 }).catch(unavailable);
}else onAuthStateChanged(auth,show);

window.addEventListener('hashchange',event=>{
 if(hubLink(location.hash)&&!document.querySelector('dialog[open]'))return show(auth.currentUser);
 if(inviteId()||new URL(event.oldURL).hash.startsWith('#player=')||athleteMode(location.hash)||athleteMode(new URL(event.oldURL).hash))return location.reload();
 if(staffRoute(location.hash)&&!document.querySelector('dialog[open]'))show(auth.currentUser);
 else if(managerRoute(location.hash)||managerRoute(new URL(event.oldURL).hash))show(auth.currentUser);
});
