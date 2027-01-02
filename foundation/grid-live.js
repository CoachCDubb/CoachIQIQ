import {identity,jersey,labels} from './grid-players.js';
import {escape as esc} from './play-field.js';
import {positions} from './football.js';
import {spot} from './gridiron.js';

export const keyOf=p=>p.local?p.number:p.number+'@'+p.id;
export function needed(e,before){
 if(before.side){
  if(['Run','Complete'].includes(e.type)&&before.ball+e.yards!==100)return ['tackle'];
  return ({Sack:['sack'],Interception:['pick'],'Fumble lost':['recovery']})[e.type]||[];
 }
 return ({Run:['runner'],Complete:['target','qb'],Incomplete:['qb'],Interception:['qb'],Sack:['qb'],'Fumble lost':['lost']})[e.type]||[];
}
export function tasks(log,state){
 return log.flatMap((e,index)=>{
  const before=state.history[index].before;
  return needed(e,before).filter(role=>!e.credit?.[role]).map(role=>({index,role,before,e}));
 });
}
export function creditQueue(items,offset){
 const {index,role,before,e}=items[offset%items.length];
 const gain=e.yards==null?'':(e.yards>0?' +':' ')+e.yards+' yd';
 return '<section class="crew46"><small>PLAYER CREDIT · '+items.length+' LEFT</small>'+
  '<h2>'+labels[role]+' · '+esc(e.type)+gain+'</h2><p>Entry '+(index+1)+' · '+(before.side?'Defense':'Offense')+' · Started at '+spot(before.ball)+'</p>'+
  '<div class="keys46">'+[1,2,3,4,5,6,7,8,9,0,'Clear'].map(k=>'<button type="button" data-digit="'+k+'">'+k+'</button>').join('')+'</div>'+
  '<form data-queue="'+index+'" data-role="'+role+'"><input aria-label="Jersey number" placeholder="Jersey #" required pattern="[0-9]{1,3}" inputmode="numeric" maxlength="3"><button class="gd-main">Save player</button>'+
  (items.length>1?'<button type="button" data-g="later46">Next waiting</button>':'')+'</form></section>';
}
export function playerStrip(roster,photos,role,selected,exclude,recent){
 const preferred={qb:['QB'],runner:['RB','FB','HB','QB','WR'],target:['WR','TE','RB','FB']};
 const rank=p=>{
  const last=recent.indexOf(keyOf(p));
  if(last>=0)return last;
  const match=role==='tackle'?p.defense:positions(p).some(t=>preferred[role]?.includes(t));
  return match?5000:5001;
 };
 const list=roster.filter(p=>!exclude||identity(keyOf(p))!==identity(exclude)).sort((a,b)=>
  rank(a)-rank(b)||Number(a.number)-Number(b.number));
 return '<div class="strip46" role="group" aria-label="'+labels[role]+'">'+
  '<button type="button" data-pick="" aria-pressed="'+!selected+'">Team only</button>'+
  list.map(p=>{
   const k=keyOf(p),src=photos?.[p.id];
   const img=src&&/^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(src)?'<img alt="" src="'+src+'">':p.id&&!photos?'<img hidden alt="" data-live-face="'+esc(p.id)+'">':'';
   return '<button type="button" data-pick="'+esc(k)+'" aria-pressed="'+(selected===k)+'">'+img+'<span>#'+esc(p.number)+'<small>'+esc(p.name)+'</small></span></button>';
  }).join('')+'</div>';
}
export function liveCredit(type,s,end,player,qb){
 const c={};
 if(!s.side&&qb&&['Complete','Incomplete'].includes(type))c.qb=qb;
 if(player&&type!=='Incomplete'){
  if(s.side){if(end!==100)c.tackle=player;}
  else if(type==='Run')c.runner=player;
  else if(!qb||identity(player)!==identity(qb))c.target=player;
 }
 return c;
}
export function bindLive(root,{roster,photos,readFace,log,state,qb}){
 const row=root.querySelector('.who46'),title=root.querySelector('.title46');
 let selected='',kind='';
 function show(type){
  kind=type;selected='';row.innerHTML='';
  const role=state.side?'tackle':type==='Run'?'runner':'target';
  title.textContent=type?(state.side?'Who tackled?':type==='Run'?'Who ran it?':'Who caught it?'):'What happened?';
  root.querySelector('.pass46').hidden=type!=='Complete';
  if(!type)return;
  const recent=[];
  for(let i=log.length-1;i>=0;i--){
   const key=log[i].credit?.[role];
   if(key&&state.history[i].before.side===state.side&&!recent.includes(key))recent.push(key);
  }
  const exclude=!state.side&&type==='Complete'?qb:null;
  row.innerHTML='<div class="picks46"><input aria-label="Find jersey" placeholder="Jersey #" type="text" inputmode="numeric" maxlength="3">'+playerStrip(roster,photos,role,selected,exclude,recent)+'</div>';
  const input=row.querySelector('input');
  input.oninput=()=>{
   input.value=input.value.replace(/[^0-9]/g,'');
   const number=input.value,matching=roster.filter(p=>p.number===number);
   selected=matching.length===1?keyOf(matching[0]):matching.length?'':number;
   if(exclude&&number===jersey(exclude))selected='';
   for(const b of row.querySelectorAll('button')){
    const key=b.dataset.pick;
    b.hidden=!!key&&!jersey(key).startsWith(number);
    b.setAttribute('aria-pressed',String(key===selected));
   }
   title.textContent=selected?'#'+number+' · Tap the end spot':number?'Select a different player':'Team only · Tap the end spot';
   row.querySelector('.strip46').scrollLeft=0;
  };
  if(readFace)for(const img of row.querySelectorAll('[data-live-face]')){
   const load=()=>readFace(img.dataset.liveFace).then(src=>{if(src&&img.isConnected){img.src=src;img.hidden=false;}});
   const watcher=new IntersectionObserver(([entry])=>{if(entry.isIntersecting||!img.isConnected){watcher.disconnect();if(img.isConnected)load();}},{root:row.querySelector('.strip46')});
   watcher.observe(img.parentElement);
  }
 }
 row.onclick=e=>{
  const el=e.target.closest('[data-pick]');if(!el)return;
  const input=row.querySelector('input');input.value='';input.oninput();
  selected=el.dataset.pick;
  for(const b of row.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===el));
  title.textContent=selected?'#'+jersey(selected)+' · Tap the end spot':'Team only · Tap the end spot';
 };
 return {show,credit:(type,end)=>liveCredit(type,state,end,type===kind?selected:'',qb)};
}
