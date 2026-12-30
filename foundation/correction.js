import {substitute} from './rotation.js';

// Both scoreboards supply the same newest-first play log. Reconstruct the
// players at the whistle, even when correcting an earlier period.
export function floorAt(log,id,side){
 let floor=new Set();
 for(let i=log.length-1;i>=0;i--){
  const e=log[i];
  if(e.id===id)return [...floor];
  if(!e.void&&e.side===side&&e.kind==='sub')floor=substitute(floor,e);
 }
 return [];
}
export const missingJersey=e=>editable(e)&&!e.player;
export function creditSummary(log){
 return [0,1].map(side=>{
  const plays=log.filter(e=>e.side===side&&missingJersey(e));
  return {count:plays.length,points:plays.reduce((n,e)=>n+(e.made?e.value:0),0)};
 });
}
export function creditLabel(name,{count,points}){
 return name+' · '+count+(count===1?' play':' plays')+' without a jersey · '+points+(points===1?' point':' points');
}

// An edit stays on the original event. The ID anchors the shot location and
// the timestamp anchors lineup, run and period calculations.
export function editable(e){
 return !e.void&&['fg','ft','foul','oreb','dreb','stl','blk','ast','to','deflection','charge','loose','paint'].includes(e.kind);
}
export function corrected(e,patch,editor){
 const {player,side}=patch;
 if(!editable(e)||![0,1].includes(side)||typeof player!=='string'||!/^\d{0,3}$/.test(player))return null;
 const next={...e,side,player};
 if(e.kind==='fg'||e.kind==='ft'){
  if(typeof patch.made!=='boolean'||!(e.kind==='fg'?[2,3]:[1]).includes(patch.value))return null;
  next.value=patch.value;next.made=patch.made;
 }
 if(['side','player','made','value'].every(k=>next[k]===e[k]))return null;
 const before={editor,side:e.side,player:e.player,value:e.value??0,made:e.made??false};
 next.edits=[...(e.edits||[]),before];
 return next;
}
export function overtime(state,seconds){
 return state.period>=2&&state.period<30&&state.teams[0].total.pts===state.teams[1].total.pts&&[240,300].includes(seconds);
}
export function periodName(state){
 const periods=state.log.filter(e=>!e.void&&e.kind==='period'&&e.action==='overtime');
 return periods.some(e=>e.period===state.period)?'OT '+periods.length:'PERIOD '+state.period;
}

export function scoreAfter(state,before,after){
 const scores=state.teams.map(t=>t.total.pts);
 if(before.made)scores[before.side]-=before.value;
 if(after.made)scores[after.side]+=after.value;
 return scores;
}

export function editPlay({panel,add,tap,event,state,names,describe,uid,save}){
 const sheet=add(panel,'dialog',null,'repair-sheet');
 sheet.setAttribute('aria-label','Correct play');
 add(sheet,'small','PLAY LOG  /  P'+event.period);
 add(sheet,'h2','Correct play');
 add(sheet,'p','Recorded · '+names[event.side]+' · '+describe(event));
 function select(label,items,value){
  const field=add(sheet,'label',label);
  const input=add(field,'select');
  input.setAttribute('aria-label',label);
  for(const [key,text] of items)input.add(new Option(text,key));
  input.value=String(value);input.onchange=update;
  return input;
 }
 const side=select('Credit team',names.map((n,i)=>[i,n]),event.side);
 const player=add(add(sheet,'label','Jersey number'),'input');
 player.setAttribute('aria-label','Corrected jersey');
 player.value=event.player;player.inputMode='numeric';player.maxLength=3;
 player.placeholder='Blank for team credit';
 player.oninput=update;
 const choices=add(sheet,'div',null,'credit-choices');
 const caution=add(sheet,'div',null,'credit-caution');
 caution.setAttribute('role','status');
 let shown=-1,floor=[];
 const value=event.kind==='fg'?select('Shot value',[[2,'2 PT'],[3,'3 PT']],event.value):null;
 const made=event.value?select('Shot result',[[1,'Made'],[0,'Missed']],+event.made):null;
 const preview=add(sheet,'div',null,'repair-preview');
 const message=add(sheet,'p');
 message.setAttribute('role','status');
 const actions=add(sheet,'div',null,'device-tools');
 const cancel=tap(actions,'Cancel',()=>sheet.close());
 let busy=false;
 const submit=tap(actions,'Save correction',async()=>{
  const next=update();
  if(!next||busy)return;
  busy=true;submit.disabled=cancel.disabled=true;
  message.textContent='Checking the live board…';
  try{await save(next);sheet.close();}
  catch{
   message.textContent='Could not confirm this correction. Close and check the latest log before trying again.';
   cancel.disabled=false;
  }finally{busy=false;}
 },'primary');
 function update(){
  const team=Number(side.value),number=player.value.trim();
  if(team!==shown){
   shown=team;floor=floorAt(state.log,event.id,team);choices.replaceChildren();
   if(floor.length){
    add(choices,'strong',floor.length===5?'On court for this play':'Recorded on court for this play');
    for(const n of floor)tap(choices,'#'+n,()=>{player.value=n;update();}).dataset.pick=n;
   }
   tap(choices,'Team only',()=>{player.value='';update();}).dataset.pick='';
  }
  for(const b of choices.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.pick===number));
  caution.hidden=!number||floor.length!==5||floor.includes(number);
  caution.textContent=caution.hidden?'':'Check #'+number+'. This jersey was outside the recorded five for this play.';
  const next=corrected(event,{player:player.value.trim(),side:Number(side.value),value:value?Number(value.value):event.value,made:made?.value==='1'},uid);
  preview.textContent=next?names[next.side]+' · '+describe(next)+' · Score '+scoreAfter(state,event,next).join(' – '):'Choose a change to review';
  message.textContent=/^\d{0,3}$/.test(player.value.trim())?'Keeps the original time, period and any mapped location. The previous credit stays in Play log.':'Use up to three digits or leave blank.';
  submit.disabled=!next||busy;
  return next;
 }
 sheet.oncancel=e=>{if(busy)e.preventDefault();};
 sheet.onclose=()=>sheet.remove();
 update();sheet.showModal();
}
