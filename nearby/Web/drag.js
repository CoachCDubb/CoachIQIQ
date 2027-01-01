import {shotPoint,shotValue} from '../../offline-app/src/court.js';

// Capture on the jersey so a moving release outside the tile still reaches us.
// Only a release on the playing surface can select a location.
export function draggable(tile,surface,drop){
 tile.classList.add('drag37');
 tile.ondragstart=e=>e.preventDefault();
 let ghost,origin,suppress=false;
 function clear(){ghost?.remove();ghost=origin=null;}
 tile.addEventListener('click',e=>{if(suppress&&e.detail){e.preventDefault();e.stopImmediatePropagation();}},true);
 tile.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  suppress=false;origin=[e.clientX,e.clientY];tile.setPointerCapture(e.pointerId);
 };
 tile.onpointermove=e=>{
  if(!origin||!tile.hasPointerCapture(e.pointerId))return;
  if(!ghost&&Math.hypot(e.clientX-origin[0],e.clientY-origin[1])<6)return;
  if(!ghost){
   suppress=true;
   ghost=document.createElement('div');ghost.className='ghost37';
   ghost.textContent=tile.getAttribute('aria-label')||tile.textContent;
   (tile.closest('dialog')||document.body).append(ghost);
  }
  ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px';
 };
 tile.onlostpointercapture=tile.onpointercancel=clear;
 tile.addEventListener('dragcleanup',clear);
 tile.onpointerup=e=>{
  if(!origin||!tile.hasPointerCapture(e.pointerId))return;
  const moved=!!ghost||Math.hypot(e.clientX-origin[0],e.clientY-origin[1])>=6;
  clear();if(!moved)return;
  suppress=true;
  const rect=surface.getBoundingClientRect();
  if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)return;
  const spot=shotPoint(rect,e.clientX,e.clientY);
  drop(spot,shotValue(spot));
 };
}
