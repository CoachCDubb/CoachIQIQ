import {initializeApp} from 'firebase/app';
import {initializeAuth,browserSessionPersistence,browserPopupRedirectResolver,GoogleAuthProvider,signInWithPopup,signInWithEmailAndPassword,createUserWithEmailAndPassword,sendPasswordResetEmail,sendEmailVerification,onAuthStateChanged,signOut,connectAuthEmulator} from 'firebase/auth';
import {getFirestore,connectFirestoreEmulator,collection,query,where,onSnapshot,addDoc,updateDoc,arrayUnion,arrayRemove} from 'firebase/firestore';

const local=location.hostname==='127.0.0.1';
const app=initializeApp({
 apiKey:'AIzaSyCDfZUk4e1RqAZh9vgdkK_0nfDDYqORX_0',
 authDomain:'coachiq-development-c5e14.firebaseapp.com',
 projectId:local?'demo-coachiq':'coachiq-development-c5e14',
 storageBucket:'coachiq-development-c5e14.firebasestorage.app',
 messagingSenderId:'365699223725',
 appId:'1:365699223725:web:6c661352dd49ddf77db624'
});
const auth=initializeAuth(app,{persistence:browserSessionPersistence,popupRedirectResolver:browserPopupRedirectResolver});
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
 view.innerHTML=`<h1>${create?'Create a coach account':'Coach sign-in'}</h1>
 <button id="google">Continue with Google</button>
 <form id="credentials"><label>Email<input type="email" id="email" autocomplete="email" required></label>
 <label>Password<input id="password" type="password" autocomplete="${create?'new':'current'}-password" ${create?'minlength="10" placeholder="At least 10 characters"':''} required></label>
 <button>${create?'Create account':'Sign in'}</button></form>
 <button id="switch">${create?'Back to sign-in':'Create an account'}</button>
 ${create?'':'<button id="reset">Send password reset email</button>'}`;
 el('switch').onclick=()=>{say('');login(!create);};
 click('google',()=>signInWithPopup(auth,new GoogleAuthProvider()));
 submit('credentials',()=> (create?createUserWithEmailAndPassword:signInWithEmailAndPassword)(auth,el('email').value.trim(),el('password').value));
 if(!create)click('reset',async()=>{
  if(!el('email').reportValidity())return 'Enter your email address.';
  await sendPasswordResetEmail(auth,el('email').value.trim());
  return 'If an account exists, check your email.';
 });
}
function programCard(snapshot,user){
 const {name,owner,members}=snapshot.data(),head=owner===user.uid;
 const card=document.createElement('article');
 card.innerHTML='<span></span><h2></h2><p></p>';
 card.querySelector('span').textContent=head?'Head coach':'Assistant';
 card.querySelector('h2').textContent=name;
 card.querySelector('p').textContent=members.length+' of 25 staff spots filled';
 if(!head)return card;
 const details=document.createElement('details');
 details.innerHTML='<summary>Manage assistants</summary><p>Confirm the coach ID directly with your assistant before granting access.</p><form><label>Assistant coach ID<input required pattern="[A-Za-z0-9_]{20,128}"></label><button>Add assistant</button></form>';
 const form=details.querySelector('form');
 form.onsubmit=action(form.querySelector('button'),async()=>{
  const id=form.querySelector('input').value;
  if(members.includes(id))return 'Already on staff.';
  if(members.length>=25)return 'All staff spots are filled.';
  await updateDoc(snapshot.ref,{members:arrayUnion(id)});
  return 'Assistant added.';
 });
 for(const id of members.filter(id=>id!==owner)){
  const code=document.createElement('code'),remove=document.createElement('button');
  code.textContent=id;
  remove.textContent='Remove assistant';
  remove.onclick=action(remove,async()=>{
   if(!confirm('Remove access for '+id+'?'))return 'No changes.';
   await updateDoc(snapshot.ref,{members:arrayRemove(id)});
   return 'Assistant removed.';
  });
  details.append(code,remove);
 }
 card.append(details);
 return card;
}
function show(user){
 stop();
 say('');
 if(!user)return login();
 view.innerHTML='<h1>My programs</h1><p id="account"></p><div id="content"></div><button id="out">Sign out</button>';
 el('account').textContent=user.email;
 click('out',()=>signOut(auth));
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
 el('content').innerHTML=`<p>Joining a staff? Give your coach ID to the head coach. Your program will appear here.</p>
 <code id="uid"></code><button id="copy">Copy coach ID</button>
 <div id="list"></div><details><summary>Head coach · Create a program</summary>
 <form id="new"><label>School and team<input id="name" required maxlength="80" placeholder="West High · Varsity"></label><button>Create program</button></form></details>`;
 el('uid').textContent=user.uid;
 click('copy',async()=>{await navigator.clipboard.writeText(user.uid);return 'Coach ID copied.';});
 const programs=collection(db,'programs');
 submit('new',async()=>{
  const name=el('name').value.trim();
  if(!name)return 'Enter your school and team.';
  const form=el('new');
  await addDoc(programs,{name,owner:user.uid,members:[user.uid]});
  form.reset();
  form.parentElement.open=false;
  return 'Program created.';
 });
 const list=el('list');
 say('Connecting…');
 stop=onSnapshot(query(programs,where('members','array-contains',user.uid)),{includeMetadataChanges:true},snapshot=>{
  if(!list.isConnected)return;
  list.replaceChildren(...snapshot.docs.map(doc=>programCard(doc,user)));
  say(snapshot.metadata.hasPendingWrites?'Waiting for server confirmation…':snapshot.metadata.fromCache?'Waiting for connection…':'Staff list connected');
 },()=>{if(list.isConnected){list.replaceChildren();say('Cannot load programs. Check the published Firestore rules and sign in again.');}});
}
onAuthStateChanged(auth,show);
