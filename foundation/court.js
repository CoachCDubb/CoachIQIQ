import {faceReader} from './faces.js';
import {boardDefaults} from './board-settings.js';
import {brand} from './branding.js';
import {screenControl} from './screen.js';
import {linkPlayers} from './roster-data.js';
import {backupSession,deviceFor,scopeFor} from './recovery.js';
import {publisher} from './live.js';
import {browserLocalPersistence,setPersistence} from 'firebase/auth';
import {doc,runTransaction,serverTimestamp} from 'firebase/firestore';

import {validShortcut} from './pilot-data.js';
export function forgetCourt(uid){localStorage.removeItem(key(uid));}
const key=uid=>'hq-court-1:'+uid;
import {validateFinal,resultChange} from './result.js';
const ready='serviceWorker' in navigator?
 navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).then(reg=>{
  const announce=()=>{
   if(!reg.waiting||!navigator.serviceWorker.controller||document.querySelector('.release-notice'))return;
   const banner=document.createElement('aside');
   banner.className='release-notice';banner.setAttribute('role','status');
   banner.textContent='Update ready · Sync every device, then close all CoachSense tabs and reopen online. Your game stays open until you close it.';
   document.querySelector('header')?.after(banner);
  };
  function watch(){
   announce();
   reg.installing?.addEventListener('statechange',announce);
  }
  reg.addEventListener('updatefound',watch);
  watch();
  return navigator.serviceWorker.ready;
 }).catch(()=>null):Promise.resolve(null);
export function savedCourt(uid){
 try{
  const saved=JSON.parse(localStorage.getItem(key(uid)));
  return validShortcut(saved)?saved:null;
 }catch{return null;}
}
export async function remember(auth,match){
 if(!navigator.onLine)throw Error('Prepare this device online first.');
 if(!(await Promise.race([ready,new Promise(resolve=>setTimeout(()=>resolve(null),8000))])))
  throw Error('Offline files unavailable. Stay online and reload before trying again.');
 const uid=auth.currentUser.uid;
 await setPersistence(auth,browserLocalPersistence);
 if(auth.currentUser?.uid!==uid)throw Error('Sign in again.');
 localStorage.setItem(key(uid),JSON.stringify(match));
}
export function openCourt(auth,db,match,players=[],program,{direct=true,loadRoster}={}){
 const uid=auth.currentUser.uid;
 const panel=document.createElement('dialog');
 panel.className='court';
 panel.dataset.resultsProgram=match.program;
 panel.dataset.game=match.id;
 panel.innerHTML='<div><button>Back to program</button><small role="status"></small></div>';
 const frame=document.createElement('iframe');
 frame.title='CoachSense GameDay';
 const label=panel.querySelector('small');
 function status(){
  const saved=savedCourt(uid);
  const prepared=saved?.program===match.program&&saved?.id===match.id;
  label.textContent=(navigator.onLine?'':'Offline · ')+(prepared?'Offline shortcut saved':'Keep this tab open')+' · Finish game → Send final';
 }
 const stopScreen=screenControl(panel,panel.firstElementChild);
 const token=deviceFor(uid,match);
 const backup=backupSession(db,match,uid,token,panel);
 const feed=publisher(db,match,uid,panel,token);
 const photos=faceReader(doc(db,'programs',match.program),'portraits');
 frame.coachDesk={
  async headshot(id){
   if(!panel.open||auth.currentUser?.uid!==uid)return '';
   const result=await photos(id);
   return panel.open&&auth.currentUser?.uid===uid?result:'';
  },
  direct,
  loadRoster:loadRoster&& (async()=>{
   const roster=await loadRoster(panel);
   if(!panel.open||!roster)return false;
   players.push(...roster);
   return true;
  }),
  largeControls:document.body.classList.contains('coach-large'),
  boardScope:[uid,match.program],
  boardDefaults:boardDefaults(db,uid,match.program,program?.owner===uid),
  linkPlayers:game=>linkPlayers(game,match,players),
  observe:feed.observe,
  backup:backup.observe,
  scope:scopeFor(uid,match,token),
  link:{format:'coachiq-team-link',schema:1,teams:[match.team],season:match.season,rosters:[{team:match.team,players}]},
  prep:{team:match.team,opponent:match.opponent,gameDate:match.day,season:match.season,ourRoster:players,objectives:[]},
  async send(game){
   const score=validateFinal(game,match);
   const ref=doc(db,'programs',match.program,'games',match.id);
   await runTransaction(db,async tx=>{
    if(auth.currentUser?.uid!==uid)throw Error('Sign in to the tracking account.');
    const change=resultChange((await tx.get(ref)).data(),match,score);
    const finalize=await backup.final(tx,game);
    const board=doc(db,'programs',match.program,'live',match.id);
    if((await tx.get(board)).exists())tx.delete(board);
    if(change){
     finalize();
     tx.update(ref,{...change,...(token?{device:token.id}:{}),by:uid,at:serverTimestamp()});
    }
   });
   stopScreen?.();
   if(token)backup.button.textContent='Final synced';
   return token?'Final and game backup saved to your program.':'Final score saved to your program. Detailed stats stay on this device.';
  }
 };
 panel.querySelector('button').onclick=()=>panel.close();
 panel.onclose=()=>{
  feed.close();
  backup.close();
  window.removeEventListener('online',status);
  window.removeEventListener('offline',status);
  panel.remove();
 };
 window.addEventListener('online',status);
 window.addEventListener('offline',status);
 document.body.append(panel);
 panel.showModal();
 status();
 const theme=brand(program);
 // Only validated six-digit colors cross into the isolated tracker.
 const css=`<style>.scoreboard{background:linear-gradient(115deg,${theme.deep},${theme.ink});box-shadow:inset 0 -4px ${theme.primary}}.scoreboard strong{color:white}</style>`;
 frame.srcdoc=program?GAME_DAY_HTML.replace('</head>',()=>css+'</head>'):GAME_DAY_HTML;
 panel.append(frame);
}
