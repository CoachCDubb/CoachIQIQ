import {sharedPlays,soloPlays,selectPlays,stamp,timeline,clipRange,reelFor} from './film-data.js';
import {court} from '../offline-app/dist/court.js';
import {lockedGame} from './report.js';
import {doc,getDocFromServer} from 'firebase/firestore';

function add(parent,tag,text,cls){
 const node=document.createElement(tag);
 if(text!=null)node.textContent=text;
 if(cls)node.className=cls;
 parent.append(node);
 return node;
}
function button(parent,label,fn,cls){
 const b=add(parent,'button',label,cls);b.type='button';b.onclick=fn;return b;
}
function choose(parent,label,items,change){
 const s=add(parent,'select');s.setAttribute('aria-label',label);
 for(const [key,text] of items)s.add(new Option(text,key));
 s.onchange=change;return s;
}

export function openFilm(db,program,match,uid){
 const panel=add(document.body,'dialog',null,'film-room');
 panel.dataset.resultsProgram=program;panel.dataset.game=match.id;
 panel.setAttribute('aria-label','Film Room');
 const head=add(panel,'div',null,'film-head');
 const title=add(head,'div');
 add(title,'small','COACHSENSE   /   FILM ROOM     ·     '+match.day);
 add(title,'h2',match.team+'  '+match.us+' – '+match.them+'  '+match.opponent);
 button(head,'Close',()=>panel.close());
 const loading=add(panel,'p','Getting the final play log…','film-loading');
 panel.onclose=()=>panel.remove();
 panel.showModal();
 getDocFromServer(doc(db,'programs',program,match.crew?'statBoards':'recovery',match.id)).then(s=>{
  if(!panel.open)return;
  if(!s.exists()){loading.textContent='No saved play log. Check the original scoring device and Backup & recovery in Settings. A score alone cannot be matched to film.';return;}
  const data=s.data();
  const rows=match.crew?sharedPlays(match,data):soloPlays(lockedGame(data,{...match,program}));
  if(!rows.length){loading.textContent='No recorded plays to match for this game.';return;}
  loading.remove();
  mountFilm(panel,match,rows,[uid,program,match.id,data.revision]);
 }).catch(()=>{loading.textContent='Could not verify this game. Reconnect and compare the posted score with the play log. Check results access and the final backup before reopening Film Room.';});
 return panel;
}

export function mountFilm(panel,match,plays,scope){
 const names=[match.team,match.opponent],solo=!match.crew;
 const target=plays.find(p=>p.groups.includes('Makes')&&Number.isFinite(p.time))||plays.find(p=>Number.isFinite(p.time))||plays[0];
 let selected=target.id,rows=[],visible=[],url='',key='',ready=false,stop=null,queue=[],drawing=false;
 const empty=()=>({anchors:{},pins:{},stars:[],separate:false});
 let sync=empty();
 const grid=add(panel,'div',null,'film-grid');
 const left=add(grid,'div',null,'film-left');
 const stage=add(left,'div',null,'film-stage');
 const intro=add(stage,'div',null,'film-intro');
 add(intro,'small',plays.length+(solo?' POSSESSIONS':' PLAYS')+'   /   LOCAL VIDEO');
 add(intro,'h2','Match a play to your video');
 add(intro,'p','Choose a video from this device. Pause at the selected play and tap Sync here. No game clock needed.');
 const file=add(left,'input');file.type='file';file.accept='video/*,.mov,.mp4,.m4v,.webm';file.hidden=true;
 button(intro,'Choose game film',()=>file.click(),'film-main');
 const v=add(stage,'video');v.playsInline=true;v.controls=true;v.preload='metadata';v.hidden=true;
 const ink=add(stage,'canvas');ink.hidden=true;ink.width=1440;ink.height=810;
 const controls=add(left,'div',null,'film-tools');controls.hidden=true;
 const clock=add(controls,'strong','0:00');
 const speed=choose(controls,'Playback speed',[[1,'1×'],[.75,'0.75×'],[.5,'0.5×'],[.25,'0.25×']],()=>{v.playbackRate=Number(speed.value);});
 for(const n of [-1,1])button(controls,n<0?'−1s':'+1s',()=>{cancel();v.currentTime=Math.max(0,Math.min(v.duration,v.currentTime+n));});
 const pen=button(controls,'Draw',()=>{cancel();drawMode(!drawing);});
 const clear=button(controls,'Clear',()=>ctx.clearRect(0,0,ink.width,ink.height));
 clear.hidden=true;
 button(controls,'Replace',()=>file.click());
 const card=add(left,'div',null,'film-current');
 const eyebrow=add(card,'small'),playTitle=add(card,'h3');
 const strip=add(card,'div',null,'film-tools');
 const matchButton=button(strip,'Sync here',()=>align(false),'film-main');
 const replay=button(strip,'Replay',()=>watch(current()));
 const pin=button(strip,'Pin only this play',()=>align(true));
 const star=button(strip,'☆ Save play',()=>{
  if(queue.length)cancel();
  if(sync.stars.includes(selected))sync.stars=sync.stars.filter(id=>id!==selected);
  else sync.stars.push(selected);
  save();render();
 });
 const checkPeriod=button(card,'',()=>{
  const n=checkPeriod.dataset.period;
  for(const s of filters.children)s.value='';
  period.value=n;filterChanged();
  const best=visible.find(p=>p.groups.includes('Makes')&&Number.isFinite(p.time))||visible[0];
  if(best)focus(best);
 },'film-check');
 const msg=add(card,'p');msg.setAttribute('role','status');
 const settings=add(left,'details',null,'film-options');
 add(settings,'summary','Sync, clip length & privacy');
 add(settings,'p','For continuous video, sync one known play. ≈ marks a period using another period’s timing. Play list groups actions within three seconds. Check the first basket of each period. If recording stopped, match a play in the new period. A new match replaces that period’s offset and carries forward until the next match. A pin fixes only one late entry.');
 add(settings,'p',solo?'Solo games use possession end times. Several shots may share a clip. Recovered trips need a manual pin.':'Estimates use stat entry times. Device clock differences, edits and delayed taps can shift clips.');
 function check(text,fn){
  const label=add(settings,'label'),input=add(label,'input');input.type='checkbox';input.onchange=fn;
  add(label,'span',text);return input;
 }
 const separate=check('Match each period separately for interrupted footage',()=>{cancel();sync.separate=separate.checked;save();render();});
 const remember=check('Remember sync and teaching tape on this private browser',()=>{
  if(remember.checked)save();
  else try{localStorage.removeItem(key);}catch{msg.textContent='Could not clear browser storage.';}
 });
 remember.disabled=true;
 const lengths=add(settings,'div',null,'film-tools');
 const lead=choose(lengths,'Seconds before',[4,8,12,20].map(n=>[n,n+'s before']),cancel);lead.value=solo?'12':'8';
 const tail=choose(lengths,'Seconds after',[4,8,12].map(n=>[n,n+'s after']),cancel);
 button(lengths,'Remove pin',()=>{cancel();delete sync.pins[selected];save();render();});
 button(lengths,'Reset timing',()=>{
  if(confirm('Remove all sync points and pins for this recording?')){
   cancel();sync.anchors={};sync.pins={};save();render();msg.textContent='Find the selected play and tap Sync here.';
  }
 });
 add(left,'p','Video stays on this device. Reopen the same file each visit. Timing and stars clear on close unless remembered. Drawings clear on playback.','film-foot');
 const right=add(grid,'div',null,'film-right');
 const rail=add(right,'div',null,'film-rail');
 add(rail,'h3','Playlists');
 const count=add(rail,'small');
 const filters=add(right,'div',null,'film-filters');
 function filterChanged(){cancel();render(true);list.scrollTop=0;}
 const groups=[...new Set(plays.flatMap(p=>p.groups))];
 const group=choose(filters,'Playlist',[['','All plays'],...['Teaching tape','Needs review',...groups].map(g=>[g,g])],filterChanged);
 const side=choose(filters,'Team',[['','Both teams'],[0,names[0]],[1,names[1]]],()=>{player.value='';filterChanged();});
 const period=choose(filters,'Period',[['','All periods'],...[...new Set(plays.map(p=>p.period))].map(n=>[n,'Period '+n])],filterChanged);
 const players=new Map();
 for(const p of plays)for(const j of p.players||[p.jersey]){
  if(j)players.set(p.side+'/'+j,names[p.side]+' · #'+j);
 }
 const player=choose(filters,'Player',[['','All players'],...players],()=>{if(player.value)side.value=player.value[0];filterChanged();});
 const breakdown=add(right,'div',null,'film-breakdown');
 const tools=add(right,'div',null,'film-tools');
 const reel=button(tools,'Play list',()=>{
  if(queue.length){cancel();return;}
  queue=reelFor(visible);
  if(queue.length)watch(queue[0].first,true);
 },'film-main');
 const mapButton=button(tools,'Shot map',()=>{
  map.hidden=!map.hidden;mapButton.textContent=map.hidden?'Shot map':'Hide map';
  if(!map.hidden)map.scrollIntoView({block:'nearest'});
 });
 button(tools,'All plays',()=>{for(const s of filters.children)s.value='';filterChanged();});
 const map=add(right,'div',null,'film-map');map.hidden=true;
 const list=add(right,'div',null,'film-list');
 const ctx=ink.getContext('2d');
 function drawMode(on){
  drawing=on;ink.hidden=clear.hidden=!on;pen.textContent=on?'Done':'Draw';
  if(!on)ctx.clearRect(0,0,ink.width,ink.height);
 }
 ink.onpointerdown=e=>{
  ink.setPointerCapture(e.pointerId);ctx.beginPath();ctx.lineWidth=7;ctx.lineCap='round';ctx.strokeStyle='#ffe052';
  ctx.moveTo(e.offsetX*ink.width/ink.clientWidth,e.offsetY*ink.height/ink.clientHeight);
 };
 ink.onpointermove=e=>{
  if(!ink.hasPointerCapture(e.pointerId))return;
  ctx.lineTo(e.offsetX*ink.width/ink.clientWidth,e.offsetY*ink.height/ink.clientHeight);ctx.stroke();
 };
 const current=()=>rows.find(p=>p.id===selected);
 function cancel(){v.pause();stop=null;queue=[];reel.textContent='Play list';drawMode(false);}
 function save(){
  if(!remember.checked||!key)return;
  try{localStorage.setItem(key,JSON.stringify(sync));}
  catch{remember.checked=false;msg.textContent='Browser storage unavailable. Keep this tab open.';}
 }
 function align(one){
  const p=current();if(!ready||!p)return;
  const at=v.currentTime;cancel();
  if(!one&&sync.anchors[p.period]&&p.at!==null&&Math.abs(p.at-at)>4&&
   !confirm('Shift timing for this period and following unmatched periods? To change only this play, cancel and use Pin only this play.'))return;
  if(one)sync.pins[p.id]=at;
  else{
   if(!Number.isFinite(p.time))return;
   if(Object.entries(sync.anchors).some(([n,a])=>Number(n)<p.period&&a.at>=at||Number(n)>p.period&&a.at<=at)){
    msg.textContent='This would reverse the period order. Check the recording or reset timing.';return;
   }
   delete sync.pins[p.id];sync.anchors[p.period]={id:p.id,at};
  }
  msg.textContent=one?'Pinned this play only.':'Matched period '+p.period+'. Check a later play and resync after any cuts.';
  save();render();
 }
 function focus(p){
  cancel();selected=p.id;update();panel.scrollTop=0;
  msg.textContent='Find this play in your video. Pause at the action, then tap '+(Number.isFinite(p.time)?'Sync here.':'Pin only this play.');
 }
 function watch(p,continuous=false){
  if(!p||p.at===null)return;
  if(!continuous)cancel();
  selected=p.id;drawMode(false);
  const last=continuous?queue[0].last:p;
  const [start,end]=clipRange(p.at,v.duration,+lead.value,+tail.value+last.at-p.at);
  stop=end;v.currentTime=start;
  msg.textContent='Clip '+stamp(start)+' – '+stamp(end)+' · '+p.status;
  update();
  panel.scrollTop=0;
  if(continuous){
   const item=list.querySelector('[aria-current=true]');
   if(item)list.scrollTop+=item.getBoundingClientRect().top-list.getBoundingClientRect().top;
  }
  v.play().catch(err=>{if(err.name!=='AbortError'){cancel();msg.textContent='Tap play on the video to continue.';}});
 }
 function next(){
  if(stop===null)return;
  stop=null;v.pause();
  if(queue.length>1){queue.shift();watch(queue[0].first,true);}
  else{cancel();msg.textContent='Playback complete.';}
 }
 v.onpointerdown=()=>{stop=null;queue=[];reel.textContent='Play list';};
 v.ontimeupdate=()=>{
  clock.textContent=stamp(v.currentTime)+' / '+stamp(v.duration);
  if(stop!==null&&v.currentTime>=stop&&!v.seeking)next();
 };
 v.onended=next;
 v.onplay=()=>drawMode(false);
 v.onseeking=()=>{if(drawing)drawMode(false);};
 function update(){
  const p=current(),on=!!p&&ready;
  const unchecked=rows.find(r=>Number.isFinite(r.time)&&!sync.anchors[r.period]);
  checkPeriod.hidden=!ready||!unchecked||!Object.keys(sync.anchors).length;
  if(unchecked){
   checkPeriod.textContent='Check period '+unchecked.period+' →';
   checkPeriod.dataset.period=unchecked.period;
  }
  eyebrow.textContent=p?'P'+p.period+'   /   '+names[p.side]+'   ·   '+(ready?p.status+'   '+stamp(p.at):'SELECTED PLAY'):'PLAYLIST';
  playTitle.textContent=p?.label||'No matching plays';
  matchButton.disabled=!on||!Number.isFinite(p.time);pin.disabled=star.disabled=!on;
  replay.disabled=!on||p.at===null;
  star.textContent=sync.stars.includes(selected)?'★ Saved':'☆ Save play';
  star.setAttribute('aria-pressed',String(sync.stars.includes(selected)));
  reel.textContent=queue.length?'Stop list':'Play list';
  for(const row of list.children)row.setAttribute('aria-current',String(row.dataset.id===selected));
 }
 function render(chooseFirst=false){
  rows=timeline(plays,ready?v.duration:0,sync);
  visible=selectPlays(rows,{side:side.value,period:period.value,group:group.value,player:player.value},sync.stars);
  if(!visible.some(p=>p.id===selected))selected=visible[0]?.id;
  const sample=selectPlays(rows,{side:side.value,period:period.value,player:player.value});
  breakdown.replaceChildren();
  for(const [name,label] of [['Makes','Makes'],['Misses','Misses'],['Turnovers','TO'],['Teaching tape','★ Tape']]){
   if(!groups.includes(name)&&name!=='Teaching tape')continue;
   const total=selectPlays(sample,{group:name},sync.stars).length;
   const quick=button(breakdown,'',()=>{group.value=group.value===name?'':name;filterChanged();});
   quick.setAttribute('aria-pressed',String(name===group.value));
   add(quick,'b',total);add(quick,'small',label);
  }
  breakdown.title=solo?'Possessions with each result':'Recorded plays for this team, player and period';
  const timed=visible.filter(p=>p.at!==null).length;
  count.textContent=ready?timed+' / '+visible.length+' IN RANGE':visible.length+' PLAYS';
  reel.disabled=!ready||!timed;
  list.replaceChildren();map.innerHTML=court([]);
  const svg=map.querySelector('svg');svg.setAttribute('role','group');
  let plotted=0;
  for(const p of visible){
   const row=button(list,'',()=>ready&&p.at!==null?watch(p):focus(p));
   row.dataset.id=p.id;
   add(row,'small','P'+p.period+'  ·  '+names[p.side]+(sync.stars.includes(p.id)?'  ★':''));
   add(row,'b',p.label);
   add(row,'span',ready?(p.at===null?p.status:(p.status==='Check period'?'≈ ':'')+stamp(p.at)):'Select');
   for(const d of p.dots){
    if(!Number.isFinite(d.x)||!Number.isFinite(d.y)||player.value&&d.jersey&&p.side+'/'+d.jersey!==player.value)continue;
    const mark=document.createElementNS(svg.namespaceURI,'circle');
    for(const [k,value] of Object.entries({cx:d.x,cy:d.y,r:15,fill:d.made?'#007652':'#b32136',stroke:'white','stroke-width':3,role:'button',tabindex:0,'aria-label':names[p.side]+' '+p.label+' '+stamp(p.at)}))mark.setAttribute(k,value);
    mark.onclick=()=>row.click();mark.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();row.click();}};
    svg.append(mark);plotted++;
   }
  }
  if(!plotted)map.replaceChildren();
  add(map,'small',plotted?'Green make · Red miss · Select a dot or play below':'No mapped attempts in this selection.');
  if(!visible.length)add(list,'p',group.value==='Teaching tape'?'Save a play with the star to build your teaching tape.':'No matches. Try All plays.');
  if(chooseFirst)msg.textContent=ready&&current()?'Select a play to replay it. Pause at the action to adjust timing.':'';
  update();
 }
 function release(){
  cancel();ready=false;v.removeAttribute('src');v.load();
  if(url)URL.revokeObjectURL(url);url='';
 }
 file.onchange=()=>{
  const f=file.files[0];file.value='';if(!f)return;
  if(ready&&!remember.checked&&(sync.stars.length||Object.keys(sync.anchors).length||Object.keys(sync.pins).length)&&!confirm('Replace video and clear unsaved timing and stars?'))return;
  release();sync=empty();remember.checked=separate.checked=false;speed.value='1';
  for(const s of filters.children)s.value='';
  selected=target.id;
  intro.hidden=true;v.hidden=false;controls.hidden=true;
  key='';remember.disabled=true;msg.textContent='Reading video…';render();
  url=URL.createObjectURL(f);
  v.onloadedmetadata=()=>{
   if(!url||v.currentSrc!==url)return;
   if(!Number.isFinite(v.duration)||v.duration<=0){v.onerror();return;}
   key='film19:'+JSON.stringify([...scope,f.size,f.lastModified,v.duration]);
   try{
    const saved=JSON.parse(localStorage.getItem(key));
    if(saved?.anchors&&typeof saved.anchors==='object'&&saved.pins&&typeof saved.pins==='object'&&Array.isArray(saved.stars)){
     sync=saved;remember.checked=true;separate.checked=!!sync.separate;
    }
   }catch{}
   ready=true;remember.disabled=false;controls.hidden=false;v.playbackRate=1;
   msg.textContent=remember.checked?'Restored timing. Verify a play against this recording.':'Pause at the selected play and tap Sync here. Select another row to change the match.';
   render();
  };
  v.onerror=()=>{
   if(!url)return;
   release();intro.hidden=false;v.hidden=controls.hidden=true;
   msg.textContent='Video unavailable. Try an H.264 MP4 saved on this device.';render();
  };
  v.src=url;
 };
 panel.addEventListener('close',release,{once:true});
 msg.textContent='Start with a recognizable basket. Your play log stays unchanged.';
 render();
}
