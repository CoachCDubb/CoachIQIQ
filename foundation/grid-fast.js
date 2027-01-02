import {spot} from './gridiron.js';
import {resultAt,spotPreview} from './grid-spot.js';

// All saved spots are offense-relative. Only the screen axis reverses.
export function yardAt(fraction,side,start,width){
 const offset=Math.round(fraction*width);
 return start+(side?width-offset:offset);
}
export function quickPlay(s,type,n){
 if(!s||s.phase!=='Play'||!Number.isInteger(n))return null;
 const incomplete=type==='Incomplete';
 if(incomplete?n!==0:!['Run','Complete'].includes(type)||s.ball+n<0||s.ball+n>100)return null;
 return {type,...(incomplete?{}:{yards:n}),credit:{},tags:{},note:'',clock:''};
}
export const touchField=qb=>`
 <div class="head46"><strong class="title46">What happened?</strong>${qb}</div>
 <div class="plays45">
  <button type="button" data-fast="Run">Run <svg viewBox="0 0 90 58"><circle cx="9" cy="47" r="6"/><path d="M16 47H30Q44 47 44 30T63 12H80M70 3L81 12 70 21"/></svg></button>
  <button type="button" data-fast="Complete">Pass <svg viewBox="0 0 90 58"><circle cx="9" cy="47" r="6"/><path stroke-dasharray="6 5" d="M16 44L80 9"/><path d="M65 6L81 8 75 23"/></svg></button>
  <button type="button" data-fast="Incomplete">Incomplete</button>
 </div>
 <div class="pass46" hidden>For a catch, tap the end spot. <button type="button" data-g="passSack">Sack</button><button type="button" data-g="passInterception">Interception</button></div>
 <div class="who46"></div>
 <div class="field45" data-spot role="slider" tabindex="0" aria-label="End spot, relative to the offense" aria-valuemin="0" aria-valuemax="100">
  <div class="marks45"></div><div class="target45" hidden></div>
  <div class="bubble45" hidden><strong></strong><span></span><small></small></div>
 </div>
 <div class="range45">
  <button type="button" aria-label="Pan left five yards">‹ 5 yd</button>
  <div role="status"></div>
  <button type="button" aria-label="Pan right five yards">5 yd ›</button>
 </div>
`;

export function bindField(root,s,save,onPick=()=>{}){
 const field=root.querySelector('.field45'),marks=field.querySelector('.marks45');
 const bubble=field.querySelector('.bubble45'),target=field.querySelector('.target45');
 const [left,hint,right]=root.querySelector('.range45').children;
 const [run,pass,inc]=root.querySelectorAll('[data-fast]');
 const width=20,dir=s.side?-1:1;
 const clamp=n=>Math.max(0,Math.min(100-width,n));
 const initial=clamp(Math.floor(s.ball/5)*5-5);
 let start=initial,pick=null,mark=null,gesture=null;
 const pos=v=>100*(s.side?start+width-v:v-start)/width;
 const name=t=>t==='Complete'?'Catch':'Run';
 const label=v=>v===100?'Touchdown':v===0?'Safety':spot(v);
 function paint(){
  let html='';
  for(let v=start;v<=start+width;v++){
   const x=pos(v),text=v===0||v===100?'G':Math.min(v,100-v);
   html+='<i aria-hidden="true" class="'+(v%5?'minor':'major')+'" data-edge="'+(x<10?'left':x>90?'right':'')+'" style="left:'+x+'%"><span>'+text+'</span></i>';
  }
  for(const [v,cls,text] of [[s.ball,'scrim','Ball'],[s.line,'first',s.line===100?'Goal':'1st down']]){
   const x=pos(v);
   if(x>=0&&x<=100)html+='<i aria-hidden="true" class="'+cls+'" data-edge="'+(x<10?'left':x>90?'right':'')+'" style="left:'+x+'%"><b>'+text+'</b></i>';
  }
  marks.innerHTML=html;
  left.disabled=clamp(start-5*dir)===start;
  right.disabled=clamp(start+5*dir)===start;
  update();
 }
 function update(){
  const v=mark??s.ball;
  field.setAttribute('aria-valuenow',v);
  field.setAttribute('aria-valuetext',label(v));
  for(const key of [run,pass])key.setAttribute('aria-pressed',String(key.dataset.fast===pick));
  target.hidden=mark==null;
  if(mark!=null)target.style.left=pos(mark)+'%';
  hint.textContent=mark!=null?spot(mark)+' · '+spotPreview(s,mark):
   pick?'Tap where the '+name(pick).toLowerCase()+' ended': 'Tap Run or Pass, or drag either to the end spot';
 }
 function pan(step){
  if(gesture)return;
  start=clamp(start+step*dir);mark=null;paint();
 }
 left.onclick=()=>pan(-5);
 right.onclick=()=>pan(5);
 function choose(type){
  if(gesture)return;
  if(type==='Incomplete')return save(type,0);
  if(mark!=null)return save(type,mark-s.ball);
  pick=pick===type?null:type;onPick(pick);update();
 }
 field.onkeydown=e=>{
  if(gesture)return;
  if(e.key==='Enter'&&pick&&mark!=null){e.preventDefault();choose(pick);return;}
  if(e.key==='Escape'){e.preventDefault();pick=mark=null;onPick(null);start=initial;paint();return;}
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();
  const delta={ArrowRight:dir,ArrowLeft:-dir,ArrowUp:1,ArrowDown:-1}[e.key];
  mark=Math.max(0,Math.min(100,(mark??s.ball)+delta));
  if(pos(mark)<0||pos(mark)>100)start=clamp(Math.floor(mark/5)*5-5);
  paint();
 };
 function move(e){
  const a=gesture;
  if(!a||a.id!==e.pointerId)return;
  if(a.type&&!a.moved&&Math.hypot(e.clientX-a.x,e.clientY-a.y)<9)return;
  a.moved=true;
  const r=field.getBoundingClientRect();
  a.inside=e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
  field.classList.toggle('dragging',a.inside);
  bubble.hidden=!a.inside;
  if(!a.inside){mark=a.old;update();hint.textContent='Release outside the field to cancel';return;}
  mark=yardAt((e.clientX-r.left)/r.width,s.side,start,width);
  target.style.top=(e.clientY-r.top)+'px';
  target.hidden=false;target.style.left=pos(mark)+'%';
  const gain=mark-s.ball;
  bubble.children[0].textContent=mark===100?'Opp 0':mark===0?'Own 0':spot(mark);
  bubble.children[1].textContent=(gain>0?'+':'')+gain+' yd';
  bubble.children[2].textContent=mark>=s.line&&mark<100?'First down':resultAt(s,mark);
  bubble.classList.toggle('loss',gain<0);
  bubble.style.left=Math.max(0,Math.min(r.width-bubble.offsetWidth,r.width*pos(mark)/100-bubble.offsetWidth/2))+'px';
  bubble.style.top=Math.max(60-r.top,Math.min(-bubble.offsetHeight-6,e.clientY-r.top-bubble.offsetHeight-58))+'px';
  const type=a.type||pick;
  hint.textContent=type?'Release to save · '+name(type):'Release to set the spot';
 }
 function finish(e,cancel=false){
  const a=gesture;
  if(!a||a.id!==e.pointerId)return;
  if(!cancel)move(e);
  gesture=null;field.classList.remove('dragging');bubble.hidden=true;
  target.style.top='';
  if(cancel||(a.moved&&!a.inside)){mark=a.old;update();return;}
  update();
  if(a.type||pick)choose(a.type||pick);
 }
 for(const node of [field,run,pass]){
  node.onpointerdown=e=>{
   if(gesture||!e.isPrimary||e.button!==0)return;
   node.setPointerCapture(e.pointerId);
   gesture={id:e.pointerId,type:node.dataset.fast,old:mark,x:e.clientX,y:e.clientY};
   move(e);
  };
  node.onpointermove=move;
  node.onpointerup=e=>finish(e);
  node.onlostpointercapture=node.onpointercancel=e=>finish(e,true);
  node.oncontextmenu=e=>e.preventDefault();
  if(node!==field)node.onclick=e=>{if(!e.detail)choose(node.dataset.fast);};
 }
 inc.onclick=()=>choose('Incomplete');
 paint();
 return {
  pending:()=>!!gesture||pick!=null||mark!=null||start!==initial,
  cancel(){if(gesture)finish({pointerId:gesture.id},true);}
 };
}
