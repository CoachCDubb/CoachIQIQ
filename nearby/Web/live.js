import {draggable} from './drag.js';
import {court,shotPoint,shotValue} from '../../offline-app/src/court.js';
import {ball,measures,defaults,remaining,shotTimer} from './gameday.js';

export function gameDay({owns,photos,leadRoster,add,button,row,sheet,change,record,current}){
 function image(root,src){
  if(typeof src==='string'&&/^data:image\/png;base64,[a-zA-Z0-9+/]+=*$/.test(src)){
   const img=add(root,'img');img.alt='';img.src=src;return true;
  }
 }
 function jersey(btn,station,n){
  const info=leadRoster()?.roster?.find(p=>p.jersey===n);
  const hasPhoto=image(btn,leadRoster()?.faces?.[n]||photos()[n]);
  if(!info&&!hasPhoto)return;
  btn.setAttribute('aria-label','#'+n);
  if(info)add(btn,'small',info.name);
 }
 function clockSettings(root,g){
  const details=add(root,'details',null,'splits35');
  add(details,'summary',g.clock?'Shot clock · '+g.clock.length+' seconds':'Shot clock · Off');
  add(details,'p','Optional timer for both iPads. Set both iPads to automatic time. Zero never adds a turnover.');
  const bar=row(details),input=add(bar,'input');
  input.type='number';input.min=1;input.max=99;input.value=g.clock?.length||30;
  input.setAttribute('aria-label','Shot clock seconds');
  button(bar,'Set shot clock',async()=>{
   const clock=shotTimer(Number(input.value));
   root.close();await change(g,{clock});
  });
  if(g.clock)button(bar,'Turn off clock',async()=>{root.close();await change(g,{clock:null});});
 }
 function timer(root,g,lead){
  const c=g.clock,display=add(root,'div',null,'timer35');
  add(display,'small','Shot clock');
  const value=add(display,'strong');
  const run=lead&&button(display,'Start',()=>{
   const left=remaining(c);
   const clock=c.until&&left?{...c,until:null,left}:{...c,until:Date.now()+1000*(left||c.length)};
   return change(g,{clock});
  });
  if(lead)button(display,'Reset',()=>change(g,{clock:shotTimer(c.length)}));
  function tick(){
   const left=remaining(c);
   value.textContent=left;
   display.classList.toggle('low',left<=5);
   if(run)run.textContent=c.until&&left?'Pause':'Start';
  }
  tick();
  if(c.until&&remaining(c)>0){
   const id=setInterval(()=>{if(!display.isConnected)return clearInterval(id);tick();if(!remaining(c))clearInterval(id);},250);
  }
 }
 function score(root,station,state){
  const g=station.game,lead=station.role==='lead',box=row(root,'score arena');
  if(/^#[a-f0-9]{6}$/i.test(g.color))box.style.setProperty('--school',g.color);
  const names=[g.team,g.opponent];
  for(const i of [0,1]){
   if(i){
    const center=add(box,'div',null,'center');
    add(center,'b',g.final?'FINAL':'Period '+g.period);
    add(center,'small','Possession arrow');
    const arrows=row(center,'arrows');
    names.forEach((name,k)=>{
     const b=button(arrows,'➜',()=>change(g,{arrow:g.arrow===k?null:k}));
     b.setAttribute('aria-label','Possession arrow for '+name);
     b.setAttribute('aria-pressed',String(g.arrow===k));
     b.disabled=!lead||g.final;
    });
   }
   const team=row(box,'team');
   const mark=add(team,'div',null,'crest');
   if(image(mark,station.binding?.logos?.[i]))mark.classList.add('has-logo');else mark.textContent=names[i].slice(0,2).toUpperCase();
   const details=add(team,'div',null,'team-name');
   add(details,'span',names[i]);
   add(details,'small','Fouls '+(state.teams[i].fouls[g.period]||0));
   add(team,'strong',state.teams[i].total.pts);
  }
  if(g.final)return;
  const live=ball(g),strip=row(root,'phase '+(live.side===null?'tip':live.side?'defense':'offense'));
  const title=add(strip,'div');
  add(title,'small',g.team);
  add(title,'strong',live.side===null?'Who has the ball?':live.side?'DEFENSE':'OFFENSE');
  if(g.clock)timer(strip,g,lead);
  if(lead){
   if(live.side===null)names.forEach((name,side)=>button(strip,side?'Defense':'Offense',()=>change(g,{ball:{key:live.key,side}})));
   else button(strip,'Switch sides',()=>change(g,{ball:{key:live.key,side:1-live.side}}));
  }else add(strip,'span',live.side===null?'Lead sets possession':'Lead controls possession');
 }

 function chart(g,team,player,target,station,initial){
  const d=sheet(target?'Add location · '+(target.made?'Made ':'Missed ')+target.value+' PT':'Record a shot');
  d.classList.add('chart35');
  let selected=null,shooter=player;
  function draw(){
   const who=add(d,'p');
   function hint(){who.textContent=(team?g.opponent:g.team)+' · '+(shooter?'#'+shooter:'Team only')+' · Tap a spot or drag a jersey to it.';}
   hint();
   const drag=[];
   if(!target&&station){
    const floor=g.events.findLast(e=>!e.void&&e.kind==='sub')?.five;
    const numbers=team?[...new Set(g.events.filter(e=>!e.void&&e.side&&e.player).map(e=>e.player))]:floor||g.roster;
    const picks=row(d,'row jerseys');
    for(const n of new Set(['',...numbers,player])){
     const pick=button(picks,n?'#'+n:'Team only',()=>{
      shooter=n;hint();paint();surface.append(dot);
      for(const el of picks.children)el.setAttribute('aria-pressed',String(el===pick));
     });
     pick.setAttribute('aria-pressed',String(n===shooter));
     if(n&&!team)jersey(pick,station,n);
     if(n)drag.push([pick,n]);
    }
   }
   function paint(){
   const shots=g.events.filter(e=>!e.void&&e.side===team&&e.kind==='fg'&&(!shooter||shooter===e.player));
   const dots=shots.filter(e=>e.spot).map(e=>({spot:e.spot,type:e.made?'made':'miss'}));
   surface.innerHTML=court(dots);
   }
   const surface=add(d,'div',null,'map35');
   paint();
   const bar=row(d);
   button(bar,'Close',()=>d.close());
   surface.classList.add('pick');
   const dot=add(surface,'i');
   const choices=target?[target.made]:[true,false];
   const outcomes=choices.map(made=>{
    const btn=button(bar,made?'Make':'Miss',async()=>{
     if(!selected||!d.open)return;
     if(target){d.close();await record({kind:'spot',shot:target.id,spot:selected},g);return;}
     if(current()?.id!==g.id||ball(current()).key!==ball(g).key||ball(current()).side!==ball(g).side){d.close();throw Error('The game changed. Check the shot before recording it.');}
     d.close();await record({kind:'fg',made,value:shotValue(selected),spot:selected,side:team,player:shooter},g);
    },made?'make':'miss');
    btn.disabled=true;return btn;
   });
   for(const [pick,n] of drag)draggable(pick,surface,spot=>{
    shooter=n;hint();paint();surface.append(dot);
    for(const child of pick.parentElement.children)child.setAttribute('aria-pressed',String(child===pick));
    mark(spot);
   });
   function locate(e){
    const p=shotPoint(surface.getBoundingClientRect(),e.clientX,e.clientY);
    mark(p);
   }
   function mark(p){
    selected={x:Math.max(0,Math.min(500,p.x)),y:Math.max(0,Math.min(420,p.y))};
    dot.style.cssText='display:block;left:'+selected.x/5+'%;top:'+selected.y/4.2+'%';
    outcomes.forEach((btn,i)=>{btn.disabled=false;btn.textContent=target?'Save location':(choices[i]?'Make ':'Miss ')+shotValue(selected)+' PT';});
   }
   if(initial)mark(initial);
   surface.onpointercancel=()=>{selected=null;dot.style.display='none';for(const b of outcomes)b.disabled=true;};
   surface.onpointerdown=e=>{if(e.isPrimary){surface.setPointerCapture(e.pointerId);locate(e);}};
   surface.onpointermove=surface.onpointerup=e=>{if(surface.hasPointerCapture(e.pointerId))locate(e);};
  }
  draw();
 }
 function coach(root,g,state,lead){
  const cards=g.cards||defaults,goals=g.goals||{};
  const tools=row(root,'board-tools');
  add(tools,'strong','Coach Board');
  if(lead&&!g.final)button(tools,'Stat targets',()=>{
   const d=sheet('Coach Board');
   add(d,'p','Choose game totals to show. Add an optional target for '+g.team+'. Every connected iPad sees the board.');
   const settings=Object.entries(measures).map(([key,[title,,limit]])=>{
    const line=row(d,'target35'),label=add(line,'label');
    const check=add(label,'input');check.type='checkbox';check.checked=cards.includes(key);
    add(label,'span',title);
    const field=add(line,'input');field.type='number';field.min=0;field.max=199;field.placeholder=limit?'At most':'At least';
    field.setAttribute('aria-label',title+' '+field.placeholder);field.value=goals[key]??'';
    field.oninput=()=>{if(field.value)check.checked=true;};
    return {key,check,field};
   });
   const actions=row(d);button(actions,'Cancel',()=>d.close());
   button(actions,'Save board',async()=>{
    const cards=[],goals={};
    for(const {key,check,field} of settings){
     if(!check.checked)continue;
     if(!field.reportValidity())return;
     cards.push(key);if(field.value!=='')goals[key]=Number(field.value);
    }
    d.close();await change(g,{cards,goals});
   },'primary');
  });
  if(!g.cards&&!Object.keys(goals).length)return;
  const grid=row(root,'cards35');
  for(const key of cards){
   const [title,read,limit]=measures[key], [us,them]=state.teams.map(t=>read(t.total)),target=goals[key];
   const tile=add(grid,'div');
   add(tile,'small',title+' · Game');
   add(tile,'strong','Us '+us+'   ·   Them '+them);
   if(target!=null){
    const met=limit?us<=target:us>=target;
    tile.className=met?'on':'watch';
    add(tile,'span',(limit?'At most ':'At least ')+target+' · '+(met?(limit?'Within limit':'Reached'):limit?(us-target)+' over':(target-us)+' to go'));
   }
  }
 }
 // Offer credit only. A basket can be unassisted and a turnover need not
 // be a steal. A newer play or a waiting request cancels the shortcut.
 function followUp(root,station,state){
  const g=station.game,last=state.log.find(e=>!e.void);
  if(!last||station.pending.length||g.final)return;
  const kind=last.kind==='fg'?(last.made?'ast':'blk'):last.kind==='to'?'stl':null;
  if(!kind||!owns(kind))return;
  const side=kind==='ast'?last.side:1-last.side;
  const label={ast:'Assist',stl:'Steal',blk:'Block'}[kind];
  const team=side?g.opponent:g.team;
  button(root,'+ '+label,()=>{
   const d=sheet(label+' · '+team);
   add(d,'p','Only add this if it happened on the last play.');
   const list=row(d,'row jerseys');
   const choices=side?[...new Set(g.events.filter(e=>!e.void&&e.side&&e.player).map(e=>e.player))]:
    state.teams[0].five.size?[...state.teams[0].five]:g.roster;
   async function credit(player){
    if(current()!==g||!d.open){d.close();throw Error('The game changed. Review the last play.');}
    d.close();await record({kind,side,player},g);
   }
   for(const n of choices){
    if(kind==='ast'&&n===last.player)continue;
    const pick=button(list,'#'+n,()=>credit(n));
    if(!side)jersey(pick,station,n);
   }
   const bar=row(d);
   button(bar,'Cancel',()=>d.close());
   button(bar,'Team only',()=>credit(''));
  },'extra35');
 }
 return {image,score,chart,jersey,coach,followUp,clockSettings};
}
