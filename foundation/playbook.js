import {replay} from './play-replay.js';
import {printBook} from './play-paper.js';
import {metadata,timings,installs,rosterName,positionName} from './play-timing.js';
import {escape as esc,field,legend} from './play-field.js';
import {formationTemplate,applyFormation,formationKey,fresh,formations,fronts,lineup,offense,coverage,lineCalls,protection,concepts,schemes,tools,kinds,move,mirror,preset,assign,clamp} from './play-design.js';

const button=(key,text,selected=false,off=false)=>`<button type="button" data-pb="${esc(key)}" ${selected?'class="pb-on"':''} ${off?'disabled':''}>${esc(text)}</button>`;
const select=(key,title,list,value='')=>`<label>${title}<select data-choose="${key}">${value?'':'<option value="">Choose…</option>'}${list.map(n=>`<option ${n===value?'selected':''}>${esc(n)}</option>`).join('')}</select></label>`;
const clone=p=>JSON.parse(JSON.stringify(p));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

export function library(team,edit,owner,save){
 const host=document.createElement('div');
 host.className='pb-library';
 let templates=[],rows=[],message='Loading plays…',ready=false,editor,search='',found=[];
 const roster=new Map();
 const filters={unit:'',folder:'',install:'',situation:''},picked=new Set();
 const values=(p,key)=>key==='unit'?[p.unit||'Offense']:key==='install'?installs(p):[p[key]||''];
 function filterList(key,title){
  const choices=[...new Set(rows.flatMap(r=>values(r.play,key)).filter(Boolean))].sort();
  if(ready&&!choices.includes(filters[key]))filters[key]='';
  return `<select aria-label="${title}" data-filter="${key}"><option value="">All ${title.toLowerCase()}</option>
   ${choices.map(v=>`<option ${filters[key]===v?'selected':''}>${esc(v)}</option>`).join('')}</select>`;
 }
 function cards(){
  const list=host.querySelector('.pb-cards');
  found=rows.filter(({play:p})=>Object.entries(filters).every(([k,v])=>!v||values(p,k).includes(v))&&
   [p.name,p.formation,p.front,p.concept,p.scheme,p.notes,...Object.keys(metadata).map(k=>p[k]),...p.units.flat().map(v=>[v.job,v.note,rosterName(v,roster)].join(' '))]
    .join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  list.innerHTML=found.map(({id,play:p})=>`<div class="pb-card"><button data-book="${esc(id)}">
   <small>${esc([p.unit||'Offense',p.folder,p.situation].filter(Boolean).join(' · '))}</small>
   <strong>${esc([p.code,p.name].filter(Boolean).join(' · '))}</strong>
   <div>${esc(p.formation)} · ${esc(p.front)}</div>
   <div>${esc([p.personnel,p.install].filter(Boolean).join(' · '))}</div></button>
   <div class="pb-actions"><button data-watch="${esc(id)}">▶ Watch</button>
   <label><input type="checkbox" data-pick="${esc(id)}" ${picked.has(id)?'checked':''}> Include</label></div></div>`).join('')||
   (ready?(rows.length?'No matching plays.':edit?'Start with a sample, then change the formation or tap any player.':'Your coaches haven’t saved a play yet.'):'');
  buttons();
 }
 function buttons(){
  host.querySelector('.pb-batch').innerHTML=ready&&rows.length?
   button('sheet',picked.size?'Print selected ('+picked.size+')':'Print visible ('+found.length+')',true,!picked.size&&!found.length)+
   (picked.size?button('unpick','Clear selection'):'')+button('all','Include visible',false,!found.length)+button('reset','Reset filters'):'';
 }
 function render(root){
  if(root)root.replaceChildren(host);
  const focus=host.querySelector('input')===document.activeElement;
  const expanded=host.querySelector('.pb-sets')?.open;
  host.innerHTML=`<div class="pb-intro"><div><small>${esc(team)} · PLAYBOOK</small><h3>${rows.length} saved ${rows.length===1?'play':'plays'}</h3></div>
  ${edit&&ready?button('newSet','+ Formation')+button('new','+ Design play',true):''}</div>
  ${templates.length?`<details class="pb-sets" ${expanded?'open':''}><summary>Offensive formations · ${templates.length}</summary>
  <div>${templates.map(({id,play:t})=>`<section><strong>${esc(t.name)}</strong>
  <svg viewBox="0 0 1000 620" aria-hidden="true"><path stroke="#68cbff" stroke-width="5" d="M0 414H1000"/>
  ${t.positions.map(p=>'<circle cx="'+p.x+'" cy="'+p.y+'" r="22" fill="#9bf1d1"/>').join('')}</svg>
  <button data-set="${esc(id)}">${edit?'Edit':'View'}</button>
  ${edit?'<button data-use="'+esc(id)+'">Design play</button>':''}</section>`).join('')}</div></details>`:''}
  <p role="status">${esc(message||(!edit?'View only · Ask the head coach for game plan editing access.':''))}</p>
  ${rows.length||search?'<input type="search" aria-label="Search plays" placeholder="Search names, calls, notes or assignments" value="'+esc(search)+'"><div class="pb-filters">'+
   filterList('unit','Sides')+filterList('folder','Folders')+filterList('install','Installs')+filterList('situation','Situations')+'</div>':''}
  <div class="pb-batch"></div><div class="pb-cards"></div>`;
  cards();
  if(focus)host.querySelector('input')?.focus();
 }
 host.oninput=e=>{if(e.target.type==='search'){search=e.target.value;cards();}};
 host.onchange=e=>{
  const {pick,filter}=e.target.dataset;
  if(pick){if(e.target.checked)picked.add(pick);else picked.delete(pick);buttons();}
  if(filter){filters[filter]=e.target.value;cards();}
 };
 host.onclick=e=>{
  const b=e.target.closest('button');
  if(!b||!ready)return;
  const {pb,watch,book}=b.dataset;
  if(pb==='reset'){search='';for(const k in filters)filters[k]='';return render();}
  if(pb==='unpick'){picked.clear();return cards();}
  if(pb==='all'){found.forEach(r=>picked.add(r.id));return cards();}
  if(pb==='sheet'){
   const selected=picked.size?rows.filter(r=>picked.has(r.id)):found;
   if(selected.length)editor=printBook(team,selected.map(r=>r.play),roster);
   return;
  }
  const template=templates.find(t=>t.id===(b.dataset.set||b.dataset.use));
  const config={team,edit,owner,save,roster,templates:templates.map(t=>t.play),options:rows.map(r=>r.play)};
  if((pb==='newSet'&&edit)||template){
   const use=edit&&!!b.dataset.use;
   editor=designer({...config,building:!use,row:use?null:template,initial:template?.play});return;
  }
  const row=rows.find(r=>r.id===(watch||book));
  if(watch&&row){editor=replay(row.play,Number(row.play.unit==='Defense'),row.play.unit==='Defense'?8:5,roster);return;}
  if(row||pb==='new'&&edit)editor=designer({...config,row});
 };
 return {render,roster(players){
  roster.clear();
  for(const p of players){
   if(typeof p?.id==='string'&&p.id&&typeof p.name==='string')
    roster.set(p.id,(p.number?'#'+p.number+' ':'')+p.name);
  }
  editor?.refreshRoster?.();
  if(search&&host.querySelector(".pb-cards"))cards();
 },update(items,msg='',online=false){
  const byName=(a,b)=>a.play.name.localeCompare(b.play.name);
  templates=items.filter(t=>t.play.template).sort(byName);
  rows=items.filter(t=>!t.play.template).sort(byName);
  if(online)for(const id of picked)if(!rows.some(r=>r.id===id))picked.delete(id);
  message=msg;ready=online;render();
 },close(){editor?.();host.remove();}};
}

export function designer({team,row,edit,owner,save,roster=new Map(),options=[],templates=[],building=false,initial}){
 const panel=document.createElement('dialog');
 panel.className='pb-studio';panel.setAttribute('aria-label','Football play designer');
 let play=clone(building?fresh():row?.play||fresh());
 if(building){
  play.name=initial?.name||'';play.units[0]=lineup(0,play.formation);play.concept='Blank';
 }
 if(initial)applyFormation(play,initial);
 let original=clone(play),side=0,index=5,mode=building?'Solo':'Alignment',draw='',drag,busy=false;
 let stopReplay;
 if(play.unit==='Defense'){side=1;index=8;}
 const past=[],future=[];
 const player=()=>play.units[side][index];
 const dirty=()=>!same(play,original);
 const find=s=>panel.querySelector(s);
 const status=t=>{
  find('[role=status]').textContent=t==='Unsaved changes'?'':t;
  find('.pb-bar strong').textContent=building?'Offensive formation':dirty()?'Unsaved play':'Play designer';
 };
 const warn=e=>{if(dirty()||busy){e.preventDefault();e.returnValue=true;}};
 const close=()=>{stopReplay?.();window.removeEventListener('beforeunload',warn);panel.close();panel.remove();};
 const leave=()=>{if(!busy&&(!dirty()||confirm('Discard the unsaved changes to this play?')))close();};
 window.addEventListener('beforeunload',warn);
 panel.oncancel=e=>{e.preventDefault();leave();};
 panel.innerHTML=`<div class="pb-bar"><div><small>COACHSENSE / ${esc(team)}</small><strong>${building?'Offensive formation':'Play designer'}</strong></div>
 ${building?'':button('watch','▶ Watch')}${edit?button('save',building?'Save formation':row?'Save changes':'Save play',true):'View only'}${button('close','Close')}</div>
 <div class="pb-paper">
 <div class="pb-title"><input maxlength="72" aria-label="Play name" placeholder="Name this play" ${edit?'':'readonly'}>
 <div class="pb-units"></div></div>
 <details class="pb-file"><summary>Organize play</summary>
 <div><label>Call for<select data-meta="unit"><option>Offense</option><option>Defense</option></select></label>
 ${Object.entries({code:'Call number',personnel:'Personnel',folder:'Folder',install:'Installs · separate with commas',situation:'Situation',cue:'Call sheet reminder'}).map(([k,label])=>{
  const suggestions=k==='situation'?['First down','Third and short','Third and long','Red zone','Goal line','Two minute']:k==='personnel'?['11','12','21','22','10']:[];
  const choices=new Set([...suggestions,...options.flatMap(o=>k==='install'?installs(o):[o[k]]).filter(Boolean)]);
  return `<label>${label}<input data-meta="${k}" list="pb-${k}" maxlength="${metadata[k]}"><datalist id="pb-${k}">${[...choices].map(x=>'<option value="'+esc(x)+'"></option>').join('')}</datalist></label>`;
 }).join('')}</div></details>
 <div class="pb-layout"><div class="pb-canvas">
 <div class="pb-presets"></div><div class="pb-base"></div><div class="pb-pitch">
 <div class="pb-key"></div><svg aria-label="Football field, offense moves up" viewBox="0 0 1000 620" role="group"></svg>
 <div class="pb-strip"></div></div>
 <div class="pb-hint"></div>
 <div class="pb-history"></div></div>
 <div class="pb-inspector"></div></div>
 <label>Play notes<textarea maxlength="800" rows="2" placeholder="Keys, reads and adjustments" ${edit?'':'readonly'}></textarea></label>
 <div class="pb-end">${edit&&row&&!building?button('copy','Save as new play'):''}${owner&&row?button('delete',building?'Delete formation':'Delete play'):''}</div></div>
 <div role="status"></div>`;
 document.body.append(panel);
 const svg=find('svg'),title=find('.pb-title input'),notes=find('.pb-paper > label textarea');
 if(building){
  title.maxLength=40;title.placeholder='Name this formation';title.setAttribute('aria-label','Formation name');
  title.readOnly=!!row||!edit;
  panel.setAttribute('aria-label','Offensive formation designer');
  find('.pb-file').style.display='none';notes.parentElement.style.display='none';
  panel.classList.add('pb-align');
 }
 // On phones the drawing tools sit below the field. Bring the whole
 // field back above the fold without hiding the selected marker under Save.
 function revealField(){
  const box=svg.getBoundingClientRect(),bar=find('.pb-bar').getBoundingClientRect();
  if(box.top<bar.bottom||box.bottom>panel.getBoundingClientRect().bottom)
   panel.scrollTop+=box.top-bar.bottom-12;
 }
 function paint(){svg.innerHTML=field(play,side,index,mode,edit,draw==='Motion');}
 function history(){
  find('.pb-history').innerHTML=(edit?button('undo','Undo',false,!past.length)+button('redo','Redo',false,!future.length)+button('flip','Flip field'):'')+
   (building?'':['Alignment','Both','Solo'].map((v,i)=>button('view'+i,['Matchup','Both plays','One side'][i],mode===v)).join(''));
 }
 function refreshRoster(){
  const v=player(),box=find('.pb-person');
  if(!box)return;
  const name=rosterName(v,roster);
  if(!edit){box.textContent=name;return;}
  const others=new Set(play.units[side].filter(p=>p!==v).map(p=>p.athlete));
  box.innerHTML='<label>Assign player<select data-person><option value="">Position only</option>'+
   (v.athlete&&!roster.has(v.athlete)?'<option selected value="'+esc(v.athlete)+'">Check roster</option>':'')+
   [...roster].map(([id,text])=>'<option value="'+esc(id)+'" '+(id===v.athlete?'selected':'')+(others.has(id)?' disabled':'')+'>'+esc(text)+(others.has(id)?' · assigned':'')+'</option>').join('')+
   '</select></label>';
 }
 close.refreshRoster=()=>{if(panel.open){refreshRoster();stopReplay?.refreshRoster?.();}};
 function controls(){
  const p=player();
  find('.pb-strip').innerHTML=play.units[side].map((v,i)=>button('player'+i,v.label,index===i)).join('');
  if(building){
   find('.pb-key').textContent='↑ OFFENSE · Blue line = line of scrimmage';
   find('.pb-hint').textContent=edit?'Drag any player. Tap a player to change the label or fine-tune the spot.':'Offensive alignment';
   find('.pb-inspector').innerHTML=`<small>POSITION ${index+1} OF 11</small>
    <label>Position label<input data-text="label" maxlength="4" value="${esc(p.label)}" ${edit?'':'readonly'}></label>
    ${edit?'<div class="pb-nudge">'+['Left','Up','Down','Right'].map((dir,i)=>button('shift'+i,['←','↑','↓','→'][i])).join('')+'</div>'+button('onLine','Move to line of scrimmage'):''}
    <p>Only labels and starting spots are saved. Existing plays keep their own alignment.</p>`;
   find('.pb-nudge')?.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-label','Move '+['left','up','down','right'][i]));
   paint();history();return;
  }
  find('.pb-key').innerHTML='<strong>↑ OFFENSE</strong>'+legend(side);
  find('.pb-hint').textContent=!edit?'Tap a player to see their assignment.':draw==='Motion'?'Tap where the player starts, then any turns. The purple line ends at the snap. Drag dots to adjust.':draw?'Tap each turn or drag to draw. Tap Done when finished.':'Drag a player to move. Tap a player to change their job. Drag white dots to adjust.';
  find('.pb-inspector').innerHTML=`<small>${side?'DEFENSE':'OFFENSE'} · ${esc(positionName(play.units[side],p))}</small><h3>${esc(p.kind?p.kind+' · '+p.job:'No assignment')}</h3>
  ${edit?'<div class="pb-motion">'+button('motion',p.motion?.length?'Edit motion':'+ Pre-snap motion',draw==='Motion')+
   (p.motion?.length?button('removeMotion','Clear motion'):'')+select('delay','Release',timings,p.delay||timings[0])+'</div>':
    '<div>'+esc([p.motion?.length?'Pre-snap motion':'',p.delay].filter(Boolean).join(' · '))+'</div>'}
  ${edit?kinds(side).map(k=>select(k,k,tools[k])).join('')+
  '<div class="pb-draw">'+(draw?button('done','Done',true)+button('back','Remove turn',false,!(draw==='Motion'?p.motion:p.path)?.length):
  '<label>Draw your own<select data-choose="draw"><option value="">Choose a tool…</option>'+kinds(side).map(k=>'<option>'+k+'</option>').join('')+'</select></label>')+
  button('clear','Clear job',false,!p.path.length)+'</div><label>Position label<input data-text="label" maxlength="4" value="'+esc(p.label)+'"></label>':''}
  <div class="pb-person"></div><label>Player instructions<textarea rows="2" data-text="note" maxlength="160" placeholder="Add a coaching point" ${edit?'':'readonly'}>${esc(p.note)}</textarea></label>`;
  refreshRoster();paint();history();
 }
 function render(){
  title.value=play.name;notes.value=play.notes;
  find('.pb-file summary').textContent=['Organize play',play.unit||'Offense',play.folder,play.code].filter(Boolean).join(' · ');
  for(const el of panel.querySelectorAll('[data-meta]')){
   const k=el.dataset.meta;
   el.value=play[k]||(k==='unit'?'Offense':'');el.disabled=!edit;
  }
  const setChoices=[...templates.map(t=>t.name),...Object.keys(formations)];
  const current=play.formation;
  const setPicker=select('formation','Formation',setChoices.includes(current)?setChoices:[current,...setChoices],current);
  if(building){
   find('.pb-presets').innerHTML=edit?select('formation','Start from',setChoices):'';
   find('.pb-base').textContent='Set all 11 positions for '+team+'.';
   controls();return;
  }
  find('.pb-units').innerHTML=button('offense','Offense',!side)+button('defense','Defense',!!side);
  find('.pb-base').textContent='Starting point · '+play.concept+' vs '+play.scheme;
  find('.pb-presets').innerHTML=edit?(side?select('front','Front',Object.keys(fronts),play.front)+select('scheme','Apply coverage',schemes):
   setPicker+select('concept','Apply concept',concepts)+select('line','Line blocking',lineCalls)):
   '<strong>'+esc(play.formation)+' vs '+esc(play.front)+'</strong>';
  if(edit&&!side)find('.pb-presets').insertAdjacentHTML('beforeend',
   '<details class="pb-capture"><summary>Save this alignment as a formation</summary><label>New formation name<input maxlength="40" data-set-name placeholder="Name this formation"></label>'+button('capture','Save formation')+'<small>Reuses positions and labels only. Save your play separately.</small></details>');
  controls();
 }
 function remember(before){
  if(same(before,play))return;
  past.push(before);if(past.length>60)past.shift();future.length=0;
  status('Unsaved changes');history();
 }
 function change(fn){
  const before=clone(play);fn();remember(before);render();
 }
 function choose(i){index=i;draw='';controls();}
 function point(e){
  const r=svg.getBoundingClientRect();
  return [clamp(Math.round((e.clientX-r.left)*1000/r.width),23,977),clamp(Math.round((e.clientY-r.top)*620/r.height),23,597)];
 }
 function setPath(path){assign(player(),path.length?draw:'',path.length?'Custom':'',path);}
 function updateDrag(e,last){
  const [x,y]=point(e),p=player(),[a,b]=drag.start;
  if(Math.hypot(x-a,y-b)>5)drag.moved=true;
  if(draw==='Motion'){
   if(drag.grip!=null){if(drag.moved)p.motion[drag.grip]=[x,y];}
   else if(last){
    if((p.motion||[]).length===8){status('Eight motion points reached. Remove a turn to add another.');return;}
    p.motion=[...(p.motion||[]),[x,y]];
   }
  }else if(drag.grip!=null){if(drag.moved)p.path[drag.grip]=[x,y];}
  else if(drag.player!=null){
   if(drag.moved){
    const old=drag.before.units[side][index];
    p.path=clone(old.path);p.x=old.x;p.y=old.y;
    move(p,old.x+x-a,old.y+y-b);
   }
  }else{
   const path=drag.points,prev=path.at(-1)||[p.x,p.y];
   if(path.length<32&&(last||Math.hypot(x-prev[0],y-prev[1])>39)&&Math.hypot(x-prev[0],y-prev[1])>3)path.push([x,y]);
   if(path.length)setPath(path);
  }
  paint();
 }
 svg.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||busy||drag)return;
  const grip=e.target.closest('[data-grip]')?.dataset.grip;
  const i=e.target.closest('[data-player]')?.dataset.player;
  if(grip==null&&i==null&&!draw)return;
  e.preventDefault();
  if(i!=null&&(!draw||grip!=null))choose(+i);
  if(!edit)return;
  drag={id:e.pointerId,grip,player:draw?null:i,before:clone(play),start:point(e),points:player().job==='Custom'&&player().kind===draw?clone(player().path):[]};
  svg.setPointerCapture(e.pointerId);
 };
 svg.onpointermove=e=>{if(drag?.id===e.pointerId)updateDrag(e,false);};
 svg.onpointerup=e=>{
  if(drag?.id!==e.pointerId)return;
  updateDrag(e,true);const before=drag.before;drag=null;remember(before);controls();
  if(draw&&player().path.length===32)status('32 turns reached. Drag dots to adjust.');
 };
 svg.onlostpointercapture=svg.onpointercancel=e=>{
  if(drag?.id===e.pointerId){play=drag.before;drag=null;controls();}
 };
 svg.onkeydown=e=>{
  const i=e.target.closest('[data-player]')?.dataset.player;
  if(i==null||busy)return;
  if(['Enter',' '].includes(e.key)){e.preventDefault();choose(+i);}
  else if(edit&&e.key.startsWith('Arrow')){
   e.preventDefault();choose(+i);
   const p=player();
   change(()=>move(p,p.x+(e.key==='ArrowRight'?5:e.key==='ArrowLeft'?-5:0),p.y+(e.key==='ArrowDown'?5:e.key==='ArrowUp'?-5:0)));
  }else return;
  find('[data-player="'+i+'"]').focus();
 };
 panel.oninput=e=>{
  if(!edit||busy||!e.target.matches('input,textarea'))return;
  const el=e.target,k=el.dataset.text,before=clone(play);
  if(el.hasAttribute('data-set-name'))return;
  if(el.dataset.meta){play[el.dataset.meta]=el.value;remember(before);return;}
  if(k)player()[k]=el.value;
  else play[el===title?'name':'notes']=el.value;
  remember(before);
  if(k==='label'){
   find('[data-pb="player'+index+'"]').textContent=player().label;
   paint();
  }
 };
 panel.onchange=e=>{
  if(edit&&!busy&&e.target.matches('[data-person]')){
   const id=e.target.value;
   return change(()=>{if(id)player().athlete=id;else delete player().athlete;});
  }
  if(edit&&!busy&&e.target.dataset.meta){
   const k=e.target.dataset.meta,before=clone(play);
   play[k]=e.target.value.trim();
   if(k==='install')play.install=installs(play).join(',').slice(0,metadata.install);
   remember(before);
   find('.pb-file summary').textContent=['Organize play',play.unit||'Offense',play.folder,play.code].filter(Boolean).join(' · ');
   return;
  }
  const key=e.target.dataset.choose,v=e.target.value;
  if(!edit||!key||!v||busy)return;
  draw='';
  if(key==='delay')return change(()=>{player().delay=v;});
  if(key==='formation'||key==='front'){
   if(!confirm(building?'Replace all 11 starting positions and labels? You can undo this.':'Reset this side’s positions, jobs and player instructions? You can undo this.'))return render();
   const saved=templates.find(t=>t.name===v);
   return change(()=>{
    if(!side&&saved)applyFormation(play,saved);
    else{
     if(!side)delete play.customFormation;
     play[key]=v;play.units[side]=lineup(side,v);play[side?'scheme':'concept']='Blank';
    }
   });
  }
  if(key==='draw'){
   draw=v;controls();revealField();return;
  }
  change(()=>{
   if(key==='concept')offense(play,v);
   else if(key==='scheme')coverage(play,v);
   else if(key==='line')protection(play,v);
   else preset(player(),key,v);
  });
  revealField();
 };
 async function commit(action){
  const remove=action==='delete',copy=action==='copy',capture=action==='capture';
  let template;
  if((building||capture)&&!remove){
   try{
    template=formationTemplate(capture?find('[data-set-name]').value:play.name,play.units[0]);
    if((capture||!row)&&templates.some(t=>formationKey(t.name)===formationKey(template.name)))throw Error('Choose another name. This formation already exists.');
   }catch(err){status(err.message);return;}
  }
  if(remove&&(!owner||!confirm('Delete “'+row.play.name+'” from '+team+' for all staff?')))return;
  if(!remove&&!template&&(!play.name.trim()||play.units.flat().some(p=>!p.label.trim()))){
   status('Give the play and every position a name.');if(!play.name.trim())title.focus();return;
  }
  busy=true;panel.querySelectorAll('button,input,select,textarea').forEach(el=>el.disabled=true);
  status(remove?'Deleting…':'Saving…');
  try{
   await save(copy||capture?null:row,remove?null:template||{...play,name:play.name.trim()});
   if(!capture)return close();
   templates.push(template);
   busy=false;panel.querySelectorAll('button,input,select,textarea').forEach(el=>el.disabled=false);
   change(()=>{play.formation=template.name;play.customFormation=true;});
   status('Formation saved. Save the play to keep this change.');
  }catch(err){
   busy=false;panel.querySelectorAll('button,input,select,textarea').forEach(el=>el.disabled=false);controls();
   status(err.message==='duplicate'?'That formation already exists. Choose a different name.':building&&err.message==='changed'?'Formation changed. Close and reopen it.':err.message==='changed'?'Another coach changed this play. Save as new or close and reopen.':'Couldn’t save. Check your connection and staff access, then try again.');
  }
 }
 panel.onclick=e=>{
  if(busy||drag)return;
  if(e.target===panel){
   const r=panel.getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)leave();
  }
  const key=e.target.closest('button')?.dataset.pb;
  if(!key)return;
  if(key==='close')return leave();
  if(key==='watch'){stopReplay=replay(play,side,index,roster);return;}
  if(key.startsWith('player'))return choose(+key.slice(6));
  if(key.startsWith('view')){mode=['Alignment','Both','Solo'][+key.slice(4)];paint();history();return;}
  if(key==='offense'||key==='defense'){side=Number(key==='defense');index=side?8:5;draw='';render();return;}
  if(!edit)return;
  if(building&&key==='onLine')return change(()=>move(player(),player().x,442));
  if(building&&key.startsWith('shift')){
   const [x,y]=[[-5,0],[0,-5],[0,5],[5,0]][+key.at(-1)],p=player();
   return change(()=>move(p,p.x+x,p.y+y));
  }
  if(['save','copy','delete','capture'].includes(key))return commit(key);
  if(key==='motion'){draw='Motion';controls();revealField();return;}
  if(key==='removeMotion'){draw='';return change(()=>{delete player().motion;});}
  if(key==='done'){draw='';controls();revealField();return;}
  if(key==='back')return change(()=>{
   if(draw==='Motion'){player().motion.pop();return;}
   const p=player(),path=p.path.slice(0,-1);
   assign(p,path.length?p.kind:'',path.length?'Custom':'',path);
  });
  draw='';
  if(key==='flip')return change(()=>{
   play.units.forEach(mirror);
   if(play.formation==='Trips right')play.formation='Trips left';
   else if(play.formation==='Trips left')play.formation='Trips right';
  });
  if(key==='clear')return change(()=>assign(player(),'','',[]));
  if(key==='undo'&&past.length){future.push(play);play=past.pop();}
  if(key==='redo'&&future.length){past.push(play);play=future.pop();}
  status(dirty()?'Unsaved changes':'');render();
 };
 render();panel.showModal();return close;
}
