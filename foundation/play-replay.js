import {escape as esc,field} from './play-field.js';
import {timeline,responsibility,rosterName,positionName} from './play-timing.js';

export function replay(play,unit,initial,roster=new Map()){
 const clock=timeline(play),panel=document.createElement('dialog');
 let frame,last,time=0,speed=1,loop=false,focus=initial,running=false,paths=true,both=true;
 panel.className='pb-studio pb-replay';
 panel.setAttribute('aria-label','Play walkthrough');
 panel.innerHTML=`<div class="pb-bar"><div><small>COACHSENSE / WALKTHROUGH</small><strong>${esc(play.name||'Untitled play')}</strong></div><button data-r="close">Back to play</button></div>
 <div class="pb-paper"><div class="pr-tools">
 <button data-r="run" class="pb-on">Play</button><button data-r="start">Reset</button>
 ${clock.snap?'<button data-r="snap">At snap</button>':''}
 <select aria-label="Playback speed"><option value=".25">¼ speed</option><option value=".5">½ speed</option><option selected value="1">1× speed</option><option value="1.5">1.5× speed</option></select>
 <button data-r="loop" aria-pressed="false">Loop</button><button data-r="paths" aria-pressed="true">Paths</button><button data-r="both" aria-pressed="true">Both sides</button></div>
 <div class="pr-layout"><div><div class="pb-pitch"><div class="pb-key"><b></b><strong></strong></div><svg viewBox="0 0 1000 620" aria-label="Animated play"></svg></div>
 <input type="range" aria-label="Play timeline" min="0" max="${clock.end}" value="0" step="any">
 <div class="pr-job"></div>
 <p>Timing illustrates the drawn assignments. Defenders follow their paths. They don’t react to the ball.</p></div>
 <div><div class="pb-units"><button data-r="o">Offense</button><button data-r="d">Defense</button></div><div class="pr-list"></div></div></div>
 <div>${esc(play.notes)}</div></div>`;
 const find=q=>panel.querySelector(q),btn=k=>find('[data-r="'+k+'"]');
 const svg=find('svg'),range=find('input');
 let markers=[];
 function position(){
  const points=clock.at(time);
  for(const el of markers){
   const [x,y]=points[+el.dataset.track];
   el.setAttribute('transform','translate('+x+' '+y+')');
  }
  range.value=time;
  find('.pb-key b').textContent=time>=clock.end?'Complete':time<clock.snap?'Pre-snap motion':time-clock.snap<.14?'Snap':'After snap';
  find('.pb-key strong').textContent=(time-clock.snap).toFixed(1)+' s from snap';
 }
 function render(){
  svg.innerHTML=field(play,unit,focus,both?'Both':'Solo',false);
  svg.classList.toggle('pr-no-paths',!paths);
  markers=svg.querySelectorAll('[data-track]');
  for(const [key,on] of Object.entries({o:!unit,d:!!unit,loop,paths,both}))btn(key).setAttribute('aria-pressed',on);
  const players=play.units[unit],v=players[focus];
  find('.pr-job').innerHTML='<strong>'+esc([positionName(players,v),rosterName(v,roster)].filter(Boolean).join(' · '))+' · '+esc(responsibility(v)||'Coach instructions')+'</strong><div>'+esc(v.note)+'</div>';
  const scroll=find('.pr-list').scrollTop;
  find('.pr-list').innerHTML=players.map((p,i)=>`<button data-focus="${i}" aria-pressed="${i===focus}"><b>${esc(positionName(players,p))}</b><div>${esc([rosterName(p,roster),responsibility(p)].filter(Boolean).join(' · '))}<div>${esc(p.note)}</div></div></button>`).join('');
  find('.pr-list').scrollTop=scroll;
  position();
 }
 function stop(){
  cancelAnimationFrame(frame);running=false;btn('run').textContent=time>=clock.end?'Replay':'Play';
 }
 function tick(now){
  time=Math.min(clock.end,time+Math.min(.1,(now-last)/1000)*speed);
  last=now;position();
  if(time>=clock.end){
   if(!loop)return stop();
   time=0;
  }
  frame=requestAnimationFrame(tick);
 }
 const close=()=>{stop();panel.close();panel.remove();};
 panel.oncancel=e=>{e.preventDefault();close();};
 range.oninput=()=>{time=Number(range.value);stop();position();};
 find('select').onchange=e=>{speed=Number(e.target.value);};
 function pick(i){unit=Math.floor(i/11);focus=i%11;render();}
 svg.onkeydown=e=>{
  const g=e.target.closest('[data-track]');
  if(g&&[' ','Enter'].includes(e.key)){e.preventDefault();pick(+g.dataset.track);find('[data-track="'+(unit*11+focus)+'"]').focus();}
 };
 panel.onclick=e=>{
  const marker=e.target.closest('[data-track]');
  if(marker)return pick(+marker.dataset.track);
  const el=e.target.closest('button');
  if(!el)return;
  if(el.dataset.focus!==undefined)return pick(unit*11+Number(el.dataset.focus));
  switch(el.dataset.r){
   case 'close':return close();
   case 'run':
    if(running)return stop();
    if(time>=clock.end)time=0;
    running=true;last=performance.now();btn('run').textContent='Pause';
    frame=requestAnimationFrame(tick);return;
   case 'snap':case 'start':time=el.dataset.r==='snap'?clock.snap:0;stop();position();return;
   case 'paths':paths=!paths;break;
   case 'loop':loop=!loop;break;
   case 'both':both=!both;break;
   case 'o':case 'd':unit=Number(el.dataset.r==='d');focus=unit?8:5;break;
  }
  render();
 };
 close.refreshRoster=()=>{if(panel.open)render();};
 document.body.append(panel);render();panel.showModal();
 return close;
}
