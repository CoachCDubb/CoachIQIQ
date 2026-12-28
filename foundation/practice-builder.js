import {add,group,button,field} from './practice-ui.js';
import {buildSession,focuses} from './training.js';
import {duration,week} from './practice-data.js';

export function builder(ctx,edit){
 const hero=group(ctx.area,'training-hero');
 const scheduled=ctx.plans.filter(p=>p.state!=='Cancelled'&&week(ctx.day).includes(p.day));
 add(hero,'small',ctx.team+'  /  WEEK OF '+week(ctx.day)[0]);
 add(hero,'h2','Build a practice');
 add(hero,'p',scheduled.length+' sessions this week · '+scheduled.reduce((n,p)=>n+duration(p.blocks),0)+' min planned');
 const grid=group(hero,'training-options');
 const focus=field(grid,'Focus','theme','Balanced',focuses);
 const mins=field(grid,'Gym time','length','90',[30,45,60,75,90,105,120,150,180].map(n=>[n,n+' min']));
 button(grid,'Build plan',()=>edit(buildSession(focus.value,Number(mins.value))),true);
 const preview=group(hero,'training-preview');
 function show(){
  const {blocks}=buildSession(focus.value,Number(mins.value));
  preview.replaceChildren();
  for(const drill of blocks){
   const part=group(preview,'training-segment');
   part.style.flexGrow=drill.minutes;
   part.title=drill.title+' · '+drill.minutes+' min';
   add(part,'b',drill.minutes);
  }
  add(preview,'div',blocks.map(b=>b.title).join('   /   '),'training-flow');
 }
 focus.onchange=show;mins.onchange=show;show();
}

// Use a dedicated handle so dragging does not interfere with page scrolling.
export function orderHandle(list,row,index,move){
 const grip=add(row,'div','⠿  Drag','training-grip');
 grip.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  grip.setPointerCapture(e.pointerId);
  let target=index;
  function clear(){for(const child of list.children)child.classList.remove('training-drop');}
  grip.onpointermove=event=>{
   const rect=list.getBoundingClientRect();
   const y=event.clientY;
   if(y<rect.top||y>rect.bottom)return;
   const next=[...list.children].findIndex(el=>el.getBoundingClientRect().bottom>=y);
   if(next<0)return;
   clear();target=next;list.children[target].classList.add('training-drop');
  };
  grip.onlostpointercapture=()=>{clear();grip.onpointermove=grip.onpointerup=null;};
  grip.onpointerup=()=>{clear();if(target!==index)move(target);};
 };
}
