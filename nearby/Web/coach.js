import {grid,tools,editBoard} from '../../offline-app/dist/board-ui.js';
import {clean,delivery} from '../../offline-app/dist/boards.js';
import {details,comparison} from '../../offline-app/dist/alerts.js';
import {manual,publicGoals} from '../../foundation/objectives.js';
import {labels,tag,outcome,activeTag} from './notes.js';
import {graded,goalLine,insight} from './possessions.js';
import {ball} from './gameday.js';

export function coaching({row,button,add,field,sheet,change,job,id,current,season,refresh}){
 let mode='live',gameId,cache,handled=new Map(),shown=new Set();
 function read(g,goals,view='live'){
  if(gameId!==g.id){gameId=g.id;mode='live';handled.clear();shown.clear();cache=null;}
  if(cache?.game!==g||cache.view!==view||cache.goals!==goals)cache={game:g,goals,view,result:insight(g,view,goals)};
  return cache.result;
 }
 function save(g,note){
  return change(g,{notes:[...g.notes||[],{id:id(),period:g.period,at:g.events.length,...note}]});
 }
 function remove(g,n){
  return change(g,{notes:g.notes.map(x=>x===n?{...x,void:true}:x)});
 }
 function shortcuts(root,g){
  button(root,'Tracking buttons',()=>{
   const d=sheet('Tracking buttons');
   add(d,'p','Pin up to six possession tags for each side. Tap a pinned tag on Entry to add or remove it before the next shot or turnover.');
   const draft=(g.shortcuts||[[],[]]).map(list=>new Set(list));
   for(const [i,name] of ['Offense','Defense'].entries()){
    add(d,'h3',name);
    const group=row(d),warn=add(d,'small');
    const custom=field(d,'Custom '+name.toLowerCase()+' tag');custom.maxLength=40;
    function draw(){
     group.replaceChildren();
     for(const label of new Set([...labels,...draft[i]])){
      const b=button(group,label,()=>{
       if(draft[i].has(label))draft[i].delete(label);
       else if(draft[i].size<6)draft[i].add(label);
       else {warn.textContent='Unpin a tag first.';return;}
       draw();
      });
      b.setAttribute('aria-pressed',String(draft[i].has(label)));
     }
     warn.textContent=draft[i].size+' of 6 pinned';
    }
    button(row(d),'Pin '+name.toLowerCase()+' tag',()=>{
     if(!custom.value.trim())return;
     if(draft[i].size>=6){warn.textContent='Unpin a tag first.';return;}
     draft[i].add(custom.value.trim());custom.value='';draw();
    });
    draw();
   }
   button(row(d),'Save tracking buttons',async()=>{
    d.close();await change(g,{shortcuts:draft.map(group=>[...group])});
   },'primary');
   button(row(d),'Cancel',()=>d.close());
  });
 }
 function tags(root,g){
  const last=g.events.findLast(e=>!e.void&&e.period===g.period&&outcome(e));
  const side=ball(g).side;
  const bar=row(root,'row tag37');
  const queued=g.pendingTags||[];
  button(bar,queued.length?'Next · '+queued.map(t=>t.label).join(' / '):'Tag possession',()=>{
   const d=sheet('Possession tags');
   let prior=side==null&&!!last;
   function draw(){
    while(d.children.length>1)d.lastChild.remove();
    const tabs=row(d);
    if(side!=null)button(tabs,'Next · '+(side?g.opponent:g.team),()=>{prior=false;draw();}).setAttribute('aria-pressed',String(!prior));
    if(last)button(tabs,'Last · '+(last.side?g.opponent:g.team)+(last.player?' #'+last.player:''),()=>{prior=true;draw();}).setAttribute('aria-pressed',String(prior));
    if(!last&&side==null){add(d,'p','Choose Offense or Defense first.');button(row(d),'Close',()=>d.close());return;}
    const selected=prior?(g.notes||[]).filter(n=>n.kind==='tag'&&n.play===last.id&&activeTag(n,last)):queued;
    let names=new Set(selected.map(n=>n.label));
    add(d,'p',prior?'Update the last shot, free throw or turnover. The score stays the same.':'These tags attach to the next shot, free throw or turnover by this team. Up to six tags.');
    const list=row(d),err=add(d,'p');
    function choice(name){
     const b=button(list,name,()=>{
      if(names.has(name))names.delete(name);
      else if(names.size<6)names.add(name);
      else{err.textContent='Remove a tag to make room.';return;}
      err.textContent='';b.setAttribute('aria-pressed',String(names.has(name)));
     });
     b.setAttribute('aria-pressed',String(names.has(name)));
    }
    const all=new Set([...labels,...names,...(g.notes||[]).filter(n=>n.kind==='tag'&&!n.void).map(n=>n.label).slice(-20)]);
    all.forEach(choice);
    add(d,'small','Use the stat buttons for paint touches, rebounds and deflections. Tags are visible to the crew.');
    const input=field(d,'Custom play or coverage');input.maxLength=40;
    const actions=row(d);
    button(actions,'Cancel',()=>d.close());
    button(actions,'Save tags',async()=>{
     if(input.value.trim())names.add(input.value.trim());
     if(names.size>6){err.textContent='Choose up to six tags.';return;}
     d.close();
     if(!prior)return change(g,{pendingTags:[...names].map(label=>({side,label,id:id()}))});
     const notes=(g.notes||[]).map(n=>selected.includes(n)&&!names.has(n.label)?{...n,void:true}:n);
     for(const label of names)if(!selected.some(n=>n.label===label))notes.push(tag(last,label,id()));
     await change(g,{notes});
    },'primary');
   }
   draw();
  });

  if(side!=null&&g.shortcuts?.[side]?.length){
   const pinned=row(root,'row pinned38');
   for(const label of g.shortcuts[side]){
    const active=queued.some(t=>t.label===label&&t.side===side);
    button(pinned,label,()=>{
     if(!active&&queued.length>=6)throw Error('Remove a pending tag first.');
     return change(g,{pendingTags:active?queued.filter(t=>t.label!==label):[...queued,{label,side,id:id()}]});
    }).setAttribute('aria-pressed',String(active));
   }
  }
  if(queued.length)button(bar,'Clear tags',()=>change(g,{pendingTags:[]}));
 }
 function objectives(root,g,goals){
  const list=graded(g,goals);
  if(!list.length)return;
  const section=add(root,'div',null,'goals37');
  add(section,'h3','Game objectives');
  for(const [index,o] of list.entries()){
   add(section,'p',goalLine(o));
   if(!manual(o)||g.final)continue;
   const actions=row(section);
   for(const answer of ['Yes','No','N/A'])button(actions,answer,()=>save(g,{kind:'grade',index,answer}),answer==='Yes'?'make':'');
   const last=g.notes?.findLast(n=>!n.void&&n.kind==='grade'&&n.index===index);
   if(last)button(actions,'Undo '+last.answer,()=>remove(g,last));
  }
 }
 function notices(g,goals){
  const {alerts,config,source}=read(g,goals);
  return alerts.filter(h=>!handled.has(h.key)).map(h=>({h,text:[h.title,...details(source,h)].join(' · '),popup:delivery(config,h,source)==='popup'}));
 }
 function notify(root,g,goals){
  const items=notices(g,goals);
  const next=items.find(x=>x.popup&&!shown.has(x.h.key));
  if(!next)return;
  shown.add(next.h.key);
  const banner=add(root,'div',next.h.title,'notice');
  banner.setAttribute('role','status');setTimeout(()=>banner.remove(),6500);
 }
 function inbox(d,g,goals){
  const items=notices(g,goals),source=read(g,goals).source;
  if(!items.length)add(d,'p','No new alerts.');
  for(const {h,text} of items){
   add(d,'p',text);
   const bar=row(d);
   for(const name of ['Addressed','Dismiss'])button(bar,name,()=>{
    handled.set(h.key,{...h,at:source.possessions.length,addressed:name==='Addressed'});
    bar.previousElementSibling.remove();bar.remove();
   });
  }
 }
 function board(root,station,lead){
  const g=station.game,goals=station.binding?.brief?.goals||g.localGoals;
  if(g.id!==gameId)read(g,goals);
  const {data,config,flags,source}=read(g,goals,mode);
  const can=lead&&!g.final;
  const bar=add(root,'div');
  bar.innerHTML=tools(mode,can);
  const cards=add(root,'div');
  cards.innerHTML=grid(config[mode],data,flags);
  for(const b of bar.querySelectorAll('[data-board-view]'))b.onclick=()=>{
   mode=b.dataset.boardView;refresh();
  };
  if(can){
   bar.querySelector('[data-board-edit]').onclick=()=>{
    editBoard({game:true,remote:true,canPublish:false,overridden:()=>!!g.layout,
     read:()=>clean(g.layout),save:(value,where)=>job(async()=>{
      const now=current();
      if(now?.id!==g.id||now.final)throw Error('Game closed.');
      await change(now,{layout:clean(where==='inherit'?station.binding?.layout:value)});
     },true)},{view:mode});
    const d=document.querySelector('dialog.cb-editor');
    const relabel=()=>{
     d.querySelector('.cb-bar:last-child b').textContent='This game · All iPads';
     const hint=d.querySelector('.cb-editor .cb-desc');
     if(hint?.textContent.startsWith('Single tracker'))hint.textContent='Highlight marks matching cards and the Alerts list. Pop-up adds a brief notice. Off silences the rule.';
    };
    relabel();d.addEventListener('click',relabel);
    d.addEventListener('click',e=>{
     if(e.target!==d)return;
     const r=d.getBoundingClientRect();
     if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.onBackdrop();
    });
   };
  }
  const actions=row(root);
  button(actions,'View alerts',()=>{
   const d=sheet('Alerts');inbox(d,g,goals);
   button(row(d),'Close',()=>d.close());
  });
  if(can){
   button(actions,'Mark timeout',()=>save(g,{kind:'timeout'}));
   if(!station.binding&&(g.localGoals?.length||0)<12)button(actions,'Add objective',()=>{
    const d=sheet('Manual objective'),title=field(d,'What are you tracking?'),target=field(d,'Target','5',true);
    title.maxLength=100;
    const select=add(d,'select');select.setAttribute('aria-label','Metric');
    for(const m of ['Coach tracked','Execution %','Best streak'])add(select,'option',m);
    const err=add(d,'p');
    button(row(d),'Add goal',async()=>{
     const localGoals=publicGoals([{label:title.value,metric:select.value,target:Number(target.value),direction:'At least'}]);
     if(!localGoals.length||!target.value||Number(target.value)<0){err.textContent='Enter a name and whole-number target.';return;}
     d.close();await change(g,{localGoals:[...g.localGoals||[],...localGoals]});
    });
   });
  }
  if(station.binding)button(actions,'Season reports',()=>season(station));
  if(lead)objectives(root,g,goals);
  if(station.binding&&!g.coaching)add(root,'small','This earlier game keeps tags and grades on the iPads only.');
  for(const h of handled.values())if(h.addressed&&config.follow!==false){
   const result=comparison(source,h);
   if(result?.n===5)add(root,'p',result.label+' · Before '+result.a+' · After '+result.b);
  }
 }
 return {shortcuts,board,tags,notices,inbox,notify};
}
