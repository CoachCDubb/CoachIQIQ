// The opt-in belongs to this game window only. A device can revoke a lock
// on low battery or while the browser is backgrounded.
export function screenControl(panel,parent){
 if(!navigator.wakeLock?.request)return;
 const button=document.createElement('button');
 button.type='button';button.className='screen-control';
 parent.append(button);
 let wanted=false,lock=null,waiting=false,closed=false;
 function draw(text){
  button.setAttribute('aria-pressed',String(!!lock));
  button.textContent=text||(lock?'Screen awake ✓':'Keep screen awake');
 }
 async function acquire(){
  if(closed||!wanted||waiting||lock||document.hidden)return;
  waiting=true;
  draw('Requesting…');
  try{
   const next=await navigator.wakeLock.request('screen');
   if(closed||!wanted||document.hidden){await next.release();return;}
   lock=next;
   next.addEventListener('release',()=>{
    if(lock!==next)return;
    lock=null;
    if(!document.hidden)wanted=false;
    draw('Screen lock off · Retry');
   },{once:true});
   draw();
  }catch{
   wanted=false;
   draw('Unavailable · Retry');
  }finally{waiting=false;}
 }
 function release(){
  const previous=lock;lock=null;
  previous?.release().catch(()=>{});
  draw();
 }
 function visibility(){
  if(document.hidden)release();
  else acquire();
 }
 function close(){
  closed=true;wanted=false;
  document.removeEventListener('visibilitychange',visibility);
  release();button.remove();
 }
 button.onclick=()=>{
  wanted=!wanted;
  if(wanted)acquire();else release();
 };
 document.addEventListener('visibilitychange',visibility);
 panel.addEventListener('close',close,{once:true});
 draw();
 return close;
}
