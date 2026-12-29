import {windowRead,shotStrip} from './bench-brief.js';
import {liveRead,focuses,benchRead} from './live-read.js';
import {signed,duration,tags} from './rotation.js';
import {cards} from './objective-view.js';
import {evaluate} from './objectives.js';

function trajectory(parent,add,margins){
 if(margins.length<2)return;
 const peak=Math.max(1,...margins.map(Math.abs));
 const points=margins.map((d,i)=>[4+i*292/(margins.length-1),33-d/peak*28]);
 const [x,y]=points.at(-1);
 const plot=add(parent,'div',null,'coach-plot');
 // Only computed numeric values enter the SVG.
 plot.innerHTML='<svg viewBox="0 0 300 66" role="img" aria-label="Margin from zero after each score. Low '+Math.min(...margins)+', high '+Math.max(...margins)+'"><path d="M4 33H296" stroke="#91abc4" stroke-dasharray="4 4"/><polyline fill="none" stroke="#75f4c8" stroke-width="3" stroke-linejoin="round" points="'+points.join(' ')+'"/><circle cx="'+x+'" cy="'+y+'" r="4" fill="#ffcc85"/></svg>';
}
export function coachView({add,tap,names,crew,lead,submit,render}){
 let scope='game',chosen=focuses[0];
 const open=new Set();
 return (parent,state,r,roster,final,time)=>{
  if(scope==='timeout'&&!state.log.some(e=>e.kind==='timeout'&&!e.void))scope='game';
  const read=liveRead(state,crew,r,scope,roster);
  const {score,timeout,fixes,keeps,bench}=read;
  const bar=add(parent,'div',null,'device-tools coach-scope');
  for(const [key,label] of [['game','Game'],['period','Period '+state.period],...(timeout?[['timeout','Since timeout']]:[])]){
   tap(bar,label,()=>{scope=key;render();},key===scope?'primary':'').setAttribute('aria-pressed',String(key===scope));
  }
  if(lead()&&!final){
   const picker=add(bar,'select');
   picker.setAttribute('aria-label','Timeout focus');
   for(const label of focuses)picker.add(new Option(label,label));
   picker.value=chosen;picker.onchange=()=>chosen=picker.value;
   tap(bar,'Mark timeout',()=>{
    if(!confirm('Mark “'+chosen+'” for all stations? This records a comparison point. The game clock stays unchanged.'))return;
    submit('timeout',{label:chosen,side:0});
   });
  }
  const top=add(parent,'div',null,'coach-top');
  const banner=add(top,'div',null,'coach-pulse');
  add(banner,'small',scope==='period'?'PERIOD '+state.period:scope==='timeout'?'SINCE TIMEOUT':'GAME MARGIN');
  add(banner,'strong',score.points.join(' – ')+'  ·  '+signed(score.margins.at(-1)));
  trajectory(banner,add,score.margins);
  add(banner,'small',score.run>=4?names[score.last]+' · '+score.run+' unanswered':'Margin after each score');
  const calls=add(top,'div',null,'coach-cues');
  function cue(title,item,cls){
   if(!item)return;
   const row=add(calls,'div',null,'coach-cue '+cls);
   add(row,'small',title);add(row,'b',item.title);add(row,'div',item.detail);
  }
  const recent=windowRead(state,crew,scope);
  cue(final?'Review':'Fix now',recent.fixes[0]||fixes[0],'fix');
  cue(final?'Strength':'Keep doing',keeps[0],'keep');
  const rotate=add(calls,'div',null,'coach-cue watch');
  add(rotate,'small','Rotation · full game');
  const player=add(rotate,'b'),evidence=add(rotate,'div');
  const fallback=add(calls,'div');
  function refreshRotation(x){
   const current=x===r?bench:benchRead(state.teams[0],x,roster);
   rotate.hidden=!current;
   if(current)player.textContent=current.title;
   fallback.hidden=!!current;
   return current?.detail||'';
  }
  time(evidence,refreshRotation);
  const grades=evaluate(crew,state);
  const target=grades.find(g=>g.met===false);
  if(target||(!fixes.length&&!recent.fixes.length&&!keeps.length)){
   fallback.className='coach-cue '+(target?'watch':'keep');
   add(fallback,'small',target?'Game plan · full game':'Game read');
   add(fallback,'b',target?.label||'No clear trend yet');
   add(fallback,'div',target?target.metric+' · '+target.value+' · Target '+target.direction.toLowerCase()+' '+target.target:'The next cue will appear here when the recorded plays support it.');
  }else fallback.remove();
  shotStrip(parent,add,names,recent.attempts);
  if(timeout){
   const row=add(parent,'div',null,'coach-marker');
   add(row,'b','P'+timeout.period+' timeout · '+timeout.focus);
   add(row,'span','Since then  '+timeout.points.join('–'));
   if(timeout.result)add(row,'small',timeout.result);
   if(timeout.ready)add(row,'small','Five scores before '+timeout.previous.join('–')+' · First five after '+timeout.next.join('–'));
  }
  function fold(key,label){
   const panel=add(parent,'details',null,'coach-more');
   add(panel,'summary',label);panel.open=open.has(key);
   panel.ontoggle=()=>{if(panel.isConnected){if(panel.open)open.add(key);else open.delete(key);}};
   return add(panel,'div',null,'intel-grid');
  }
  function card(grid,title){
   const el=add(grid,'div',null,'court-panel');add(el,'h3',title);return el;
  }
  function line(el,label,value){
   const row=add(el,'div',null,'intel-line');add(row,'b',label);return add(row,'small',value);
  }
  if(grades.length){
   const known=grades.filter(g=>g.met!=null),met=known.filter(g=>g.met);
   const goals=fold('goals','Game plan · '+(known.length?met.length+' of '+known.length+' graded targets '+(final?'met':'on target'):'Waiting for data'));
   goals.className='coach-targets';
   cards(goals,grades,null,final);
  }
  const extra=fold('score','Scoring & opponent tendencies');
  const edges=card(extra,names.join('  /  '));
  for(const [label,a,b] of read.edges)line(edges,label,a+'–'+b+' · '+signed(a-b));
  for(const [kind,label] of [['to','Turnovers'],['oreb','Offensive boards'],['paint','Paint touches']])
   line(edges,label,crew[kind]?read.teams.map(t=>t.total[kind]).join('–'):'Unassigned');
  for(const [i,s] of [read.ours,read.theirs].entries()){
   const el=card(extra,names[i]+' · shooting');
   line(el,'Shots located',s.mapped+' / '+s.fg.length);
   for(const z of s.zones.values())line(el,z.key,z.made+'/'+z.n+' · '+z.pts+' pts');
   for(const p of s.players.slice(0,3))line(el,'#'+p.key,p.made+'/'+p.n+' FG · '+p.threes+' threes · '+p.pts+' pts from field');
  }
  const other=[...fixes.slice(1),...keeps.slice(1)];
  if(other.length){
   const notes=card(extra,'Also worth a look');
   for(const v of other)line(notes,v.title,v.detail);
  }
  const benchGrid=fold('floor','Fouls, rest & lineups · full game');
  for(const [i,t] of r.teams.entries()){
   const el=card(benchGrid,names[i]+' · '+(final?'Last five':'On court'));
   if(t.floor.size!==5)add(el,'p','A complete five is needed for lineup plus/minus.');
   for(const j of t.floor){
    const pf=state.teams[i].players.get(j)?.foul||0;
    time(line(el,'#'+j+' '+(!i?roster.find(p=>p.jersey===j)?.name||'':'')),x=>{
     const p=x.teams[i].players.get(j);
     return duration(p.ms)+' · '+signed(p.net)+' ± · '+pf+' PF';
    });
   }
   for(const [j,p] of state.teams[i].players)if(!t.floor.has(j)&&p.foul>=3)line(el,'#'+j+' · bench',p.foul+' fouls');
   if(!i)for(const [j,p] of t.players)if(p.since!=null)time(line(el,'#'+j+' · rest'),x=>duration(x.elapsed-p.since));
   if(t.units.size){
    const units=card(benchGrid,names[i]+' · lineup results');
    for(const [key,u] of [...t.units].sort((a,b)=>b[1].for-b[1].against-a[1].for+a[1].against))
     time(line(units,key),x=>duration(x.teams[i].units.get(key).ms)+' · '+u.for+'–'+u.against+' · '+signed(u.for-u.against));
   }
  }
  const tactics=fold('tags','Play calls, coverages & matchups');
  for(const [kind,map] of Object.entries(read.scouting)){
   const el=card(tactics,tags[kind]+(kind==='call'?' · scored':' · allowed'));
   if(!map.size)add(el,'small',crew[kind]?'No tagged possessions':'Unassigned');
   for(const [label,v] of [...map].sort((a,b)=>(kind==='call'?-1:1)*(a[1].points/a[1].count-b[1].points/b[1].count)))
    line(el,label,v.points+' pts / '+v.count+' poss · '+(v.points/v.count).toFixed(2)+' PPP · '+Math.round(100*v.scores/v.count)+'% scored'+(v.count<4?' · Early sample':''));
  }
  add(parent,'small','Recorded plays only. Tactical cues require four tags. Lineup comparisons require two minutes per five.');
 };
}
