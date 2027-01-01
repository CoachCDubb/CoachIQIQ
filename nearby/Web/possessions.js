import {clean,delivery} from '../../offline-app/dist/boards.js';
import {facts,highlightCards} from '../../offline-app/dist/board-data.js';
import {boardReader,evaluate} from '../../offline-app/dist/alerts.js';
import {summarize} from '../../foundation/shared-data.js';
import {publicGoals,evaluate as grade} from '../../foundation/objectives.js';

import {activeTag,outcome} from './notes.js';
export function graded(g,goals,half=false){
 const inside=e=>!half||e.period<=2;
 const state=summarize(g.events.filter(inside));
 for(const n of g.notes||[])if(n.kind==='grade'&&!n.void&&inside(n))state.log.unshift({kind:'goal'+n.index,answer:n.answer});
 return grade({goals:publicGoals(goals),fg:true,ft:true,to:true,ast:true,oreb:true,dreb:true,foul:true,stl:true,blk:true,
  ...(g.effort?{paint:true,deflection:true,charge:true,loose:true}:{})},state);
}
export function goalLine(o){
 const unit=o.metric.endsWith('%')?'%':'';
 return o.label+' · '+o.direction+' '+o.target+unit+' · '+(o.value==null?'No grade yet':'Now '+o.value+unit)+(o.detail?' · '+o.detail:'');
}
// Derive the website's possession view from the single authoritative log.
// Rebounds extend or end a trip. An assist, block or steal never adds a trip.
export function tracker(g){
 const technicalFreeThrows=[],possessions=[],linked=new Map(),reportCheckpoints=[];
 for(const n of g.notes||[])if(!n.void&&n.kind==='tag'){
  if(!linked.has(n.play))linked.set(n.play,[]);
  linked.get(n.play).push(n);
 }
 let lineup=[],p,paint=false,prior;
 for(const e of g.events){
  if(e.void)continue;
  if(e.technical){technicalFreeThrows.push({side:e.side?'opponent':'our',jersey:e.player,made:e.made,period:e.period,time:e.time,boundarySequence:possessions.length});continue;}
  if(e.kind==='sub'){lineup=e.five;continue;}
  if(e.kind==='period'){prior=p=null;paint=false;continue;}
  if(e.kind==='paint'){paint=e.side;continue;}
  if(['oreb','dreb'].includes(e.kind)){
   if(p&&prior&&!prior.made&&prior.kind!=='to'&&(e.side===p.side)===(e.kind==='oreb')){
    const s=p.playEvents.at(-1);
    if(!s.rebound){
     s.rebound=e.kind==='oreb'?'offensive':'defensive';
     if(e.kind==='oreb'){p.offensiveRebounds++;p.playEvents.push({type:'offensiveRebound',jersey:e.player});}
     else p=null;
    }
   }
   prior=null;continue;
  }
  if(!outcome(e))continue;
  const continuation=p&&e.side===p.side&&(p.playEvents.at(-1)?.type==='offensiveRebound'||
   e.kind==='ft'&&prior&&!prior.endTrip&&(prior.kind==='ft'||prior.kind==='fg'&&prior.made));
  if(!continuation){
   p={start:e.time,teamSide:e.side?'defense':'offense',side:e.side,sequence:possessions.length+1,period:e.period,lineup,points:0,playEvents:[],situations:[],offensiveRebounds:0};
   possessions.push(p);
  }
  p.time=e.time;
  if(paint===e.side){p.paintTouch=true;p.playEvents.push({type:'paintTouch'});}
  paint=false;
  for(const n of linked.get(e.id)||[])if(activeTag(n,e)){
   if(n.label==='Transition')p.transition=true;
   if(n.label==='Right-hand drive')p.rightHandDrive=true;
   if(!p.situations.includes(n.label))p.situations.push(n.label);
  }
  if(e.kind==='to')p[e.side?'forcedTurnover':'turnover']=true;
  p.points+=e.made?e.value:0;
  const type=e.kind==='ft'?(e.made?'ftMade':'ftMiss'):e.kind==='to'?(e.side?'turnoverForced':'turnoverCommitted'):(e.made?'made':'miss')+e.value;
  p.playEvents.push({type,jersey:e.player,spot:e.spot});
  prior=e;
 }
 for(const n of g.notes||[])if(!n.void&&n.kind==='timeout')reportCheckpoints.push({kind:'timeout',boundarySequence:possessions.filter(x=>x.time<=n.at).length,snapshot:{technicalEventCount:technicalFreeThrows.filter(t=>t.time<=n.at).length}});
 const draft={playEvents:[]};
 for(const e of g.events)if(!e.void&&e.kind==='foul'){
  const side=e.side?'offense':'defense';
  const trip=possessions.find(x=>x.period===e.period&&x.teamSide===side&&x.time>=e.time)||possessions.findLast(x=>x.period===e.period&&x.teamSide===side);
  if(trip)trip.playEvents.push({type:'foulRetained',jersey:e.player});
 }
 return {team:g.team,opponent:g.opponent,period:g.period,possessions,lineup,draft,gameFormat:'Quarters',objectives:[],technicalFreeThrows,trackingGaps:(g.marks||[]).filter(m=>m.kind==='gap').map(m=>({...m,boundarySequence:possessions.filter(p=>p.time<=m.at).length})),scoreAdjustments:[],reportCheckpoints,tracking:{manualBoard:true},status:g.final?'final':'live',layout:clean(g.layout)};
}
boardReader(g=>g.layout);
export function insight(g,view,goals){
 const source=tracker(g),config=source.layout,half=view==='half';
 const data=facts(source,view),lines=graded(g,goals,half).map(goalLine);
 const counts=new Map();
 for(const p of source.possessions)if(!half||p.period<=2)for(const name of p.situations){
  const k=(p.side?'Defense':'Offense')+' · '+name;
  counts.set(k,(counts.get(k)||0)+1);
 }
 const tags=[...counts].map(([k,v])=>k+' · '+v);
 if(tags.length)data.tags=[tags[0],'Tagged possessions',tags.slice(1)];
 if(lines.length)data.goals=[lines[0],lines.length+(lines.length===1?' game objective':' game objectives'),lines.slice(1)];
 const teams=summarize(g.events.filter(e=>!half||e.period<=2)).teams;
 const fouls=teams.flatMap((t,i)=>[...t.players].filter(([,x])=>x.foul).map(([j,x])=>({n:x.foul,text:(i?'Their':'Our')+' #'+j+' · '+x.foul+(x.foul===1?' foul':' fouls')}))).sort((a,b)=>b.n-a.n);
 if(fouls.length)data.fouls=[fouls[0].text,'Personal fouls',fouls.slice(1).map(x=>x.text)];
 if(!source.possessions.length)data.boards[1]='Game totals';
 data.boards[0]=teams.map((t,i)=>(i?'Opponent ':'Us ')+(t.total.oreb+t.total.dreb)).join(' · ');
 const alerts=half?[]:evaluate(source).filter(h=>delivery(config,h,source)!=='off');
 return {data,config,alerts,source,flags:highlightCards(data,alerts)};
}
