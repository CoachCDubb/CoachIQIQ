import {brand} from './branding.js';
import {clubMarks} from './identity.js';

// The export deliberately accepts only public scoreboard fields and team marks.
export function scoreLine({team,day,opponent,us,them},name){
 if(![us,them].every(n=>Number.isInteger(n)&&n>=0))throw Error('Post a final first.');
 return {team,day,opponent,us,them,name};
}
export async function finalArt(game,p){
 const g=scoreLine(game,p.name),theme=brand(p);
 const marks=clubMarks(g.team,g.opponent);
 const dialog=document.createElement('dialog');
 dialog.className='score-art';dialog.setAttribute('aria-label','Final score graphic');
 dialog.innerHTML='<div><b>Final score graphic</b><button>Close</button></div><canvas width="1080" height="1080"></canvas><p role="status">Preparing team marks…</p><a hidden download="CoachSense-final.png">Download PNG</a>';
 document.body.append(dialog);
 const canvas=dialog.querySelector('canvas'),ctx=canvas.getContext('2d');
 const link=dialog.querySelector('a'),note=dialog.querySelector('p');
 dialog.querySelector('button').onclick=()=>dialog.close();
 dialog.onclose=()=>{if(link.href)URL.revokeObjectURL(link.href);dialog.remove();};
 dialog.showModal();
 const images=await Promise.all(marks.map(async src=>{
  if(!src)return;
  const img=new Image();img.src=src;
  try{await img.decode();return img;}catch{return null;}
 }));
 if(!dialog.open)return;
 const bg=ctx.createLinearGradient(0,0,1080,1080);
 bg.addColorStop(0,'#081429');bg.addColorStop(.55,theme.deep);bg.addColorStop(1,theme.action);
 ctx.fillStyle=bg;ctx.fillRect(0,0,1080,1080);
 for(let i=0;i<5;i++){
  ctx.beginPath();ctx.arc(980,100,250+i*65,0,2*Math.PI);
  ctx.strokeStyle='#ffffff16';ctx.lineWidth=3;ctx.stroke();
 }
 function text(str,x,y,size,width,color='#fff',weight=850){
  ctx.textAlign='left';ctx.fillStyle=color;
  do{ctx.font=weight+' '+size--+'px system-ui,sans-serif';}while(size>29&&ctx.measureText(str).width>width);
  ctx.fillText(str,x,y,width);
 }
 text('B A S K E T B A L L     /     '+g.day,72,95,29,930);
 text('FINAL',60,301,206,940);
 ctx.fillStyle=theme.primary;ctx.fillRect(72,337,936,10);
 for(const [i,name] of [g.name,g.opponent].entries()){
  const y=488+i*246;
  ctx.fillStyle=i?'#03132399':'#ffffff16';ctx.fillRect(54,y-105,972,210);
  const img=images[i];
  ctx.fillStyle='white';ctx.beginPath();ctx.arc(169,y,79,0,2*Math.PI);ctx.fill();
  if(img){
   const s=122/Math.max(img.width,img.height);
   ctx.drawImage(img,169-img.width*s/2,y-img.height*s/2,img.width*s,img.height*s);
  }else{
   ctx.textAlign='center';ctx.fillStyle=theme.action;ctx.font='900 48px system-ui';
   ctx.fillText(i?name.trim().slice(0,2).toUpperCase():theme.mark,169,y+16,120);
  }
  text(name,280,y+15,54,462);
  text(i?'OPPONENT':g.team.toUpperCase(),282,y+60,24,450,'#e2edff',650);
  const value=String(i?g.them:g.us);
  ctx.font='900 122px system-ui';ctx.textAlign='right';ctx.fillStyle='white';ctx.fillText(value,982,y+42,217);
 }
 text(g.name,72,957,45,930);
 text('G A M E D A Y    /    C O A C H I Q',75,1018,22,920,'#dfeaff');
 canvas.toBlob(blob=>{
  if(!dialog.open)return;
  if(!blob){note.textContent='Could not create the image. Reopen to try again.';return;}
  link.href=URL.createObjectURL(blob);link.hidden=false;
  note.textContent='1080 × 1080 · Check both scores and logos before sharing.';
 });
}
