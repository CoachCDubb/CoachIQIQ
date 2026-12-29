import {library} from './practice-data.js';
import {fitMinutes} from './training.js';
import {rehearsal} from './scout-data.js';
import {add,group,field,button} from './practice-ui.js';

// Compare the two teams only within the selected, reconciled meetings.
export function matchupRead(report){
 const games=report.usable;
 const lanes=report.edges.map(e=>{
  const weight={two:2,three:3,ft:1}[e.key];
  const avg=side=>games.length?games.reduce((s,g)=>s+g[side][e.key].made*weight,0)/games.length:null;
  return {...e,ours:avg('us'),theirs:avg('them'),gap:games.length?e.net/games.length:null};
 });
 const recurring=lanes.filter(e=>games.length>=3&&(e.net>0?e.ahead:e.behind)*3>=games.length*2);
 const strength=recurring.filter(e=>e.net>0).sort((a,b)=>b.net-a.net)[0];
 const risk=recurring.filter(e=>e.net<0).sort((a,b)=>a.net-b.net)[0];
 const volume=games.filter(g=>g.them.fg.total>=10);
 const perimeter=volume.filter(g=>g.them.three.total>=.35*g.them.fg.total).length;
 const pressure=volume.filter(g=>g.them.ft.total>=.35*g.them.fg.total).length;
 return {lanes,strength,risk,volume:volume.length,perimeter,pressure};
}
const prompts={
 two:['Replay the cut or screen that opened the lane.','Find the first missed rotation on two-point baskets.'],
 three:['Identify the pass that created an open three.','Check which defender covers the next shooter after help.'],
 ft:['Repeat the action that drew contact.','Review reach-ins and late contests before the foul.']
};
const signed=n=>(n>0?'+':'')+n.toFixed(1);
export function matchupPanel(root,r){
 const {lanes,strength,risk,volume,perimeter,pressure}=matchupRead(r);
 const n=r.usable.length;
 if(!n)return;
 const panel=group(root,'matchup-read');
 add(panel,'small','SCORING MATCHUP  /  '+n+' MATCHING FINALS');
 add(panel,'h3','Where the game swings');
 const peak=Math.max(1,...lanes.flatMap(l=>[l.ours,l.theirs]));
 for(const lane of lanes){
  const row=group(panel,'matchup-lane');
  add(row,'b',lane.label);
  const bars=group(row,'matchup-bars');
  for(const value of [lane.ours,lane.theirs])add(bars,'i').style.width=value/peak*100+'%';
  add(row,'strong',signed(lane.gap));
  add(row,'small',lane.ours.toFixed(1)+' vs '+lane.theirs.toFixed(1));
 }
 add(panel,'p','Points per game · Us above, opponent below. Net shows our advantage or deficit.');
 const cards=group(panel,'film-reads');
 for(const [edge,title,dir,count] of [[strength,'Keep',0,'ahead'],[risk,'Fix',1,'behind']]){
  if(!edge)continue;
  const card=group(cards,'film-read');
  add(card,'small',title+' · '+edge.label);
  add(card,'strong',edge[count]+' of '+n+' games '+count);
  add(card,'p',prompts[edge.key][dir]);
 }
 if(!strength&&!risk)add(panel,'p','Confirm on film. A recurring edge needs three games and the same direction in at least two thirds.');
 if(volume){
  const note=add(panel,'details');
  add(note,'summary','Shot selection and foul pressure');
  add(note,'p','Threes accounted for at least 35% of their shots in '+perimeter+' of '+volume+' games. They took at least 35 free throws per 100 field goal attempts in '+pressure+' of '+volume+'. Includes games with 10 or more opponent field goal attempts.');
 }
}
const drills={
 'Find shooters early':'Closeout and recover','Cover the corners':'Closeout and recover','Defend the arc':'Closeout and recover',
 'Protect the paint':'Help at the rim','Contain the first drive':'Help at the rim','Defend without reaching':'Vertical contest',
 'Create open threes':'Drive, kick, relocate','Track the extra pass':'Closeout and recover',
 'Win transition':'Transition safety','Finish the stop':'Box out and outlet','Handle pressure':'Pressure release',
 'Attack a zone':'Advantage reads','Create inside looks':'Advantage reads','Attack the rim':'Advantage reads',
 'Guard ball screens':'Three stops','Limit opponent scoring':'Three stops'
};
export function prepOptions(data){
 const used=new Set(),items=[];
 for(const goal of data.goals){
  const title=Object.hasOwn(drills,goal.label)?drills[goal.label]:null;
  const drill=library.find(d=>d.title===title);
  if(!drill||used.has(title))continue;
  used.add(title);
  items.push({label:goal.label,title,cue:drill.cue,minutes:drill.minutes});
 }
 return items;
}
export function timedPrep(game,data,total,selected){
 const plan=rehearsal(game,data);
 const chosen=prepOptions(data).filter(d=>selected.includes(d.title)).map(({title,cue,minutes})=>({title,cue,minutes}));
 plan.blocks.splice(1,0,...chosen);
 const times=fitMinutes(plan.blocks,total);
 plan.blocks.forEach((b,i)=>b.minutes=times[i]);
 return plan;
}
export function practiceBridge(root,ctx,data){
 const box=add(root,'details',null,'prep-builder');
 add(box,'summary','Build a timed rehearsal');
 add(box,'p','Choose the reps for your game plan. Only strategy and selected drill instructions go into practice. Review before saving.');
 const duration=field(box,'Practice length','length','60',[30,45,60,75,90,120].map(n=>[String(n),n+' minutes']));
 const items=prepOptions(data).map((d,i)=>{
  const line=add(box,'label',null,'rep-pick');
  const check=add(line,'input');check.type='checkbox';check.checked=i<2;
  const text=add(line,'span');
  add(text,'b',d.title);add(text,'small',d.label);
  return {check,title:d.title};
 });
 const preview=group(box,'rep-plan');
 const draft=()=>timedPrep(ctx.game,data,Number(duration.value),items.filter(i=>i.check.checked).map(i=>i.title));
 function draw(){
  preview.replaceChildren();
  let offset=0;
  for(const b of draft().blocks){
   const row=add(preview,'details');
   add(row,'summary',offset+'–'+(offset+b.minutes)+' min · '+b.title);
   add(row,'p',b.cue);offset+=b.minutes;
  }
 }
 box.onchange=draw;draw();
 button(box,'Open practice draft',()=>{
  const plan=draft();
  ctx.panel.close();ctx.startPractice(ctx.game.team,plan);
 },true);
}
