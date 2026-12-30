import {weekRows,makeWeek} from './practice-intel.js';
import {focuses} from './training.js';
import {today} from './practice-data.js';
import {add,field,group,submit} from './practice-ui.js';

export function planWeek(ctx){
 const form=ctx.screen('Plan week');
 const rows=()=>weekRows(ctx.day,ctx.games,ctx.plans,ctx.team);
 const grid=group(form);
 const start=field(grid,'Start time','start','16:00','time');start.required=true;
 field(grid,'Location','location');
 const hero=group(form,'training-hero');
 add(hero,'small',ctx.team+'  /  '+rows()[0].date);
 const total=add(hero,'h2');
 add(hero,'p','Pick practice days. The day before or after a game starts at 45 minutes. Existing practices and game days stay the same.');
 const why=add(form,'details');
 add(why,'summary','How suggestions work');
 add(why,'p','The day before a game favors shooting and the day after favors passing. Other days use the largest drop of at least 10 percentage points for the same library drill over the prior 14 days. We compare the last two completed dates with 10+ team reps each. You choose what to schedule.');
 const entries=[];
 function refresh(){
  const picked=entries.filter(e=>e.focus.value);
  total.textContent=picked.length+' practices · '+picked.reduce((n,e)=>n+Number(e.minutes.value),0)+' min';
 }
 rows().forEach((r,i)=>{
  const row=group(form,'week-day');
  const text=group(row,'week-label');
  add(text,'b',['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][i]+' · '+r.date.slice(5));
  if(r.gamesToday.length||r.booked.length||r.date<today()){
   add(row,'strong',[...r.gamesToday.map(g=>'Game · '+g.opponent),...r.booked.map(p=>p.start+' · '+p.title)].join(' / ')||'Past date');
   return;
  }
  add(text,'small',r.reason);
  const focus=field(row,'Focus · '+r.date,'day'+i,'',[['','Rest'],...focuses]);
  const minutes=field(row,'Minutes · '+r.date,'min'+i,r.minutes,[30,45,60,75,90,105,120].map(m=>[m,m+' min']));
  minutes.disabled=true;
  const choose=add(text,'button','Use '+r.focus);choose.type='button';
  choose.onclick=()=>{focus.value=r.focus;focus.onchange();};
  focus.onchange=()=>{minutes.disabled=!focus.value;refresh();};
  minutes.onchange=refresh;
  entries.push({i,focus,minutes});
 });
 refresh();
 submit(form,'Schedule week',async v=>{
  const current=rows();
  const selected=entries.map(({i,focus,minutes})=>({...current[i],team:ctx.team,season:ctx.season,focus:focus.value,minutes:Number(minutes.value)}));
  const plans=makeWeek(selected,v.start,v.location.trim());
  if(!plans.length)throw Error('Pick a focus on at least one day.');
  await ctx.saveWeek(plans);
  ctx.day=plans[0].day;
  ctx.home('Calendar');
 });
}
