import {rotation,signed} from './rotation.js';
import {liveRead} from './live-read.js';
import {evaluate} from './objectives.js';

// Shared logs are newest first. Keep attempts distinct from possessions.
// A lineup stint ends on our substitution, even if the same five later return.
export function stint(state){
 const five=[...state.teams[0].five];
 if(five.length!==5)return null;
 const points=[0,0];
 for(const e of state.log){
  if(e.void)continue;
  if(e.kind==='sub'&&e.side===0)return {five,points,margin:points[0]-points[1]};
  if(e.made&&(e.kind==='fg'||e.kind==='ft'))points[e.side]+=e.value;
 }
 return null;
}

export function windowRead(state,crew,scope){
 const active=state.log.filter(e=>!e.void);
 const marker=active.findIndex(e=>e.kind==='timeout');
 const log=scope==='period'?active.filter(e=>e.period===state.period):
  scope==='timeout'&&marker>=0?active.slice(0,marker):active;
 const attempts=[0,1].map(side=>log.filter(e=>e.kind==='fg'&&e.side===side).slice(0,6).reverse());
 const recent=log.filter(e=>['fg','ft','to','oreb','dreb'].includes(e.kind)).slice(0,18);
 const rebounds=recent.filter(e=>e.kind==='dreb'&&e.side===0||e.kind==='oreb'&&e.side===1);
 const second=rebounds.filter(e=>e.side===1).length;
 const threes=attempts[1].filter(e=>e.made&&e.value===3).length;
 const run=log.filter(e=>e.made&&(e.kind==='fg'||e.kind==='ft'));
 let unanswered=0;
 for(const play of run){
  if(play.side!==run[0].side)break;
  unanswered+=play.value;
 }
 const fixes=[];
 if(crew.oreb&&crew.dreb&&second>=3&&second*2>=rebounds.length)fixes.push({
  title:'Put a body on the first crasher',detail:'They grabbed '+second+' of the last '+rebounds.length+' recorded rebounds at our end in this stretch.'});
 if(threes>=3)fixes.push({title:'Call out shooters early',detail:'They made '+threes+' threes in their last '+attempts[1].length+' field goal attempts.'});
 if(unanswered>=6&&run[0].side===1)fixes.push({title:'Get organized before the first pass',detail:unanswered+' unanswered points allowed. Show the ball handler a second outlet.'});
 if(attempts[0].length===6&&!attempts[0].some(e=>e.made))fixes.push({
  title:'Create a look at the rim',detail:'No makes on our last six field goal attempts. Try a cut behind the help.'});
 return {attempts,fixes,unanswered,leader:run[0]?.side};
}

export function shotStrip(parent,add,names,attempts){
 const strip=add(parent,'div',null,'form-shots');
 add(strip,'small','LAST 6 FIELD GOALS PER TEAM   /   NEWEST ON RIGHT');
 for(const [i,list] of attempts.entries()){
  const row=add(strip,'div');
  add(row,'strong',names[i]);
  add(row,'b',list.length?list.filter(e=>e.made).length+' / '+list.length:'—');
  for(let n=list.length;n<6;n++)add(row,'span','·');
  for(const shot of list){
   const dot=add(row,'span',shot.made?'+'+shot.value:'×',shot.made?'hit':'miss');
   dot.title=(shot.player?'#'+shot.player+' · ':'')+(shot.made?'Made ':'Missed ')+shot.value+' PT';
   dot.setAttribute('aria-label',dot.title);
  }
 }
}

export function openBrief({panel,add,tap,names,crew,read,go}){
 const dialog=add(panel,'dialog',null,'bench-brief');
 dialog.setAttribute('aria-label','Huddle');
 const bar=add(dialog,'div',null,'brief-bar');
 add(bar,'strong','Huddle');
 tap(bar,'Back to board',()=>dialog.close(),'primary');
 const status=add(dialog,'div',null,'brief-status');
 status.setAttribute('role','status');
 const tabs=add(dialog,'div',null,'brief-tabs');
 const body=add(dialog,'div',null,'brief-body');
 let scope='period';
 const choices=['Period','Game','Since timeout'].map((label,i)=>tap(tabs,label,()=>{
  scope=['period','game','timeout'][i];refresh();dialog.scrollTop=0;
 }));
 const links=add(dialog,'div',null,'brief-links');
 for(const [label,target] of [['Coach breakdown','Coach'],['Review plays','Play log'],['Box details','Box score']]){
  tap(links,label,()=>{dialog.close();go(target);});
 }
 add(dialog,'p','Uses logged plays. Opening Huddle leaves the clock running if it was started. Mark a timeout in Coach to compare the next stretch.');
 function refresh(){
  const {state,source,roster,wakeStatus}=read();
  const hasMarker=state.log.some(e=>e.kind==='timeout'&&!e.void);
  if(scope==='timeout'&&!hasMarker)scope='period';
  choices[2].hidden=!hasMarker;
  choices[0].textContent='Period '+state.period;
  choices.forEach((b,i)=>b.setAttribute('aria-pressed',String(scope===['period','game','timeout'][i])));
  const pending=wakeStatus||source.failed||source.cached||source.busy||source.pending.length||!navigator.onLine;
  status.textContent=pending?'Check sync · This read may be incomplete.':'Full score · '+names[0]+' '+state.teams[0].total.pts+' – '+state.teams[1].total.pts+' '+names[1];
  status.classList.toggle('incomplete',!!pending);
  body.replaceChildren();
  const readout=liveRead(state,crew,rotation(state.log),scope,roster);
  const recent=windowRead(state,crew,scope);
  const {points,run,last}=readout.score;
  const banner=add(body,'div',null,'brief-hero');
  add(banner,'small',choices.find(b=>b.getAttribute('aria-pressed')==='true').textContent.toUpperCase()+'  /  MARGIN '+signed(points[0]-points[1]));
  add(banner,'strong',points.join(' – '));
  add(banner,'div',run>=4?names[last]+' · '+run+' unanswered':'Recorded points in this stretch');
  const calls=add(body,'div',null,'brief-calls');
  function cue(label,item,cls){
   const card=add(calls,'div',null,'coach-cue '+cls);
   add(card,'small',label);add(card,'b',item.title);add(card,'div',item.detail);
  }
  const next=recent.fixes[0]||readout.fixes[0];
  if(next)cue('NEXT PLAY',next,'fix');
  if(readout.keeps.length)cue('KEEP DOING',readout.keeps[0],'keep');
  if(!next&&!readout.keeps.length)cue('NEXT PLAY',{title:'No clear trend yet',detail:'Use the shot sequence below and confirm matchups.'},'keep');
  const goal=evaluate(crew,state).find(g=>g.met===false);
  if(goal)cue('GAME PLAN · FULL GAME',{title:goal.label,detail:goal.metric+' · '+goal.value+' · Target '+goal.direction.toLowerCase()+' '+goal.target},'watch');
  if(readout.bench)cue('ROTATION · FULL GAME',readout.bench,'watch');
  shotStrip(body,add,names,recent.attempts);
  const unit=stint(state);
  if(unit){
   const card=add(body,'div',null,'brief-unit');
   add(card,'small','CURRENT FIVE · SINCE LINEUP CHANGE');
   add(card,'b',unit.five.map(j=>'#'+j).join('   ')+'   /   '+unit.points.join('–')+' ('+signed(unit.margin)+')');
  }
 }
 dialog.refresh=refresh;dialog.onclose=()=>dialog.remove();
 refresh();dialog.showModal();
}
