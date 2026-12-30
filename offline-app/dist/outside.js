// Native dialog backdrops retarget pointer events to the dialog. A blank area
// inside its border is NOT the backdrop. Wait for click so a tap cannot reach
// an underlying score button or dismiss two stacked dialogs at once.
const edited=new WeakSet();
export function resetEdits(dialog){edited.delete(dialog);}
export function markEdited(dialog){edited.add(dialog);}
export function canLeave(dialog){
 return !edited.has(dialog)||confirm('Discard your unsaved changes and go back?');
}
export function cancelPanel(dialog){
 // Use the normal Escape path, including the panel's save and exit guards.
 if(dialog.requestClose)return dialog.requestClose();
 if(dialog.dispatchEvent(new Event('cancel',{cancelable:true}))&&dialog.open)dialog.close();
}
function outside(dialog,event){
 const r=dialog.getBoundingClientRect();
 return event.clientX<r.left||event.clientX>=r.right||event.clientY<r.top||event.clientY>=r.bottom;
}
export function installOutsideTap(back){
 let start=null;
 const clear=()=>{start=null;};
 document.addEventListener('input',event=>{
  const d=event.target.closest?.('dialog[open]');
  if(d&&!event.target.matches('input[type=search]'))markEdited(d);
 },true);
 document.addEventListener('close',event=>{
  if(start?.dialog===event.target)clear();
  resetEdits(event.target);
 },true);
 window.addEventListener('blur',clear);
 document.addEventListener('pointercancel',clear,true);
 document.addEventListener('contextmenu',clear,true);
 function begin(event){
  const d=event.target;
  if(event.button===0&&d.matches?.('dialog[open]')&&outside(d,event))
   start={dialog:d,id:event.pointerId,x:event.clientX,y:event.clientY};
 }
 document.addEventListener('pointerdown',event=>{
  clear();
  if(event.isPrimary)begin(event);
 },true);
 // WebKit can deliver mousedown without pointerdown after a touchscreen tap.
 // Never restart a completed touch on its compatibility mouse events.
 document.addEventListener('mousedown',e=>{if(!start)begin(e);},true);
 function moved(e){
  return (start.id!=null?e.pointerId!==start.id:e.pointerType!=='mouse')||Math.hypot(e.clientX-start.x,e.clientY-start.y)>10;
 }
 document.addEventListener('pointermove',e=>{if(start&&!start.up&&moved(e))clear();},true);
 document.addEventListener('pointerup',e=>{
  if(!start)return;
  if(moved(e)||e.target!==start.dialog||!outside(start.dialog,e))return clear();
  start.up=true;
 },true);
 document.addEventListener('click',event=>{
  const tap=start;
  clear();
  if(!tap?.up||event.target!==tap.dialog||!tap.dialog.open||!outside(tap.dialog,event))return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if(tap.dialog.onBackdrop)tap.dialog.onBackdrop();
  else back(tap.dialog);
 },true);
}
