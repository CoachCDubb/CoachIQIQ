import {bestFivePanel,sharedFives} from '../offline-app/src/best-five.js';
import {eventBoard} from './event-board.js';
import {windowRead,shotStrip,stint} from './bench-brief.js';
import {liveRead,focuses} from './live-read.js';
import {duration,tags} from './rotation.js';
import {cards} from './objective-view.js';
import {evaluate} from './objectives.js';

export function coachView({boardStore,add,tap,names,crew,lead,submit,render}){
 let view='live',scope='game',chosen=focuses[0];
 const open=new Set(),fiveView={};
 return (parent,state,r,roster,final,time)=>{
  if(scope==='timeout'&&!state.log.some(e=>e.kind==='timeout'&&!e.void))scope='game';
  const read=liveRead(state,crew,r,scope,roster);
  const {score,timeout}=read;
  const bar=add(parent,'div',null,'device-tools coach-scope');
  for(const [key,label] of [['game','Game'],['period','Period '+state.period],...(timeout?[['timeout','Since timeout']]:[])]){
   tap(bar,label,()=>{scope=key;if(view==='half')view='live';render();},key===scope?'primary':'').setAttribute('aria-pressed',String(key===scope));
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
  const top=add(parent,'div',null,'event-heading');
  const banner=add(top,'div',null,'coach-pulse');
  add(banner,'small',scope==='period'?'Period '+state.period:scope==='timeout'?'Since timeout':'Score');
  add(banner,'strong',score.points.join(' – '));
  add(banner,'small',names.join(' / '));
  bestFivePanel(parent,sharedFives(state.log),{ui:fiveView,five:[...state.teams[0].five],roster});
  const recent=windowRead(state,crew,scope);
  const grades=evaluate(crew,state);
  eventBoard(parent,{store:boardStore,view,state,crew,scope,read,unit:stint(state),editable:!final,
   change:v=>{view=v;if(view==='half')scope='game';render();}});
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
  shotStrip(extra,add,names,recent.attempts);
  const edges=card(extra,names.join('  /  '));
  for(const [label,a,b] of read.edges)line(edges,label,a+'–'+b);
  for(const [kind,label] of [['to','Turnovers'],['oreb','Offensive boards'],['paint','Paint touches']])
   line(edges,label,crew[kind]?read.teams.map(t=>t.total[kind]).join('–'):'Unassigned');
  for(const [i,s] of [read.ours,read.theirs].entries()){
   const el=card(extra,names[i]+' · shooting');
   line(el,'Shots located',s.mapped+' / '+s.fg.length);
   for(const z of s.zones.values())line(el,z.key,z.made+'/'+z.n+' · '+z.pts+' pts');
   for(const p of s.players.slice(0,3))line(el,'#'+p.key,p.made+'/'+p.n+' FG · '+p.threes+' threes · '+p.pts+' pts from field');
  }
  const benchGrid=fold('floor','Fouls, rest & lineups · full game');
  for(const [i,t] of r.teams.entries()){
   const el=card(benchGrid,names[i]+' · '+(final?'Last five':'On court'));
   if(t.floor.size!==5)add(el,'p','Select all five players to see how the score changes while they play together.');
   for(const j of t.floor){
    const pf=state.teams[i].players.get(j)?.foul||0;
    time(line(el,'#'+j+' '+(!i?roster.find(p=>p.jersey===j)?.name||'':'')),x=>{
     const p=x.teams[i].players.get(j);
     return duration(p.ms)+' · '+pf+(pf===1?' foul':' fouls');
    });
   }
   for(const [j,p] of state.teams[i].players)if(!t.floor.has(j)&&p.foul>=3)line(el,'#'+j+' · bench',p.foul+' fouls');
   if(!i)for(const [j,p] of t.players)if(p.since!=null)time(line(el,'#'+j+' · rest'),x=>duration(x.elapsed-p.since));
   if(t.units.size){
    const units=card(benchGrid,names[i]+' · lineup results');
    for(const [key,u] of [...t.units].sort((a,b)=>b[1].for-b[1].against-a[1].for+a[1].against))
     time(line(units,key),x=>duration(x.teams[i].units.get(key).ms)+' · '+u.for+'–'+u.against);
   }
  }
  const tactics=fold('tags','Play calls, coverages & matchups');
  for(const [kind,map] of Object.entries(read.scouting)){
   const el=card(tactics,tags[kind]+(kind==='call'?' · scored':' · allowed'));
   if(!map.size)add(el,'small',crew[kind]?'No tagged possessions':'Unassigned');
   for(const [label,v] of [...map].sort((a,b)=>(kind==='call'?-1:1)*(a[1].points/a[1].count-b[1].points/b[1].count)))
    line(el,label,v.points+(v.points===1?' point in ':' points in ')+v.count+(v.count===1?' possession · ':' possessions · ')+(v.points/v.count).toFixed(2)+' points per possession · '+Math.round(100*v.scores/v.count)+'% scored'+(v.count<4?' · Early sample':''));
  }
  add(parent,'small','Recorded plays only. Tactical cues require four tags. Lineup comparisons require two minutes per five.');
 };
}
