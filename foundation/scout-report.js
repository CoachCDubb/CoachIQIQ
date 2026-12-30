import {matchupPanel} from './matchup-prep.js';
import {patternBoard,reportPreview} from './scout-board.js';
import {add,button,group,field,table} from './practice-ui.js';
import {court} from '../offline-app/dist/court.js';
import {intelligence,draftPlan,starter,readiness} from './scout-intel.js';

const pct=(n,d)=>d?Math.round(n*100/d)+'%':'—';
const split=s=>s.total?s.made+'/'+s.total+' · '+pct(s.made,s.total):'—';
const diff=n=>n>0?'+'+n:String(n);
const fold=(root,label)=>{
 const box=add(root,'details');add(box,'summary',label);return box;
};
function choice(root,title,note,cue){
 const label=add(root,'label',null,'prep-choice');
 const check=add(label,'input');check.type='checkbox';
 const text=add(label,'span');
 add(text,'b',title);
 if(note)add(text,'small',note);
 add(text,'span',cue);
 return check;
}
function chart(root,shots){
 if(!shots.length)return;
 const view=group(root,'prep-court');
 // Only validated numeric coordinates and normalized make/miss types reach SVG.
 view.innerHTML=court(shots);
 add(view,'small','● Made   × Missed · Reference court');
}
function tactics(root,report){
 const {us,them,edges,usable}=report;
 if(!usable.length)return;
 if(report.tactics.length){
  const tags=fold(root,'Play calls & defensive coverages');
  add(tags,'p','For each play we called, see the points we scored. For each defense or opponent play, see the points we allowed.');
  table(tags,['Action','Games','Tags','Pts / tag','Film cue'],report.tactics.map(t=>[t.label,t.games,t.n,t.rate.toFixed(2),t.cue]));
  add(tags,'small','Suggestions require 8 tags over at least 2 games. Review outcomes below 0.90 or at least 1.10 points per tag. Tags may overlap.');
 }
 const shot=fold(root,'Shooting comparison');
 table(shot,['Side','FG','2PT','3PT','FT','3PT share'],[['Opponent',them],['Us',us]].map(([name,s])=>
  [name,split(s.fg),split(s.two),split(s.three),split(s.ft),pct(s.three.total,s.fg.total)]));

 const edge=fold(root,'Where we gained or lost points');
 for(const e of report.recurring)add(edge,'p',(e.season||'Unlabeled season')+' · '+e.label+' · '+e.key+' in '+e.count+' of '+e.total+' comparable single-tracker games.');
 table(edge,['Category','Net points','Ahead','Behind'],edges.map(e=>[e.label,diff(e.net),e.ahead+' games',e.behind+' games']));
 add(edge,'p','Net points are our total minus theirs across the matching logs.');
}
function playerChoices(root,usable,changed){
 if(!usable.length)return ()=>[];
 const games=usable.filter(r=>r.players.length);
 if(!games.length){add(root,'p','No opponent stats were linked to jersey numbers. Add matchups in the game plan.');return ()=>[];}
 add(root,'h3','Check opponent jersey numbers');
 add(root,'small','One meeting at a time. Check jersey numbers and roles against the current roster before using a matchup.');
 const picker=field(root,'Personnel from','meeting','0',games.map((r,i)=>[String(i),r.match.day+' · '+r.match.site+' · '+r.match.us+'–'+r.match.them]));
 const area=group(root,'prep-players');
 let chosen=[];
 function draw(){
  area.replaceChildren();chosen=[];
  const r=games[Number(picker.value)];
  if(r.missing)add(area,'p',r.missing+' opponent points without a jersey.');
  const list=group(area,'prep-list');
  const more=r.players.length>3?fold(area,'More personnel · '+(r.players.length-3)):null;
  for(const [i,p] of r.players.entries()){
   const el=choice(i<3?list:more,p.player+' · '+p.pts+' pts',p.role+' · '+p.fg.made+'/'+p.fg.total+' FG · '+p.three.made+'/'+p.three.total+' 3PT · '+p.ft.made+'/'+p.ft.total+' FT',p.coverage);
   chosen.push([el,p]);el.onchange=changed;
   const pairs=r.pairs.filter(t=>t.rival===p.jersey);
   if(p.mapped.length||pairs.length){
    const film=fold(i<3?list:more,p.player+' · Shot map & matchups');
    if(p.mapped.length){
     add(film,'small',p.mapped.length+' of '+p.fg.total+' field goal attempts located');
     chart(film,p.mapped);
    }
    if(pairs.length){
     table(film,['Our defender','Tags','Points allowed','Pts / tag'],pairs.map(t=>['#'+t.defender,t.n,t.pts,(t.pts/t.n).toFixed(2)]));
     add(film,'small','Historical jerseys from this game only. Confirm both players before assigning.');
    }
   }
  }
 }
 let selected=picker.value;
 picker.onchange=()=>{
  if(chosen.some(([el])=>el.checked)&&!confirm('Changing the personnel game will clear selected matchups. Continue?')){picker.value=selected;return;}
  selected=picker.value;draw();changed();
 };
 draw();
 return ()=>chosen.filter(([el])=>el.checked).map(([,p])=>p);
}
function choices(root,report,record,edit){
 const options=report?.signals||[];
 const cues=[...options,...starter().filter(s=>!options.some(o=>o.title===s.title))];
 add(root,'h3',options.length?'Suggested priorities':'Pick your priorities');
 add(root,'small','Select cues to add to the team brief. Review the suggested targets before saving. Execution % uses operator yes/no entries.');
 let more;
 const checks=cues.map((s,i)=>{
  if(i===3)more=fold(root,'More priorities');
  const saved=record?.data.goals.find(g=>g.label===s.title);
  const goal=saved||s.goal;
  const el=choice(more||root,s.title,s.proof,s.cue+' · '+(saved?'Existing target · ':'')+goal.metric+' '+goal.direction.toLowerCase()+' '+goal.target+(goal.metric.endsWith('%')?'%':''));
  el.onchange=changed;
  return el;
 });
 const players=playerChoices(root,report?.usable||[],changed);
 const dock=group(root,'prep-dock');
 const status=add(dock,'p','','p-muted');status.setAttribute('role','status');
 const review=button(dock,'Review draft',()=>{
  try{edit(draftPlan(record?.data,cues.filter((_,i)=>checks[i].checked),players()),record?.version||0);}
  catch(e){status.textContent=e.message;}
 },true);
 function changed(){
  const n=checks.filter(el=>el.checked).length,m=players().length;
  review.disabled=!n&&!m;
  status.textContent=n+' priorities · '+m+' matchups selected. '+(record?'Existing notes and same-label objectives stay in place. ':'')+'Nothing changes until you save.';
 }
 changed();
}
export function quickStart(root,record,edit){
 const area=fold(root,'Quick plan · choose priorities');
 choices(area,null,record,edit);
}
export function opponentReport(root,rows,record,edit,game){
 const menu=field(root,'Meetings to analyze','range',String(Math.min(rows.length,3)),
  [...new Set([1,3,5,rows.length].filter(n=>n<=rows.length))].sort((a,b)=>a-b).map(n=>[String(n),n===1?'Last meeting':'Last '+n+' meetings']));
 const output=group(root,'prep-output');
 function draw(){
  output.replaceChildren();
  const r=intelligence(rows.slice(0,Number(menu.value)));
  const banner=group(output,'prep-banner');
  add(banner,'small','OPPONENT SCOUT  /  '+r.rows.at(-1).match.day+' → '+r.rows[0].match.day);
  add(banner,'h2',r.rows[0].match.opponent);
  add(banner,'div',r.stats.record+' W–L–T · We scored '+r.stats.us+' per game · They scored '+r.stats.them);
  add(output,'p',r.usable.length+' of '+r.rows.length+' usable backups or shared logs. Score-only results count toward averages. '+(r.usable.length<3?'Small sample. Verify on film.':''),'p-muted');
  matchupPanel(output,r);
  patternBoard(output,r);
  reportPreview(output,r,game);
  if(game.us==null)choices(output,r,record,edit);
  tactics(output,r);
  const logs=fold(output,'Game evidence & tactical tags');
  add(logs,'small','Tags can overlap. Shared tags use points per entry. Single-tracker actions use points per possession.');
  for(const g of r.rows){
   add(logs,'h3',g.match.day+' · '+g.match.us+'–'+g.match.them);
   if(g.reason){add(logs,'p',g.reason);continue;}
   add(logs,'small',g.source+' · Opponent '+split(g.them.fg)+' FG · '+g.missing+' points without a jersey');
   if(g.players.length)table(logs,['Opponent','PTS','FG','3PT','FT'],g.players.map(p=>[p.player,p.pts,split(p.fg),split(p.three),split(p.ft)]));
   if(g.actions.length)table(logs,['Tag','Count','Points','Pts / entry'],g.actions);
  }
 }
 let previous=menu.value;
 menu.onchange=()=>{
  if(output.querySelector('input:checked')&&!confirm('Changing meetings will clear your selections. Continue?')){menu.value=previous;return;}
  previous=menu.value;draw();
 };
 draw();
}
export function setupStatus(root,game,data,assign,coach){
 const box=group(root,'prep-ready');
 const missing=data.matchups.filter(m=>!m.defender).length;
 add(box,'h3','Pregame check');
 const done=data.tasks.filter(t=>t.done).length;
 const states=data.goals.map(g=>readiness(game.crew,g,coach));
 const ready=states.filter(s=>s==='Automatic'||s.startsWith('Operator assigned')).length;
 const progress=group(box,'prep-progress');
 for(const [label,count,total] of [['Defenders',data.matchups.length-missing,data.matchups.length],['Objectives ready',ready,data.goals.length],['Tasks done',done,data.tasks.length]]){
  const item=group(progress,'prep-count');
  add(item,'small',label);add(item,'b',total?count+' / '+total:'—');
  if(total){const meter=add(item,'progress');meter.max=total;meter.value=count;meter.setAttribute('aria-label',label);}
 }
 add(box,'p',missing?missing+' matchups using team coverage.':data.matchups.length?'All matchups have defenders.':'No individual matchups yet.');
 if(data.goals.length){
  for(const [i,g] of data.goals.entries()){
   const row=group(box,'prep-state');
   add(row,'strong',g.label);add(row,'span',states[i]);
  }
  add(box,'small','Only published objectives reach shared iPads. Assign an operator for manual measures. Automatic grading requires the underlying stats.');
 }
 if(assign)button(box,'Assign stats & objectives',assign,true);
}
