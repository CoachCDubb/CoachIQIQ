// Independent stations send events, not complete possession records.
import {grid,tools,editBoard} from '../offline-app/src/board-ui.js';
import {ruleValue} from '../offline-app/src/boards.js';
import {evaluate} from './objectives.js';
import {summarize} from './shared-data.js';
import {liveRead} from './live-read.js';
import {rotation} from './rotation.js';
const pair=(a,b)=>'Us '+a+' · Opponent '+b;
export function eventFacts(state,crew,read,log,grades,unit){
 const {teams,ours,theirs,score,timeout}=read;
 const totals=teams.map(t=>t.total);
 const data={};
 const both=fn=>pair(...totals.map(fn));
 if(crew.to)data.losses=[both(t=>t.to),'Recorded turnovers',['Shared stations record totals without a cause.']];
 if(crew.oreb&&crew.dreb)data.boards=[both(t=>t.oreb+t.dreb),'Recorded rebounds',['Offensive · '+both(t=>t.oreb),'Defensive · '+both(t=>t.dreb)]];
 if(crew.fg){
  data.shots=[both(t=>t.fg+'/'+t.fga),'Field goals made / attempted',['Threes · '+both(t=>t.three+'/'+t.threes)]];
  const attempts=[0,1].map(side=>log.filter(e=>e.kind==='fg'&&e.side===side).slice(0,5));
  data.recent=[...attempts.map((xs,i)=>(i?'Opponent':'We')+(xs.length?' made '+xs.filter(e=>e.made).length+' of '+xs.length:' have no shots recorded')),
   ['Last 5 shots per team, oldest to newest',...attempts.map((xs,i)=>(i?'Opponent':'Us')+' · '+(xs.map(e=>(e.made?'Made ':'Missed ')+e.value+'-pointer').reverse().join(' · ')||'No shots'))]];
  if(ours.mapped+theirs.mapped)data.paint=[pair(...[ours,theirs].map(t=>t.zones.get('Paint')?.pts||0)),'Only shots with a recorded location',['Locations recorded · '+pair(ours.mapped,theirs.mapped)]];
 }
 if(crew.ft)data.ft=[both(t=>t.ft+'/'+t.fta),'Free throws made / attempted',['Misses · '+both(t=>t.fta-t.ft)]];
 if(score.run)data.run=[(score.last?'Opponent':'Us')+' '+score.run+'–0','Unanswered points',['Scoring events only, in recorded order.']];
 for(const [k,metric,name] of [['players','pts','points'],['fouls','foul','fouls']]){
  const list=teams.flatMap((team,i)=>[...team.players].filter(([,t])=>t[metric]).map(([j,t])=>({n:t[metric],text:(i?'Their':'Our')+' #'+j+' · '+t[metric]+' '+(t[metric]===1?name.slice(0,-1):name)}))).sort((a,b)=>b.n-a.n);
  if(list.length)data[k]=[list[0].text,'Player '+name+' in this view',list.map(x=>x.text)];
 }
 if(grades.length)data.goals=[grades.filter(g=>g.met).length+' of '+grades.length+' on target','Game plan',grades.map(g=>g.label+' · '+(g.value??'Waiting')+' · '+g.direction+' '+g.target)];
 if(timeout)data.since=[pair(...timeout.points),'Since timeout · full game',[timeout.focus]];
 if(unit)data.five=[pair(...unit.points),'Since last substitution · full game',[unit.five.map(j=>'#'+j).join(' · ')]];
 const plays=[...read.scouting.call].sort((a,b)=>b[1].count-a[1].count).map(([key,v])=>key+' · scored on '+v.scores+' of '+v.count);
 if(plays.length)data.plays=[plays[0],'Tagged play calls',plays];
 const tags=['deflection','charge','loose','paint','stl','blk','ast'].filter(k=>crew[k]).map(k=>({deflection:'Deflections',charge:'Charges taken',loose:'Loose balls',paint:'Paint touches',stl:'Steals',blk:'Blocks',ast:'Assists'})[k]+' · '+both(t=>t[k]));
 if(tags.length)data.tags=[tags[0],'Assigned stats',tags];
 return data;
}
export function eventBoard(parent,{store,view,change,state,crew,scope,read,unit,editable}){
 const config=store.read();
 let log=state.log.filter(e=>!e.void);
 if(view==='half'){
  log=log.filter(e=>e.period<=2);
  const half=summarize(log);
  half.spots=state.spots;
  read=liveRead(half,crew,rotation(half.log));
  unit=null;
 }else if(scope==='period')log=log.filter(e=>e.period===state.period);
 else if(scope==='timeout')log=log.slice(0,log.findIndex(e=>e.kind==='timeout'));
 const data=eventFacts(state,crew,read,log,evaluate(crew,{...state,teams:read.teams,log}),unit);
 const flags=new Set();
 for(const [id,card,value] of [['run','run',read.score.last?read.score.run:0],['late','fouls',Math.max(0,...[...read.teams[0].players.values()].map(p=>p.foul))],['periodLoss','losses',log.filter(e=>e.period===state.period&&e.kind==='to'&&e.side===0).length]]){
  const [mode,n]=ruleValue(config,id);
  if(view==='half'&&id==='periodLoss'&&state.period>2)continue;
  if(mode==='off'||value<n||!data[card])continue;
  flags.add(card);
  if(id==='periodLoss')data.losses[1]=value+' turnover'+(value===1?'':'s')+' by us in period '+state.period;
  if(id==='late'){
   const leaders=[...read.teams[0].players].filter(([,p])=>p.foul===value).map(([j])=>'#'+j);
   data.fouls[0]='Our '+leaders.join(' and ')+' · '+value+' foul'+(value===1?'':'s')+(leaders.length>1?' each':'');
  }
 }
 const el=document.createElement('div');
 el.className='event-board';
 el.innerHTML=tools(view,editable)+'<small>'+(view==='half'?'Periods 1–2':'Recorded events')+' · Tap a card for details</small>'+grid(config[view],data,flags);
 if(el.querySelector('[data-card=recent]'))el.querySelector('[data-card=recent] .cb-label').textContent='Recent shots';
 for(const b of el.querySelectorAll('[data-board-view]'))b.onclick=()=>change(b.dataset.boardView);
 const edit=el.querySelector('[data-board-edit]');
 if(edit)edit.onclick=()=>editBoard(store,{view,saved:()=>change(view)});
 parent.append(el);
}
