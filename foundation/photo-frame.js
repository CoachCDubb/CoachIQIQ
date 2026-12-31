// Percent offsets are measured against the remaining image after zoom.
export function bounds(width,height,square,zoom,x,y){
 const w=(square?Math.min(width,height):width)/zoom;
 const h=(square?Math.min(width,height):height)/zoom;
 return [(width-w)*x/100,(height-h)*y/100,w,h];
}
export function photoFrame(host,{square=false,change=()=>{}}={}){
 host.innerHTML='<canvas aria-label="Photo framing preview"></canvas><div class="frame-sliders">'+
  ['Zoom','Horizontal position','Vertical position'].map((name,i)=>'<label>'+name+'<input type="range" aria-label="'+name+'" min="'+(i?0:100)+'" max="'+(i?100:400)+'" value="'+(i?50:100)+'"></label>').join('')+
  '</div><button type="button">'+(square?'Center face':'Fit whole team')+'</button><small>Drag the picture to adjust. To undo a saved crop, upload the original again.</small>';
 host.classList.add('photo-frame');host.hidden=true;
 const canvas=host.querySelector('canvas'),[zoom,x,y]=host.querySelectorAll('input');
 let img,seq=0,drag,dirty=false;
 function region(){return bounds(img.naturalWidth,img.naturalHeight,square,zoom.value/100,+x.value,+y.value);}
 function paint(dest,size){
  const [sx,sy,w,h]=region(),ratio=Math.min(1,size/Math.max(w,h));
  dest.width=Math.max(1,Math.round(w*ratio));dest.height=Math.max(1,Math.round(h*ratio));
  const ctx=dest.getContext('2d');ctx.imageSmoothingQuality='high';
  ctx.drawImage(img,sx,sy,w,h,0,0,dest.width,dest.height);
 }
 function draw(edited=true){
  if(!img)return;
  paint(canvas,square?360:860);
  const [,,w,h]=region();
  x.disabled=w>=img.naturalWidth;y.disabled=h>=img.naturalHeight;
  if(edited){dirty=true;change();}
 }
 for(const input of [zoom,x,y])input.oninput=()=>draw();
 host.querySelector('button').onclick=()=>{zoom.value=100;x.value=y.value=50;draw();};
 canvas.onpointerdown=e=>{
  if(!img)return;
  canvas.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:+x.value,startY:+y.value};
 };
 canvas.onlostpointercapture=()=>{drag=null;};
 canvas.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId||!img)return;
  const [,,w,h]=region();
  if(!x.disabled)x.value=drag.startX-(e.clientX-drag.x)*100*w/(canvas.clientWidth*(img.naturalWidth-w));
  if(!y.disabled)y.value=drag.startY-(e.clientY-drag.y)*100*h/(canvas.clientHeight*(img.naturalHeight-h));
  draw();
 };
 function reset(){seq++;img=null;host.hidden=true;dirty=false;canvas.width=1;}
 async function load(source){
  reset();if(!source)return;
  const token=seq,file=typeof source!=='string';
  if(file&&(!source.size||source.size>16000000||!['image/jpeg','image/png','image/webp'].includes(source.type)))throw Error('Choose a JPEG, PNG or WebP up to 16 MB.');
  const url=file?URL.createObjectURL(source):source;
  try{
   const next=new Image();next.src=url;await next.decode();
   if(seq!==token)return;
   img=next;zoom.value=square&&file?125:100;x.value=50;y.value=square&&file?28:50;
   dirty=file;host.hidden=false;draw(false);
  }finally{if(file)URL.revokeObjectURL(url);}
 }
 function encode(){
  if(!img)throw Error('Wait for the image preview.');
  const out=document.createElement('canvas');
  for(const size of square?[384,288,224,160,128,112]:[1800,1440,1080,840,680,520]){
   paint(out,size);
   const url=square?out.toDataURL('image/png'):out.toDataURL('image/jpeg',.86);
   if(url.length<=(square?90000:360000))return url;
  }
  throw Error('Try a smaller photo.');
 }
 return {load,encode,reset,get dirty(){return dirty;}};
}
