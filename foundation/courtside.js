import {coachView} from './coach-view.js';
import {rotationClock,rotation,duration,signed,tags} from './rotation.js';

const calls={call:['High ball screen','Horns','Transition','Post entry','Baseline out'],coverage:['Man','Switch','Drop','2–3 zone','Press']};
const difference=(a,b)=>[...a].filter(j=>!b.has(j)).map(j=>'#'+j).join(', ')||'—';

export function courtside({showFace,manual=[new Set(),new Set()],boardStore,add,tap,jersey,can,lead,gameSettings,playClock,crew,names,submit,render,note,panel,nav}){
 let side=0,base='',draft=null,state,timers=[],tick;
 const inputs=new Map();
 function field(parent,title,number=true){
  if(!inputs.has(title)){
   const el=number?jersey(parent,title):add(parent,'input');
   el.placeholder=title;el.setAttribute('aria-label',title);
   el.maxLength=number?3:40;
   inputs.set(title,el);
  }
  const el=inputs.get(title);parent.append(el);return el;
 }
 function time(node,read){timers.push(r=>node.textContent=read(r));}
 const strip=add(nav.parentNode,'div',null,'clock-strip');
 nav.after(strip);
 strip.hidden=true;
 const clock=add(strip,'strong');
 const controls=add(strip,'div',null,'device-tools');
 const start=tap(controls,'Start clock',()=>{
  const r=rotation(state.log);
  if(!r.left)return note('Set the clock or advance the period first.');
  submit('clock',{action:r.running?'pause':'start'});
 },'primary');
 const edit=add(gameSettings,'div',null,'device-tools');
 edit.hidden=!lead();add(edit,'b','Game clock');
 const input=field(edit,'mm:ss',false);
 const apply=action=>{
  const parts=/^(\d{1,2}):([0-5]\d)$/.exec(input.value.trim());
  const seconds=parts&&Number(parts[1])*60+Number(parts[2]);
  if(!parts||seconds>3600||(!seconds&&action==='length'))return note('Enter mm:ss up to 60:00. Period length must be positive.');
  if(!confirm('Pause and change '+(action==='length'?'this clock and future period lengths':'this clock only')+'? Logged minutes stay unchanged.'))return;
  submit('clock',{action,seconds});
 };
 tap(edit,'Set remaining',()=>apply('set'));
 tap(edit,'Set period length',()=>apply('length'));
 const shot=add(strip,'div',null,'shot-timer');
 const readout=add(shot,'strong');
 const tools=add(shot,'div',null,'device-tools');
 const reset=seconds=>submit('playClock',{action:'reset',seconds});
 const full=tap(tools,'Full reset',()=>reset(rotation(state.log).shotLength/1000),'primary');
 for(const seconds of [14,20])tap(tools,'Reset '+seconds,()=>reset(seconds));
 const hold=tap(tools,'Hold',()=>submit('playClock',{action:rotation(state.log).held?'resume':'hold'}));
 const settings=add(gameSettings,'div',null,'device-tools');
 settings.hidden=!can('playClock');add(settings,'b','Play clock');
 const seconds=field(settings,'Seconds');
 seconds.value='30';seconds.maxLength=2;
 function setShot(action){
  const n=Number(seconds.value);
  if(!/^\d{1,2}$/.test(seconds.value)||!n)return note('Enter 1–99 seconds.');
  submit('playClock',{action,seconds:n});
 }
 tap(settings,'Set now',()=>setShot('reset'));
 tap(settings,'Set full reset',()=>setShot('length'));
 function rotationView(parent,r,roster,final){
  const bar=add(parent,'div',null,'device-tools');
  names.forEach((name,i)=>tap(bar,name,()=>{if(!draft||confirm('Discard lineup changes?')){side=i;draft=null;render();}},side===i?'primary':''));
  const t=r.teams[side],floor=t.floor,team=state.teams[side],editable=can('sub')&&!final;
  const key=JSON.stringify([...floor].sort());
  if(draft&&base!==key){draft=null;note('Lineup changed. Review the new five before substituting.');}
  const selected=draft||floor;
  const labels=new Map((side?[]:roster).map(p=>[p.jersey,p.name]));
  const all=new Set([...labels.keys(),...t.players.keys(),...team.players.keys(),...manual[side]]);
  if(editable){
   const row=add(parent,'div',null,'swap-bar');
   add(row,'strong',selected.size+'/5 · '+(draft?'OUT '+difference(floor,selected)+'   /   IN '+difference(selected,floor):'Tap players to select your five'));
   const actions=add(row,'div',null,'device-tools');
   tap(actions,'Clear five',()=>{base=key;draft=new Set();render();});
   tap(actions,'Reset',()=>{draft=null;render();});
   tap(actions,'Confirm five',()=>{
    const five=[...selected];draft=null;submit('sub',{five,side});
   },'primary').disabled=!draft||selected.size!==5||[...selected].every(j=>floor.has(j))&&floor.size===5;
  }
  for(const on of [true,false]){
   add(parent,'h3',(on?'On court':'Bench')+(draft?' · preview':''));
   const grid=add(parent,'div',null,'five-grid');
   for(const j of all){
    if(selected.has(j)!==on)continue;
    const pf=team.players.get(j)?.foul||0;
    const card=add(grid,editable?'button':'div',null,'athlete'+(on?' playing':'')+(pf>=3?' caution':''));
    if(!side)showFace?.(card,j);
    add(card,'strong','#'+j+' '+(labels.get(j)||''));
    time(add(card,'small'),x=>{
     const p=x.teams[side].players.get(j);
     return duration(p?.ms||0)+' MIN · '+pf+' PF'+(pf>=3?' ⚠':'')+' · '+signed(p?.net||0)+(p?.since!=null?' / Rest '+duration(x.elapsed-p.since):'');
    });
    if(editable)card.onclick=()=>{
     if(!on&&selected.size>=5)return note('Tap a player on court to take them out first.');
     base=key;draft=new Set(selected);if(on)draft.delete(j);else draft.add(j);
     note('');render();
    };
   }
   if(!grid.children.length)add(grid,'small',on?'Choose five starters':'No players available');
  }
  if(editable){
   const row=add(parent,'div',null,'device-tools'),number=field(row,'Add jersey');
   tap(row,'Add to bench',()=>{
    if(!/^\d{1,3}$/.test(number.value)||all.has(number.value))return note('Enter a new jersey number.');
    manual[side].add(number.value);number.value='';render();
   });
   add(parent,'small','Manual jerseys stay on this device until played. Rest counts running clock only. ± requires a complete five.');
  }
 }
 function scouting(parent){
  add(parent,'p','Tag one outcome per possession. These observations never change the scoreboard.');
  for(const [kind,title] of Object.entries(tags)){
   if(!can(kind))continue;
   const card=add(parent,'div',null,'court-panel');
   add(card,'h3',title+' · '+(kind==='call'?'points scored':'points allowed'));
   const row=add(card,'div',null,'device-tools');
   const match=kind==='matchup';
   const name=field(row,match?'Defender #':title+' · custom',match);
   const rival=match?field(row,'Opponent #'):null;
   if(!match)for(const call of calls[kind])tap(row,call,()=>{name.value=call;});
   const scores=add(card,'div',null,'stat-actions');
   for(let points=0;points<=4;points++)tap(scores,points+' pts',()=>{
    if(match&&![name,rival].every(el=>/^\d{1,3}$/.test(el.value)))return note('Enter both jersey numbers.');
    if(!name.value.trim())return note('Choose or type a name first.');
    submit(kind,{points,side:kind==='call'?0:1,...(match?{player:name.value,rival:rival.value}:{label:name.value.trim()})});
   });
  }
 }
 const coach=coachView({boardStore,add,tap,names,crew,lead,submit,render});
 function draw(parent,tab,next,roster,final){
  strip.hidden=false;state=next;timers=[];
  shot.hidden=!playClock||final;
  tools.hidden=!can('playClock')||final;
  controls.hidden=!lead()||final;
  const read=rotationClock(state.log),r=read(Date.now());
  if(tab==='Rotation')rotationView(parent,r,roster,final);
  if(tab==='Tactics'&&!final)scouting(parent);
  if(tab==='Coach')coach(parent,state,r,roster,final,time);
  const update=x=>{
   clock.textContent=duration(Math.ceil(x.left/1000)*1000)+' · '+(x.running?'LIVE':x.left?'PAUSED':'END');
   const remaining=Math.ceil(x.shotLeft/1000);
   readout.textContent='SHOT  '+remaining+(remaining===0?' · EXPIRED':x.held?' · HOLD':x.running?'':' · PAUSED');
   readout.classList.toggle('urgent',remaining<=5);
   full.textContent='Reset '+x.shotLength/1000+'s';
   hold.textContent=x.held?'Resume shot clock':'Hold';
   start.textContent=x.running?'Pause clock':'Start clock';
   timers.forEach(fn=>fn(x));
  };
  update(r);
  clearInterval(tick);
  if(r.running&&!final)tick=setInterval(()=>{
   const x=read(Date.now());update(x);if(!x.running)clearInterval(tick);
  },500);
  return fn=>{timers.push(fn);fn(r);};
 }
 panel.addEventListener('close',()=>clearInterval(tick));
 return draw;
}
