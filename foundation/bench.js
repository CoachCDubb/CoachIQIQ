import {missingJersey} from './correction.js';
// Keep the same touch targets mounted through unrelated remote writes.
export function lineupKey(side,five,numbers,roster){
 return JSON.stringify([side,[...five],[...numbers],side?[]:roster.map(p=>[p.jersey,p.name])]);
}
export function swapAllowed(five,off,on){
 return five.size===5&&five.has(off)&&/^\d{1,3}$/.test(on)&&!five.has(on);
}
export function needsLocation(state){
 return state.log.filter(e=>!e.void&&e.kind==='fg'&&!state.spots.has(e.id));
}

// A fresh play waiting on sync must never expose the previous play as its undo.
export function undoTarget(state,id,pending,uid,can){
 if(!id||pending.some(q=>q.entry.id===id))return;
 return state.log.find(e=>e.id===id&&!e.void&&e.by===uid&&can(e.kind));
}

export function quickSwap({showFace,panel,add,tap,jersey,name,five,numbers,label,apply}){
 const box=add(panel,'dialog',null,'quick-swap');
 box.setAttribute('aria-label','Quick substitution');
 const top=add(box,'div',null,'swap-heading');
 add(top,'h3',name+' · Quick sub');
 tap(top,'Cancel',()=>box.close());
 let off='',on='';
 const groups=[];
 function choices(title,list,choose){
  add(box,'h4',title);
  const grid=add(box,'div',null,'swap-options');
  groups.push(grid);
  for(const n of list){
   const b=tap(grid,label(n),()=>{choose(n);draw();});
   b.dataset.number=n;showFace?.(b,n);
   b.setAttribute('aria-label',(groups.length===1?'Take out ':'Put in ')+label(n));
  }
 }
 choices('Out · on court',five,n=>off=n);
 choices('In · bench',[...numbers].filter(n=>!five.has(n)),n=>{on=n;input.value=n;});
 const input=jersey(box,'Incoming jersey');
 input.oninput=()=>{on=input.value.trim();draw();};
 const confirm=tap(box,'Confirm sub',()=>{
  if(swapAllowed(five,off,on)&&apply(off,on))box.close();
 },'primary');
 function draw(){
  groups.forEach((grid,i)=>{
   for(const b of grid.children)b.setAttribute('aria-pressed',String(b.dataset.number===(i?on:off)));
  });
  confirm.disabled=!swapAllowed(five,off,on);
  confirm.textContent=confirm.disabled?(off&&on?'Choose a different player from the bench':off?'#'+off+' out · Choose who comes in':on?'#'+on+' in · Choose who comes out':'Choose one out and one in'):'Confirm · #'+off+' out / #'+on+' in';
 }
 draw();
 box.onBackdrop=()=>{
  if((!off&&!on)||window.confirm('Leave without making this substitution?'))box.close();
 };
 box.onclose=()=>box.remove();box.showModal();
 return box;
}

export function logSlice(state,filter,uid,periodOnly){
 return state.log.filter(e=>{
  if(periodOnly&&e.period!==state.period)return false;
  switch(filter){
   case 'No jersey':return missingJersey(e);
   case 'Mine':return e.by===uid;
   case 'Shots':return ['fg','ft','spot'].includes(e.kind);
   case 'Fouls':return ['foul','teamFoul'].includes(e.kind);
   case 'Subs':return e.kind==='sub';
   case 'Corrected':return !!e.edits?.length;
   case 'Voided':return e.void;
   default:return true;
  }
 });
}

// A cleared jersey is the second half of a double tap. Every stat clears the
// jersey, so even the same number re-entered explicitly starts a new credit.
export function rapidRepeat(last,signature,number,time){
 return !!last&&last.signature===signature&&time>=last.time&&time-last.time<400&&
  !number;
}

// Period markers reset both clocks. Only roll back an empty, accidental period.
export function canUndoPeriod(state,event){
 return event.kind!=='period'||state.log.find(e=>!e.void)?.id===event.id;
}

// Corrections preserve the event ID. An open queue must refresh its labels
// and click handlers when the lead moves an attempt to another player.
export function locationQueueKey(count,defer,shots){
 return JSON.stringify([count,defer,shots.map(e=>[e.id,e.edits?.length||0,e.side,e.player,e.value,e.made])]);
}
