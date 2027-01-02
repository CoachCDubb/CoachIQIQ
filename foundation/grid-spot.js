import {spot,series} from './gridiron.js';
export function fromField(fraction,side){
 const mark=Math.round(Math.min(1,Math.max(0,fraction))*100);
 return side?100-mark:mark;
}
export function destination(half,number){
 if(!/^\d{1,2}$/.test(number)||+number>50)throw Error('Type a yard line from 0 to 50.');
 return half==='opp'?100-Number(number):Number(number);
}
export function resultAt(s,end){
 return end===100?'Touchdown':end===0?'Safety':end>=s.line?series({down:1,line:Math.min(100,end+10),ball:end}):
  s.down===4?'Turnover on downs · '+spot(100-end):series({...s,down:s.down+1,ball:end});
}
export function spotPreview(s,end){
 const gain=end-s.ball,next=resultAt(s,end);
 return (gain>0?'+':'')+gain+' yd · '+next;
}
export const spotInput='<div class="gd-place"><div class="gd-row"><button type="button" data-half="own">Own</button><button type="button" data-half="opp">Opponent</button>'+
 '<label>New yard line<input type="text" inputmode="numeric" maxlength="2" required name="yard"></label></div>'+
 '<div class="gd-field gd-map" role="slider" tabindex="0" aria-label="End of play" aria-valuemin="0" aria-valuemax="100">'+
 [10,20,30,40,50,40,30,20,10].map((n,i)=>'<span style="left:'+(i*10+10)+'%">'+n+'</span>').join('')+
 '<div class="gd-gain"></div><div class="gd-scrim"></div></div><div class="gd-ends"></div>'+
 '<div class="gd-presets"></div><div class="gd-row"><button type="button" data-move="-1">−1</button><button type="button" data-move="1">+1</button><button type="button" data-move="TD">TD</button></div>'+
 '<div class="gd-outcome" role="status"></div></div>';
export function bindSpot(d,s,type,preset){
 const field=d.querySelector('.gd-map'),number=d.querySelector('[name=yard]'),msg=d.querySelector('.gd-outcome');
 const halves=d.querySelectorAll('[data-half]');
 let half;
 const left=n=>(s.side?100-n:n)+'%';
 field.querySelector('.gd-gain').style.left=left(s.line);
 d.querySelector('.gd-ends').textContent=s.side?'Opponent goal ← Offense moves left · Own goal':'Own goal · Offense moves right → Opponent goal';
 if(type==='Sack')d.querySelector('[data-move=TD]').remove();
 const read=()=>{
  const end=destination(half,number.value);
  if(type==='Sack'&&end>s.ball)throw Error('A sack cannot gain yards. Check the spot.');
  return end;
 };
 function draw(){
  for(const b of halves)b.setAttribute('aria-pressed',b.dataset.half===half);
  const marker=field.querySelector('.gd-scrim');
  try{
   const end=read();marker.hidden=false;marker.style.left=left(end);
   field.setAttribute('aria-valuenow',end);field.setAttribute('aria-valuetext',spot(end));
   msg.textContent=spot(end)+' · '+spotPreview(s,end);
   for(const b of quick.children)b.setAttribute('aria-pressed',+b.dataset.end===end);
  }catch(e){for(const b of quick.children)b.setAttribute('aria-pressed','false');msg.textContent=e.message;marker.hidden=true;}
 }
 function set(end){
  half=end>50?'opp':'own';number.value=Math.min(end,100-end);draw();
 }
 for(const b of halves)b.onclick=()=>{half=b.dataset.half;draw();};
 number.onfocus=()=>number.select();number.oninput=draw;
 function move(n){set(Math.max(0,Math.min(100,(number.value===''?s.ball:destination(half,number.value))+n)));}
 for(const b of d.querySelectorAll('[data-move]'))b.onclick=()=>{
  if(b.dataset.move==='TD')set(100);
  else try{move(+b.dataset.move);}catch(e){msg.textContent=e.message;}
 };
 field.onclick=e=>{const r=field.getBoundingClientRect();set(fromField((e.clientX-r.left)/r.width,s.side));};
 field.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();try{move((e.key==='ArrowRight'?1:-1)*(s.side?-1:1));}catch{set(s.ball);}
 };
 const quick=d.querySelector('.gd-presets');
 const options=type==='Sack'?[-10,-7,-5,-3,0]:[-5,0,3,5,10];
 for(const gain of options){
  const end=s.ball+gain;
  if(end<=0||end>=100||end===s.line)continue;
  choice(end,gain===0?'No gain':(gain>0?'+':'')+gain);
 }
 if(type!=='Sack'&&s.line<100)choice(s.line,'1st down');
 function choice(end,label){
  const b=document.createElement('button');
  b.type='button';b.textContent=label;b.dataset.end=end;
  b.onclick=()=>set(end);quick.append(b);
 }
 set(preset??s.ball);
 return read;
}
