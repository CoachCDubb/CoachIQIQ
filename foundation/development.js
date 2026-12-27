import {add,group,actions,field,button,submit,table} from './practice-ui.js';
import {skills,today,progress,attendanceSummary} from './practice-data.js';
import {assignments} from './roster-data.js';

export function development(ctx){
 const {area,team,season,players,records,write,screen,coach,uid}=ctx;
 const members=players.filter(p=>assignments(p).some(a=>a.team===team)||records.some(r=>r.data.team===team&&r.data.playerId===p.id));
 if(!members.length){add(area,'p','Add players in the program directory first.');return;}
 members.sort((a,b)=>Number(b.status==='Active')-Number(a.status==='Active')||a.name.localeCompare(b.name));
 const options=members.map(p=>[p.id,p.name+' · '+(assignments(p).find(a=>a.team===team)?.jersey?'#'+assignments(p).find(a=>a.team===team).jersey:'Former team')+' · '+p.status]);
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
 const row=actions(area);
 if(season===ctx.current&&person.status==='Active'&&assignments(person).some(a=>a.team===team)){
  button(row,'New goal',()=>editor('goal'),true);
  button(row,'New evaluation',()=>editor('evaluation'));
 }
 add(area,'h3','Development plan');
 if(!goals.length)add(area,'p','No goals recorded.');
 for(const item of goals){
  const g=item.data,{current,percent,achieved}=progress(g);
  const box=add(area,'article');
  add(box,'small',[g.team,g.season,g.skill,'Due '+g.day].join(' · '));
  add(box,'h3',g.title);
  add(box,'strong',current+' '+g.unit+' · Target '+g.target+' · '+(achieved?'Achieved':g.day<today()?'Overdue':'In progress'));
  const track=add(box,'progress');track.max=100;track.value=Math.max(0,Math.min(100,percent));
  track.setAttribute('aria-label','Progress toward '+g.title);
  add(box,'p','Baseline '+g.baseline+' · '+percent+'% toward target · '+coach(item.by));
  add(box,'p',g.action);
  if(g.log.length){
   const details=add(box,'details');
   add(details,'summary','Progress history ('+g.log.length+')');
   table(details,['Date','Value','Coach','Notes'],g.log.slice().reverse().map(x=>[x.day,x.value,coach(x.by),x.note]));
  }
  button(box,'Log progress',()=>editor('entry',item));
 }
 add(area,'h3','Evaluation history');
 if(!evaluations.length)add(area,'p','No evaluations recorded.');
 for(const item of evaluations){
  const d=item.data,box=add(area,'article');
  add(box,'small',[d.day,d.team,d.season,coach(item.by)].join(' · '));
  add(box,'h3',d.skill+' · '+d.rating+'/5');
  for(const [key,label] of [['strength','Strength'],['priority','Priority'],['action','Next step']]){
   add(box,'strong',label);
   add(box,'p',d[key]);
  }
 }
 function editor(kind,old){
  const form=screen(person.name+' · '+({goal:'New goal',entry:'Log progress',evaluation:'New evaluation'})[kind]);
  add(form,'p','Shared with program staff who have development access. Avoid medical or sensitive personal details. Saved reviews and readings are permanent.','p-muted');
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
  const grid=group(form);
  field(grid,'Development area','skill',skills[0],skills);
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
   else data.rating=Number(v.rating);
   await write(kind,data);
   ctx.home('Development');
  });
 }
}
