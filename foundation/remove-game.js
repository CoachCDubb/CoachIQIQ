import {doc,getDocFromServer,runTransaction,snapshotEqual} from 'firebase/firestore';
import {matchupTime} from './launch.js';

// Confirm the same game and scoring records that the owner reviewed. A write
// from another iPad during confirmation must invalidate the transaction.
export async function removeGame(db,program,game,check){
 const panel=document.createElement('dialog');
 panel.className='remove-game';
 panel.setAttribute('aria-labelledby','remove-title');
 panel.innerHTML=`<h2 id="remove-title">Remove game?</h2>
  <strong></strong><p class="when"></p>
  <p>This permanently removes the game from everyone’s schedule and history, including its score, shared stats, game plan and cloud backups. Copies saved on individual devices stay there.</p>
  <p role="status">Checking for saved stats…</p>
  <label hidden><input type="checkbox"> I understand that the saved game data will be lost.</label>
  <button autofocus>Keep game</button><button class="erase" disabled>Remove game</button>`;
 const [keep,erase]=panel.querySelectorAll('button');
 const status=panel.querySelector('[role=status]'),ack=panel.querySelector('input');
 panel.querySelector('strong').textContent=game.team+' vs '+game.opponent;
 panel.querySelector('.when').textContent=[matchupTime(game),game.site,game.us!=null?'Final score '+game.us+'–'+game.them:''].filter(Boolean).join(' · ');
 let saving=false;
 keep.onclick=()=>panel.close();
 panel.onBackdrop=()=>{if(!saving)panel.close();};
 panel.oncancel=e=>{if(saving)e.preventDefault();};
 panel.onclose=()=>panel.remove();
 document.body.append(panel);
 panel.showModal();
 const id=game.id,ref=name=>doc(program,name,id);
 const records=['games','live','recovery','scouts',...(game.crew?['statBoards']:[])].map(ref);
 const changed='The game changed. Keep it and review the latest score before trying again.';
 let reason='';
 function verify(){
  reason=check();
  if(reason)throw Error(reason);
 }
 function fail(){
  erase.disabled=true;
  ack.parentElement.hidden=true;
  status.textContent=reason||'Could not remove this game. Check your connection and owner access, then reopen the game.';
  keep.disabled=false;
  keep.textContent='Close';
  keep.focus();
 }
 try{
  verify();
  const before=await Promise.all(records.map(r=>getDocFromServer(r)));
  if(!panel.open)return;
  verify();
  const latest=before[0].data();
  if(!latest||['day','team','opponent','site','time','us','them'].some(k=>latest[k]!==game[k])||!!latest.crew!==!!game.crew){
   reason=changed;return fail();
  }
  const saved=game.us!=null||game.crew||before.slice(1).some(s=>s.exists());
  status.textContent=saved?'Check that everyone has stopped tracking. Save any copies you need first.':'This cannot be undone.';
  ack.parentElement.hidden=!saved;
  erase.disabled=!!saved;
  ack.onchange=()=>{erase.disabled=!ack.checked;};
  erase.onclick=async()=>{
   if(saving||erase.disabled)return;
   saving=true;
   keep.disabled=erase.disabled=ack.disabled=true;
   status.textContent='Removing game…';
   try{
    verify();
    await runTransaction(db,async tx=>{
     const current=await Promise.all(records.map(r=>tx.get(r)));
     verify();
     if(current.some((s,i)=>!snapshotEqual(s,before[i]))){
      reason=changed;throw Error(reason);
     }
     for(const r of records)tx.delete(r);
     for(const name of ['devicePlans','playerLinks','managerAccess'])tx.delete(ref(name));
     for(const slot of ['0','1','2'])tx.delete(doc(ref('recovery'),'history',slot));
    });
    panel.close();
   }catch{fail();}
   finally{saving=false;}
  };
 }catch{if(panel.open)fail();}
}
