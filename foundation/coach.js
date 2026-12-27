import {categories,signals} from './signals.js';

function make(parent,tag,text){
 const el=document.createElement(tag);
 if(text!==undefined)el.textContent=text;
 parent.append(el);
 return el;
}
function button(parent,label,fn){
 const el=make(parent,'button',label);
 el.type='button';el.onclick=fn;
 return el;
}
export function coach(panel,scope,initial='Alerts'){
 const notice=make(panel,'button');
 notice.className='coach-notice';notice.hidden=true;
 notice.setAttribute('role','button');
 notice.setAttribute('aria-live','assertive');
 const box=make(panel,'div');box.className='coach';box.hidden=true;
 const nav=make(box,'div');nav.className='coach-nav';
 const progress=make(box,'small');
 const cards=make(box,'div');
 cards.setAttribute('aria-live','polite');
 const storage='coach-alerts:'+scope;
 let config={};
 try{config=JSON.parse(localStorage.getItem(storage))||{};}catch{}
 let audio,mode=initial,current=[],history=[],last='',data,fresh=false;
 let pinned=null;
 function pin(entry){
  pinned=entry;
  notice.hidden=!entry;
  if(!entry)return;
  notice.className='coach-notice signal-'+entry.tone;
  notice.textContent=entry.period+' · '+entry.score+' · '+entry.title+'   ›';
 }
 notice.onclick=()=>{
  if(pinned?.period!=='TEST')mode=current.includes(pinned)?'Alerts':'History';
  pin(null);draw();panel.scrollTop=0;
 };
 function tone(){
  if(audio?.state!=='running')return;
  const note=audio.createOscillator(),gain=audio.createGain();
  note.connect(gain).connect(audio.destination);
  note.frequency.value=720;
  gain.gain.value=.065;
  gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.18);
  note.start();note.stop(audio.currentTime+.2);
 }
 function settings(){
  const dialog=make(panel,'dialog');dialog.className='coach-options';
  make(dialog,'h2','Coach alerts');
  make(dialog,'p','For this account and program on this device. Set a threshold to 0 to turn it off.');
  const form=make(dialog,'form');
  function input(key,label,type){
   const line=make(form,'label',label),el=make(line,'input');
   el.name=key;el.type=type;
   return el;
  }
  const suggestions=input('tips','Show coaching questions','checkbox');
  suggestions.checked=!!config.tips;
  const sound=input('sound','Sound on new alerts','checkbox');
  sound.checked=!!audio;
  for(const [key,[label,value,max]] of Object.entries(categories)){
   const el=input(key,label,'number');
   el.min=0;el.max=max;el.required=true;el.value=config[key]??value;
  }
  button(form,'Restore defaults',()=>{
   for(const [key,[,value]] of Object.entries(categories))form.elements[key].value=value;
   suggestions.checked=false;
  });
  make(form,'button','Save alerts').type='submit';
  button(dialog,'Cancel',()=>dialog.close());
  dialog.onclose=()=>dialog.remove();
  form.onsubmit=async e=>{
   e.preventDefault();
   for(const key of Object.keys(categories))config[key]=Number(form.elements[key].value);
   config.tips=suggestions.checked;
   try{localStorage.setItem(storage,JSON.stringify(config));}catch{alert('Settings apply only until this screen closes.');}
   if(sound.checked){
    try{
     audio??=new AudioContext();
     await audio.resume();
     tone();
    }catch{audio=null;alert('Sound is unavailable on this device. Visual alerts remain on.');}
   }else{audio?.close();audio=null;}
   dialog.close();
   if(data)update(data,fresh,true);
  };
  dialog.showModal();
 }
 const tabs=['Alerts','Timeout','History'];
 const buttons=tabs.map(name=>button(nav,name,()=>{mode=name;draw();}));
 button(nav,'Settings',settings);
 button(nav,'Test alert',()=>{
  pin({period:'TEST',score:'Viewer only',title:'Alert banner working · tap to close',tone:'positive'});
  panel.scrollTop=0;
  tone();
 });
 function draw(){
  if(pinned?.state)pin(null);
  cards.replaceChildren();
  const active=current.filter(a=>!a.state);
  buttons.forEach((el,i)=>{
   el.setAttribute('aria-pressed',String(mode===tabs[i]));
   el.textContent=tabs[i]+(i===0?' ('+active.length+')':'');
  });
  if(mode==='History'){
   make(cards,'small','This viewing session · latest 50 alerts');
   for(const a of history){
    make(cards,'p',a.period+' · '+a.score+' · '+a.title+' · '+(a.state||(current.includes(a)?'Active':'Ended')));
   }
   return;
  }
  function display(a,actions){
   const row=make(cards,'div');row.className='signal signal-'+a.tone;
   make(row,'small',a.tone.toUpperCase());
   make(row,'strong',a.title);
   if(config.tips)make(row,'p',a.tip);
   if(actions){
    button(row,'Acknowledge',()=>{a.state='Acknowledged';draw();});
    button(row,'Dismiss',()=>{a.state='Dismissed';draw();});
   }
  }
  if(mode==='Timeout'){
   for(const [name,positive] of [['Fix',false],['Keep Doing',true]]){
    make(cards,'h3',name);
    const group=current.filter(a=>a.state!=='Dismissed'&&(a.tone==='positive')===positive);
    for(const a of group.slice(0,3))display(a,false);
    if(!group.length)make(cards,'p','No active signals here.');
   }
  }else{
   for(const a of active.slice(0,2))display(a,true);
   if(!active.length)make(cards,'small','No new alerts');
   if(active.length>2)button(cards,'Show all '+active.length,ev=>{
    ev.currentTarget.remove();
    active.slice(2).forEach(a=>display(a,true));
   });
  }
 }
 function update(next,isFresh,silent=false){
  data=next;
  box.hidden=false;
  const m=next.metrics||next;
  const run=m.run||0;
  const threshold=config.run??categories.run[1];
  progress.textContent=(!next.metrics?'Limited feed · update the tracking device. ':'')+
   (run?(m.leader?'Opponent':'Our team')+' · '+run+' unanswered points':'No active scoring run')+
   (threshold?' · Run alert at '+threshold:' · Run alerts off');
  const rows=signals(next,config);
  const key=JSON.stringify([next.period,rows]);
  if(last===key&&fresh===isFresh&&!silent)return;
  const reconnected=!fresh&&isFresh;
  last=key;fresh=isFresh;
  const prior=new Map(current.map(a=>[a.key,a]));
  let added=null;
  current=rows.map(a=>{
   const prev=prior.get(a.key);
   if(prev)return Object.assign(prev,a,{period:next.period,score:next.teams.map(t=>t.score).join('–')});
   const entry={...a,period:next.period,score:next.teams.map(t=>t.score).join('–')};
   history.unshift(entry);history.length=Math.min(history.length,50);
   added??=entry;
   return entry;
  });
  if(silent)pin(null);
  else if(added&&fresh){
   pin(added);
   if(document.visibilityState==='visible')tone();
  }else if(pinned&&current.includes(pinned))pin(pinned);
  else if(pinned&&pinned.period!=='TEST'&&!pinned.state){
   notice.textContent='Earlier · '+pinned.period+' · '+pinned.score+' · '+pinned.title+' · History ›';
  }
  draw();
 }
 return {update,hide(){pin(null);box.hidden=true;data=null;},close(){audio?.close();notice.remove();box.remove();}};
}
