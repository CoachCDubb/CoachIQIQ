import {mountRecap} from '../offline-app/dist/recap-view.js';
import {sharedData} from './shared-recap.js';
import {courtside} from './courtside.js';
import {rotation,tags,duration,signed} from './rotation.js';
import {evaluate} from './objectives.js';
import {cards,huddle} from './objective-view.js';
import {counters,categories,contributor,describe,summarize} from './shared-data.js';
import {connectBoard} from './shared-store.js';
import {court} from '../offline-app/dist/court.js';
import {allowed} from './pilot-data.js';
import {lineup,readDirectory} from './roster-data.js';

function add(parent,tag,text,cls){
 const node=document.createElement(tag);
 if(text!=null)node.textContent=text;
 if(cls)node.className=cls;
 parent.append(node);
 return node;
}
function tap(parent,text,fn,cls){
 const b=add(parent,'button',text,cls);
 b.onclick=fn;return b;
}
function jersey(parent,title){
 const input=add(parent,'input');
 input.placeholder=title;input.maxLength=3;input.inputMode='numeric';
 input.setAttribute('aria-label',title);
 return input;
}
function players(team,tracked){
 const rows=new Map(team.players);
 for(const j of tracked.keys())if(!rows.has(j))rows.set(j,counters());
 return [...rows].sort(([a],[b])=>Number(a)-Number(b));
}
function box(parent,state,names,roster,live){
 const tracked=rotation(state.log);
 const headings=['Player','MIN','±','PTS','FG','3PT','FT','OR','DR','PF','AST','TO','STL','BLK','DEF','CHG','LB','Paint'];
 for(const [side,t] of state.teams.entries()){
  add(parent,'h3',names[side]);
  const scroll=add(parent,'div',null,'box-scroll');
  const table=add(scroll,'table'),head=add(table,'tr');
  for(const h of headings)add(head,'th',h);
  function line(label,c,j){
   const row=add(table,'tr');
   add(row,'td',label);
   const minutes=add(row,'td','—'),net=add(row,'td','—');
   if(j)live(r=>{
    const p=r.teams[side].players.get(j);
    if(p){minutes.textContent=duration(p.ms);net.textContent=signed(p.net);}
   });
   for(const v of [c.pts,c.fg+'/'+c.fga,c.three+'/'+c.threes,c.ft+'/'+c.fta,c.oreb,c.dreb,c.foul,c.ast,c.to,c.stl,c.blk,c.deflection,c.charge,c.loose,c.paint])
    add(row,'td',v);
  }
  line('Team',t.total);
  for(const [j,c] of players(t,tracked.teams[side].players))line('#'+j+(side?'':' '+(roster.find(p=>p.jersey===j)?.name||'')),c,j);
  add(parent,'p','Team fouls '+(t.total.teamFoul+t.total.foul)+' · Rebounds '+(t.total.oreb+t.total.dreb)+' · By period '+Array.from({length:Math.max(state.period,...Object.keys(t.periods).map(Number))},(_,i)=>t.periods[i+1]||0).join(' / '));
 }
 add(parent,'small','DEF · Deflections    CHG · Charges taken    LB · Loose balls');
}
function chart(state,side){
 const shots=[];
 for(const e of state.log){
  const spot=state.spots.get(e.id);
  if(e.side===side&&e.kind==='fg'&&!e.void&&spot)shots.push({type:e.made?'made':'miss',spot:{x:Number(spot.x)*5,y:Number(spot.y)*4.2}});
 }
 return court(shots);
}
export function openShared(db,program,game,p,uid,assign,initialSide=0){
 const panel=add(document.body,'dialog',null,'shared-board');
 panel.setAttribute('aria-label','Shared stats');
 const names=[game.team,game.opponent],crew=game.crew;
 const can=key=>game.us==null&&crew[['clock','timeout'].includes(key)?'period':key]===uid&&contributor(p,uid);
 const lead=()=>can('period')&&allowed(p,uid,'results');
 const keys=Object.keys(categories).filter(can);
 const goals=crew.goals||[],mine=goals.filter((g,i)=>can('goal'+i));
 const operator=keys.length||lead()||mine.length;
 const describePlay=e=>e.kind.startsWith('goal')?(goals[Number(e.kind.slice(4))]?.label||'Objective')+' · '+e.answer:describe(e);
 const top=add(panel,'div',null,'device-head');
 const score=add(top,'div',null,'shared-score');
 const sync=add(top,'strong','Connecting…','device-feed');
 const warning=add(panel,'div',null,'stat-warning');
 warning.setAttribute('role','status');
 const content=add(panel,'div',null,'shared-content');
 const nav=add(content,'div',null,'device-tools board-nav');
 nav.setAttribute('role','group');nav.setAttribute('aria-label','Game views');
 const entry=add(content,'div',null,'shared-entry');
 const feed=add(content,'div',null,'shared-feed');
 const info=add(content,'div');
 const reports=allowed(p,uid,'results');
 const completed=reports?'Report':'Box score';
 const tabs=[...(reports?['Report']:[]),'Entry','Rotation',...(keys.some(k=>tags[k])?['Tactics']:[]),'Coach',...(goals.length?['Game plan']:[]),'Box score','Shot charts','Play log'];
 const tacticsOnly=keys.length&&keys.every(k=>tags[k])&&!lead()&&!mine.length;
 const initialTab=tacticsOnly?'Tactics':operator?'Entry':'Box score';
 let side=initialSide,tab=game.us!=null?completed:initialTab,state,source,roster=crew.roster||[],locked=false;
 let last='',when=0,half=0;
 function note(text){warning.textContent=text;}
 const store=connectBoard(db,program,game,uid,s=>{source=s;render();});
 panel.refreshMatch=(next,games)=>{
  const updated=games.find(g=>g.id===game.id);
  if(!next||!updated||!updated.crew||
   JSON.stringify([next.staff,next.members])!==JSON.stringify([p.staff,p.members])){
   panel.close();return;
  }
  if(updated.crew.version!==crew.version){
   panel.close();
   return openShared(db,program,updated,next,uid,assign,side);
  }
  if(updated.us!==game.us){game=updated;tab=completed;content.scrollTop=0;nav.querySelector('[data-assign]')?.remove();render();}
 };
 tap(top,'Close',()=>{
  if(!source?.pending.length||confirm('Unsynced entries remain on this browser. Reopen Shared stats here to sync them. Close?'))panel.close();
 });
 panel.onclose=()=>{store.close();panel.remove();};
 panel.showModal();
 const gameSettings=add(content,'div',null,'live-preferences');
 nav.after(gameSettings);gameSettings.hidden=true;
 const config=tap(nav,'Game settings',()=>{
  gameSettings.hidden=!gameSettings.hidden;
  config.setAttribute('aria-expanded',String(!gameSettings.hidden));
  content.scrollTop=0;
 });
 config.hidden=!(lead()||can('playClock')||assign&&p.owner===uid&&game.us==null);
 config.setAttribute('aria-expanded','false');
 if(assign&&p.owner===uid&&game.us==null)tap(gameSettings,'Assign stats',()=>{
  if(source?.pending.length){note('Wait for pending entries to sync before reassigning stats.');return;}
  panel.close();assign();
 }).dataset.assign='yes';

 const buttons=tabs.filter(t=>t!=='Entry'||operator&&!tacticsOnly).map(t=>tap(nav,t,()=>{gameSettings.hidden=true;config.setAttribute('aria-expanded','false');tab=t;render();content.scrollTop=0;}));
 nav.append(config);
 const drawCourt=courtside({add,tap,jersey,can,lead,gameSettings,playClock:!!crew.playClock,crew,names,submit,render,note,panel,nav});
 const summary=add(entry,'details',null,'my-stats');
 const duties=[...(lead()?['Clock, period and final']:[]),...keys.map(k=>categories[k]),...mine.map(g=>g.label)];
 add(summary,'summary','My assignments · '+duties.length);
 add(summary,'div',duties.join(' · '));
 const assigned=add(entry,'div');
 const controls=add(entry,'div',null,'credit-controls');
 const teamBar=add(controls,'div',null,'device-tools');
 const teams=names.map((n,i)=>tap(teamBar,n,()=>{side=i;player.value='';if(out)out.value='';render();}));
 const fields=add(controls,'div',null,'stat-fields');
 const player=jersey(fields,'Jersey #');
 const out=can('sub')?jersey(fields,'Sub out #'):null;
 const benchVisible=[false,false];
 const picks=add(entry,'div',null,'stat-picks');
 function highlight(){
  for(const button of picks.querySelectorAll('button')){
   const number=button.closest('.sub-out')?out.value:player.value;
   const selected=button.textContent.split(' ')[0]==='#'+number;
   button.classList.toggle('selected',selected);
   button.setAttribute('aria-pressed',String(selected));
  }
 }
 player.oninput=highlight;
 if(out)out.oninput=highlight;
 const actions=add(entry,'div',null,'stat-actions');
 const scoring=can('fg')||can('ft')?add(actions,'div',null,'scoring-pad'):null;
 const locations=add(entry,'div',null,'shot-queue');
 if(!can('fg'))summary.after(locations);
 locations.hidden=!can('spot');
 const periodBar=add(gameSettings,'div',null,'device-tools');
 if(!crew.roster&&(allowed(p,uid,'results')||allowed(p,uid,'practice'))){
  readDirectory(db,program,p.teams).then(data=>{roster=lineup(data.players,game.team);render();}).catch(()=>{});
 }
 if(!keys.some(k=>!tags[k]&&!["spot","playClock"].includes(k)))for(const el of [teamBar,fields,picks,actions])el.hidden=true;
 function submit(kind,extra={}){
  if(!state||!can(kind)||locked)return;
  const number=extra.answer||extra.five||tags[kind]||['timeout','clock','playClock','teamFoul','period','spot'].includes(kind)?'':player.value.trim();
  if(!/^\d{0,3}$/.test(number))return note('Use a jersey number or leave it blank for a team stat.');
  if(kind==='sub'&&!extra.five){
   const five=state.teams[side].five,off=out.value.trim();
   if(!number||five.has(number)||off&&!five.has(off)||!off&&five.size>=5)
    return note('Enter a new jersey and select an on-court player to come off. Leave Sub out blank to add a starter.');
   extra.out=off;
  }
  const now=Date.now(),signature=JSON.stringify([kind,side,extra,kind==='sub'?number:'']);
  if(last===signature&&now-when<400)return note('Double tap ignored. Tap again to add a second play.');
  const e={id:crypto.randomUUID(),by:uid,time:now,period:state.period,kind,side,player:number,void:false,...extra};
  try{store.submit(e);}catch{return note('Local storage unavailable. Entry was not saved.');}
  last=signature;when=now;
  if(!['timeout','clock','playClock','spot'].includes(kind)&&!extra.answer){player.value='';if(out)out.value='';render();}
  note(describePlay(e)+(e.answer||['timeout','clock','playClock'].includes(kind)?'':' · '+names[e.side]));
  if(kind==='fg'&&can('spot'))pickShot(e);
 }
 for(const k of keys){
  if(k==='fg'||k==='ft'){
   for(const value of k==='fg'?[2,3]:[1]){
    for(const made of [true,false]){
     const label=value===1?'FT':value+' PT';
     const shot=tap(scoring,(made?'Make ':'Miss ')+label,()=>submit(k,{value,made}),made?'stat-make':'stat-miss');
     shot.style.gridRow=made?'1':'2';
    }
   }
  }else if(!['spot','playClock'].includes(k)&&!tags[k])tap(actions,categories[k],()=>submit(k));
 }
 if(lead()){
  tap(periodBar,'Next period',()=>{if(state.period<30&&confirm('Start period '+(state.period+1)+' on every station?'))submit('period',{period:state.period+1});});
  tap(periodBar,'Post final',async()=>{
   if(source.pending.length||source.cached||!navigator.onLine||locked)return note('Reconnect and finish syncing first.');
   if(rotation(state.log).running)return note('Pause the game clock before posting the final.');
   const revision=source.data.revision;
   if(!confirm('Confirm every station shows Synced. Post '+state.teams.map(t=>t.total.pts).join(' – ')+' and lock the shared box score? Unsynced plays cannot be added afterward.'))return;
   locked=true;entry.inert=true;
   try{await store.finish(revision);note('Final posted.');}
   catch{note('Could not post. Check for new plays, access or connection changes. Review the score and retry.');}
   finally{locked=false;entry.inert=false;}
  });
 }
 function pickShot(e){
  const picker=add(panel,'dialog',null,'spot-picker');
  picker.setAttribute('aria-label','Shot location');
  add(picker,'h3',names[e.side]+' · '+describePlay(e));
  add(picker,'p','Tap the court where the shot was taken. The attempt is already recorded.');
  const surface=add(picker,'div');surface.innerHTML=chart(state,e.side);
  const svg=surface.querySelector('svg');
  svg.onclick=ev=>{
   const rect=svg.getBoundingClientRect();
   const coord=(v,min,size)=>Math.max(0,Math.min(100,Math.round(100*(v-min)/size)));
   if(!state.spots.has(e.id)&&state.log.some(row=>row.id===e.id&&!row.void)){
    submit('spot',{shot:e.id,side:e.side,period:e.period,x:coord(ev.clientX,rect.left,rect.width),y:coord(ev.clientY,rect.top,rect.height)});
   }else note('Shot changed on another station. Review the play log.');
   picker.close();
  };
  tap(picker,'Mark later',()=>picker.close());
  picker.onclose=()=>picker.remove();picker.showModal();
 }
 function showLog(parent,list){
  for(const e of list){
   const row=add(parent,'div',null,'stat-line');
   const author=crew.managers?.[e.by]||(e.by===p.owner?'Head coach':p.staff?.[e.by]?.name||'Staff');
   const text=add(row,'div');
   add(text,'strong',(e.void?'Voided · ':'')+describePlay(e));
   add(text,'div','P'+e.period+' · '+(['period','timeout','clock','playClock'].includes(e.kind)||e.answer?'':names[e.side]+' · ')+author);
   if(!e.void&&(can(e.kind)||lead())&&!source.pending.some(q=>q.entry.id===e.id))
    tap(row,'Undo',()=>{
     if(!confirm('Undo '+describePlay(e)+' for every station?'))return;
     try{store.submit(e,true);}catch{note('Undo could not be queued.');}
    });
  }
 }
 function render(){
  if(!source?.data){
   sync.textContent=source?.failed?'Board unavailable':source?.cached?'Waiting for connection':'Connecting…';entry.hidden=true;return;
  }
  const {pending,data,cached,failed}=source;
  const events={...data.events};
  for(const q of pending){
   if(q.version!==crew.version||game.us!=null||failed)continue;
   if(q.undo&&events[q.entry.id])events[q.entry.id]={...events[q.entry.id],void:true};
   if(!q.undo&&!events[q.entry.id])events[q.entry.id]=q.entry;
  }
  state=summarize(events);
  const final=game.us!=null;
  if(final){config.hidden=true;gameSettings.hidden=true;}
  sync.textContent=(failed?'Check sync':cached||!navigator.onLine?'Offline':pending.length?'Syncing':'Synced')+(pending.length?' · '+pending.length+' pending':'');
  score.replaceChildren();
  add(score,'small',final?'FINAL':'SHARED STATS  /  PERIOD '+state.period);
  const line=add(score,'div',null,'score-line');
  add(line,'b',names[0]);
  add(line,'strong',state.teams[0].total.pts+' – '+state.teams[1].total.pts);
  add(line,'b',names[1]);
  sync.dataset.synced=String(sync.textContent==='Synced');
  add(score,'small','Period fouls  '+state.teams.map(t=>t.fouls[state.period]||0).join(' – '));
  buttons.forEach(b=>{b.setAttribute('aria-pressed',String(b.textContent===tab));b.className=b.textContent===tab?'primary':'';b.hidden=b.textContent==='Report'?!final:['Entry','Tactics'].includes(b.textContent)&&final;});
  entry.hidden=tab!=='Entry'||final;
  const focus=document.activeElement;
  info.replaceChildren();feed.replaceChildren();
  if(pending.length&&(failed||final||pending.some(q=>q.version!==crew.version))){
   add(feed,'p','Review unsynced entries. Assignments may have changed. Confirm the play log before discarding.');
   tap(feed,'Retry sync',store.retry);
   for(const q of pending)tap(feed,'Discard local '+(q.undo?'undo · ':'')+describe(q.entry),()=>{
    if(confirm('Discard this unsynced change from this browser?'))store.discard(q.id);
   });
  }
  const live=drawCourt(info,tab,state,roster,final);
  if(focus?.isConnected&&focus.tagName==='INPUT')focus.focus({preventScroll:true});
  const grades=evaluate(crew,state);
  assigned.replaceChildren();
  if(mine.length&&!entry.hidden){
   if(scoring)feed.append(assigned);
   cards(assigned,grades.filter(g=>can(g.key)),(kind,answer)=>submit(kind,{answer}));
  }

  if(tab==='Game plan'){
   const controls=add(info,'div',null,'device-tools');
   for(const [label,n] of [[final?'Final':'Timeout',0],['Halftime · 2 quarters',2],['Halftime · 1 half',1]]){
    tap(controls,label,()=>{half=n;render();},half===n?'primary':'');
   }
   if(half){
    const first=summarize(state.log.filter(e=>e.period<=half));
    add(info,'p','First half · '+first.teams.map(t=>t.total.pts).join(' – ')+' · Recorded plays through period '+half);
    huddle(info,evaluate(crew,first),false,true);
   }else huddle(info,grades,final);
  }
  if(tab==='Report'&&final&&reports){
   if(data.revision!==game.revision)add(info,'p','Waiting for the final play log. Reconnect to load the report.');
   else mountRecap(info,sharedData(game,state));
  }
  if(tab==='Box score'){
   if(final&&grades.length)huddle(info,grades,true);
   box(info,state,names,roster,live);
   if(allowed(p,uid,'results'))tap(info,'Export box score CSV',()=>{
    const tracked=rotation(state.log);
    const rows=[['Team','Player','PTS','FGM','FGA','3PM','3PA','FTM','FTA','ORB','DRB','PF','Team only','AST','TO','STL','BLK','DEF','CHG','LB','Paint','MIN','PlusMinus']];
    for(const [side,t] of state.teams.entries()){
     for(const [j,c] of [['Total',t.total],...players(t,tracked.teams[side].players)]){
      const stats=tracked.teams[side].players.get(j);
      rows.push([names[side],j==='Total'?j:'#'+j,c.pts,c.fg,c.fga,c.three,c.threes,c.ft,c.fta,c.oreb,c.dreb,c.foul,c.teamFoul,c.ast,c.to,c.stl,c.blk,c.deflection,c.charge,c.loose,c.paint,stats?duration(stats.ms):'',stats?.net??'']);
     }
    }
    const quote=v=>'"'+String(v).replace(/^\s*[=+@-]/,m=>"'"+m).replaceAll('"','""')+'"';
    const csv=rows.map(r=>r.map(quote).join(',')).join('\r\n');
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv'}));
    link.download='GameDay-'+game.day+'.csv';link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
   });
  }
  if(tab==='Shot charts'){
   const grid=add(info,'div',null,'device-grid');
   names.forEach((n,i)=>{const card=add(grid,'div');add(card,'h3',n);add(card,'div').innerHTML=chart(state,i);});
  }
  if(tab==='Play log')showLog(info,state.log);
  if(entry.hidden)return;
  teams.forEach((b,i)=>{b.className=i===side?'primary':'';b.setAttribute('aria-pressed',String(i===side));});
  picks.replaceChildren();
  const five=state.teams[side].five;
  add(picks,'div','On court · '+([...five].map(n=>'#'+n).join('  ')||'No starters recorded'));
  const numbers=new Set([...five,...(side?[]:roster.map(r=>r.jersey)),...state.teams[side].players.keys()]);
  const bench=five.size===5&&numbers.size>5?add(picks,'details',null,'bench-list'):null;
  if(bench){
   add(bench,'summary','Bench · '+(numbers.size-five.size));
   bench.open=benchVisible[side]||numbers.has(player.value)&&!five.has(player.value);
   const team=side;
   bench.ontoggle=()=>{if(bench.isConnected)benchVisible[team]=bench.open;};
  }
  for(const n of numbers)tap(bench&&!five.has(n)?bench:picks,'#'+n+(side?'':' '+(roster.find(r=>r.jersey===n)?.name||'')),()=>{
   player.value=player.value===n?'':n;
   highlight();
  },(five.has(n)?'on-floor ':'')+(player.value===n?'selected':''));
  if(bench)picks.append(bench);
  if(out&&five.size){
   const off=add(bench||picks,'div','Sub out ','sub-out');
   for(const n of five)tap(off,'#'+n,()=>{out.value=out.value===n?'':n;highlight();});
  }
  highlight();
  locations.replaceChildren();
  if(can('spot')){
   const missing=state.log.filter(e=>!e.void&&e.kind==='fg'&&!state.spots.has(e.id));
   const count=state.log.filter(e=>!e.void&&e.kind==='fg').length;
   add(locations,'h3','Shot locations · '+(count-missing.length)+' of '+count+' marked');
   if(!missing.length)add(locations,'small',can('fg')?'Tap Make or Miss for a 2 or 3. The court opens automatically.':'Waiting for the field-goal iPad to record a make or miss. Both teams appear here.');
   for(const e of missing)tap(locations,'P'+e.period+' · '+names[e.side]+' · '+describe(e),()=>pickShot(e),'primary');
  }
  if(grades.length){
   add(feed,'h3','Timeout · Game plan');
   const review=tap(feed,'Review all objectives',()=>{tab='Game plan';render();content.scrollTop=0;});
   const focus=grades.filter(g=>g.met===false);
   review.textContent=focus.length?focus.length+' off target · Review plan':'Review all objectives';
   cards(feed,(focus.length?focus:grades).filter(g=>!can(g.key)).slice(0,2));
  }
  add(feed,'h3','Latest plays');
  showLog(feed,state.log.slice(0,6));
 }
 render();
 return panel;
}
