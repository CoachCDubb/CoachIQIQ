import {add,actions,group,field,button,submit} from './practice-ui.js';
import {today} from './practice-data.js';
import {ranges,locations,shooting,shootingTrend,line,accuracy} from './practice-intel.js';
import {court} from '../offline-app/dist/court.js';

function diagram(root,range,summary,selected,choose){
 root.replaceChildren();
 const map=group(root,'workout-map');
 map.innerHTML=court([]);
 summary.zones.forEach((z,i)=>{
  const mark=choose?button(map,'',()=>choose(i)):add(map,'strong');
  const [x,y]=locations[ranges.indexOf(range)][i];
  mark.style.left=x/5+'%';mark.style.top=y/4.2+'%';
  mark.textContent=z.made+'/'+z.total;
  mark.title=z.label+' · '+accuracy(z);
  mark.setAttribute('aria-label',z.label+' · '+mark.textContent);
  if(choose)mark.setAttribute('aria-pressed',String(selected===i));
 });
}
export function workout(ctx,person){
 const form=ctx.screen('Shooting workout · '+person.name);
 const range=field(form,'Shot type','range',ranges[0],ranges);
 const grid=group(form,'workout-layout');
 const chart=group(grid,'workout-chart');
 const controls=group(grid,'training-hero workout-controls');
 const label=add(controls,'small');
 const total=add(controls,'h2');
 const spot=add(controls,'p');
 const tools=actions(controls);
 const make=button(tools,'Make',()=>record(5));
 const miss=button(tools,'Miss',()=>record(0));
 const undo=button(controls,'Undo shot',()=>{
  index=Number(shots.at(-1))%5;shots=shots.slice(0,-1);render();
 });
 add(controls,'p','Tap a spot to change stations. Each set of five attempts advances to the next spot. Undo returns to the previous shot.');
 const next=add(form,'p');
 let shots='',index=0;
 function record(value){
  if(shots.length>=300)return;
  shots+=String(value+index);
  const zones=shooting([{shots,range:range.value}],range.value).zones;
  if(zones[index].total%5===0)index=(index+1)%zones.length;
  render();
 }
 function render(){
  const summary=shooting([{shots,range:range.value}],range.value);
  const zone=summary.zones[index];
  label.textContent=range.value+'  /  '+zone.label;
  total.textContent=summary.total?line(summary):'Ready for shot 1';
  spot.textContent=zone.made+' of '+zone.total+' at this spot';
  range.disabled=!!shots;
  make.disabled=miss.disabled=shots.length>=300;undo.disabled=!shots;
  diagram(chart,range.value,summary,index,i=>{index=i;render();});
  next.textContent=(shots.length===300?'300 shots recorded. ':'')+'Private workout · '+today()+' · Review before saving. Saved shots are permanent.';
 }
 range.onchange=()=>{index=0;render();};
 render();
 submit(form,'Save workout',async()=>{
  if(!shots)throw Error('Record at least one shot.');
  await ctx.write('workout',{team:ctx.team,season:ctx.season,playerId:person.id,day:today(),skill:'Shooting',range:range.value,shots});
  ctx.home('Development');
 });
}

export function workoutHistory(root,workouts){
 if(!workouts.length)return;
 const section=group(root,'training-focus');
 add(section,'h3','Shooting by spot');
 const types=ranges.filter(type=>workouts.some(w=>w.range===type));
 const range=field(section,'Workout range','history',types[0],types);
 const grid=group(section,'workout-layout');
 const chart=group(grid,'workout-chart'),stats=group(grid,'workout-stats');
 function render(){
  stats.replaceChildren();
  const result=shooting(workouts,range.value);
  diagram(chart,range.value,result);
  add(stats,'small',result.sessions+' workouts');
  add(stats,'h2',line(result));
  const trend=shootingTrend(workouts,range.value);
  if(trend.change!==null){
   add(stats,'strong',(trend.change>0?'+':'')+trend.change+' percentage points');
   add(stats,'p',trend.previous.day+' · '+line(trend.previous)+' → '+trend.last.day+' · '+line(trend.last),'p-muted');
   add(stats,'small','Latest two dates with 10+ shots');
  }
  for(const z of result.zones)add(stats,'p',z.label+' · '+line(z));
  if(result.priority&&result.zones.length>1)add(stats,'strong','Lowest rate among spots with 5+ shots · '+result.priority.label);
  const history=add(stats,'details');
  add(history,'summary','Workout history');
  for(const w of workouts.filter(w=>w.range===range.value))add(history,'p',w.day+' · '+line(shooting([w],range.value)));
 }
 range.onchange=render;render();
}
