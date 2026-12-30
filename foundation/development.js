import {workout,workoutHistory} from './shooting-practice.js';
import {positionPlan,reportCard} from './player-card.js';
import {skillTest,testUnit} from './skill-test.js';
import {followUps,buildSession} from './training.js';
import {planEditor} from './practice-plan.js';
import {add,group,actions,field,button,submit,table} from './practice-ui.js';
import {skills,today,progress,attendanceSummary} from './practice-data.js';
import {assignments} from './roster-data.js';

export function development(ctx){
 const {area,team,season,players,records,write,screen,coach,uid}=ctx;
 const members=players.filter(p=>assignments(p).some(a=>a.team===team)||records.some(r=>r.data.team===team&&r.data.playerId===p.id));
 if(!members.length){add(area,'p','Open Players and add your roster first.');return;}
 members.sort((a,b)=>Number(b.status==='Active')-Number(a.status==='Active')||a.name.localeCompare(b.name));
 const options=members.map(p=>[p.id,p.name+' · '+(assignments(p).find(a=>a.team===team)?.jersey?'#'+assignments(p).find(a=>a.team===team).jersey:'Former team')+' · '+p.status]);
 const summary=followUps(records,team,season,today());
 const active=members.filter(p=>p.status==='Active'&&assignments(p).some(a=>a.team===team));
 const queue=active.filter(p=>summary.get(p.id)?.due).sort((a,b)=>summary.get(a.id).open[0].day.localeCompare(summary.get(b.id).open[0].day));
 const overview=group(area,'training-hero');
 add(overview,'small',team+'  /  '+season+'  /  PRIVATE');
 add(overview,'h2',queue.length?queue.length+' to check in with':'No goals due in the next 7 days');
 add(overview,'p','Active players · Overdue and next 7 days');
 const links=actions(overview);
 for(const p of queue.slice(0,3)){
  const goal=summary.get(p.id).open[0];
  button(links,p.name+' · '+goal.skill+' · '+goal.day,()=>select(p.id));
 }
 function select(id){ctx.player=id;ctx.home('Development');}
 const roster=add(area,'details');
 add(roster,'summary','Team progress · '+active.length+' active');
 for(const p of active){
  const row=group(roster,'training-player');
  const data=summary.get(p.id);
  button(row,p.name,()=>select(p.id));
  add(row,'div',(data?.met||0)+' met · '+(data?.open.length||0)+' open · '+(data?.focus||'No reviews or goals'));
 }
 const player=field(area,'Player','player',members.some(p=>p.id===ctx.player)?ctx.player:members[0].id,options);
 ctx.player=player.value;
 player.onchange=()=>{ctx.player=player.value;ctx.home('Development');};
 const person=members.find(p=>p.id===player.value);
 const all=records.filter(r=>r.data.playerId===person.id).sort((a,b)=>b.data.day.localeCompare(a.data.day));
 const goals=all.filter(r=>r.kind==='goal'),evaluations=all.filter(r=>r.kind==='evaluation');
 const attended=attendanceSummary(ctx.plans).find(r=>r.playerId===person.id);
 const cards=group(area,'p-kpis');
 for(const [name,value] of [['Open goals',goals.filter(r=>!progress(r.data).achieved).length],['Evaluations',evaluations.length],['Attendance',attended?.rate||'—']])
  add(add(cards,'div',name),'b',value);
 add(area,'p','Goals and reviews follow this player across teams and seasons. Attendance reflects the selected team and season.','p-muted');
 const profile=summary.get(person.id);
 const workouts=all.filter(r=>r.kind==='workout'&&r.data.team===team&&r.data.season===season).map(r=>r.data);
 const tools=actions(area);
 const current=season===ctx.current&&person.status==='Active'&&assignments(person).some(a=>a.team===team);
 if(current)button(tools,'Shooting workout',()=>workout(ctx,person),true);
 button(tools,'Player report',()=>reportCard(ctx,person,workouts,profile,attended,all));
 if(current)positionPlan(ctx,person,area);
 workoutHistory(area,workouts);
 if(profile?.focus){
  const focus=group(area,'training-focus');
  const goal=profile.open[0];
  add(focus,'small',team+'  /  '+season);
  add(focus,'h3',profile.focus+' · '+(goal?'Due '+goal.day:'Latest review'));
  add(focus,'p',goal?.action||profile.ratings.get(profile.focus)[0].action);
  if(season===ctx.current){
   add(focus,'p','Build a practice for this skill. The team plan leaves out player names and private notes.','p-muted');
   button(focus,'Plan 60 min · '+profile.focus,()=>planEditor(ctx,null,buildSession(profile.focus,60),ctx.day));
  }
  if(profile.ratings.size){
   add(focus,'h3','Skill changes · out of 5');
   for(const [skill,entries] of profile.ratings){
    const line=group(focus,'training-rating');
    const first=entries.at(-1),last=entries[0];
    add(line,'b',skill);
    const bar=add(line,'meter');bar.min=0;bar.max=5;bar.value=last.rating;bar.setAttribute('aria-label',skill);
    add(line,'div',(entries.length>1?first.rating+' → ':'')+last.rating+' · '+entries.length+' review'+(entries.length===1?'':'s'));
   }
  }
 }
 const row=actions(area);
 if(current){
  button(row,'Ten-rep test',()=>skillTest(ctx,person),true);
  button(row,'New goal',()=>editor('goal'));
  button(row,'New evaluation',()=>editor('evaluation'));
  button(row,'Season review',()=>editor('evaluation',null,true));
 }
 add(area,'h3','Development plan');
 if(!goals.length)add(area,'p','No goals recorded.');
 for(const item of goals){
  const g=item.data,{current,percent,achieved}=progress(g);
  const box=add(area,'article',null,'training-goal');
  add(box,'small',[g.team,g.season,g.skill,'Due '+g.day].join(' · '));
  add(box,'h3',g.title);
  add(box,'strong',current+' '+g.unit+' · Target '+g.target+' · '+(achieved?'Achieved':g.day<today()?'Overdue':'In progress'));
  const track=add(box,'progress');track.max=100;track.value=Math.max(0,Math.min(100,percent));
  track.setAttribute('aria-label','Progress toward '+g.title);
  add(box,'p','Baseline '+g.baseline+' · '+percent+'% toward target · '+coach(item.by));
  add(box,'p',g.action);
  if(g.log.length){
   const plot=group(box,'training-plot');
   plot.setAttribute('aria-label','First and most recent results');
   const points=[{day:'Start',value:g.baseline},...g.log.slice(-6)];
   const low=Math.min(g.target,...points.map(x=>x.value)),high=Math.max(g.target,...points.map(x=>x.value));
   for(const point of points){
    const col=group(plot,'training-column');
    add(col,'b',point.value);
    const bar=add(col,'div');
    bar.style.height=(5+50*(point.value-low)/(high-low))+'px';
    add(col,'div',point.day.slice(-5));
   }
   const details=add(box,'details');
   add(details,'summary','Progress history ('+g.log.length+')');
   table(details,['Date','Value','Coach','Notes'],g.log.slice().reverse().map(x=>[x.day,x.value,coach(x.by),x.note]));
  }
  if(g.unit===testUnit)button(box,'Retest · '+g.title,()=>skillTest(ctx,person,item),true);
  else button(box,'Log progress',()=>editor('entry',item));
 }
 add(area,'h3','Evaluation history');
 if(!evaluations.length)add(area,'p','No evaluations recorded.');
 for(const item of evaluations){
  const d=item.data,box=add(area,'article');
  add(box,'small',[d.day,d.team,d.season,coach(item.by)].join(' · '));
  add(box,'h3',(d.review==='season'?'Season review · ':'')+d.skill+' · '+d.rating+'/5');
  for(const [key,label] of [['strength','Strength'],['priority','Priority'],['action','Next step']]){
   add(box,'strong',label);
   add(box,'p',d[key]);
  }
 }
 function editor(kind,old,seasonReview=false){
  const form=screen(person.name+' · '+({goal:'New goal',entry:'Log progress',evaluation:seasonReview?'Season review':'New evaluation'})[kind]);
  add(form,'p','Staff with development access can read this. Leave out medical and private personal details. Check your entries before saving. Saved reviews and results are permanent.','p-muted');
  if(old){
   add(form,'h3',old.data.title+' · '+old.data.unit);
   field(form,'Date','day',today(),'date').required=true;
   field(form,'Current value','value','','number').required=true;
   field(form,'Progress note','note','','textarea',600);
   submit(form,'Save progress',async v=>{
    if(v.day>today()||v.day<(old.data.log.at(-1)?.day||''))throw Error('Use a date from the last entry through today.');
    await write('goal',{...old.data,log:[...old.data.log,{...v,value:Number(v.value),by:uid}]},old);
    ctx.home('Development');
   });
   return;
  }
  const goal=kind==='goal';
  if(seasonReview){
   add(form,'h3',team+' · '+season+' · Season summary');
   add(form,'p',(profile?.met||0)+' goals met · '+(profile?.open.length||0)+' open · '+workouts.length+' shooting workouts · Attendance '+(attended?.rate||'—'));
   add(form,'p','Review a priority skill, recognize a strength and set one offseason action.');
  }
  const grid=group(form);
  field(grid,'Development area','skill',seasonReview&&profile?.focus||skills[0],skills);
  field(grid,goal?'Target date':'Review date','day',today(),'date').required=true;
  if(goal){
   field(form,'Goal','title').required=true;
   const metrics=group(form);
   field(metrics,'Baseline','baseline','','number').required=true;
   field(metrics,'Target','target','','number').required=true;
   field(metrics,'Units','unit','','text',40).required=true;
  }else{
   field(form,'Rating','rating','3',[['1','1 · Introducing'],['2','2 · Emerging'],['3','3 · Consistent'],['4','4 · Advanced'],['5','5 · Mastered']]);
   field(form,'Strength','strength','','textarea',1000).required=true;
   field(form,'Development priority','priority','','textarea',1000).required=true;
  }
  field(form,goal?'Action plan':'Next step','action','','textarea',1000).required=true;
  submit(form,goal?'Save goal':'Save evaluation',async v=>{
   const data={...v,team,season,playerId:person.id};
   if(goal)Object.assign(data,{baseline:Number(v.baseline),target:Number(v.target),log:[]});
   else {data.rating=Number(v.rating);if(seasonReview)data.review='season';}
   await write(kind,data);
   ctx.home('Development');
  });
 }
}
