import {lineup} from './roster-data.js';

export const attendance=['Unmarked','Present','Late','Limited','Excused','Absent'];
export const states=['Scheduled','Completed','Cancelled'];
export const skills=['Shooting','Finishing','Ball handling','Passing','Defense','Rebounding','Decision making','Leadership','Conditioning'];
export const library=[
 ['Dynamic warm-up','Preparation',8,'Move through skips, lateral slides and controlled stops. Finish each rep balanced.'],
 ['Partner form shooting','Shooting',10,'Pairs at the rim. Hold the finish and move back after five clean makes.'],
 ['Drive, kick, relocate','Shooting',12,'Three players. Touch the paint, find the open shooter and relocate to fill the empty spot.'],
 ['Pressure release','Ball handling',10,'Play 2-on-2 in a channel. Reward a clean advance without a turnover.'],
 ['Box out and outlet','Rebounding',12,'Play 3-on-3. On the shot make contact, pursue the rebound and outlet beyond the lane.'],
 ['Vertical contest','Defense',8,'Start on the block. Meet the drive with both hands high and land in the same spot.'],
 ['Closeout and recover','Defense',10,'Sprint to the catch, shorten the last steps and contain two dribbles without fouling.'],
 ['Help at the rim','Defense',10,'Start 3-on-3 on the perimeter. Rotate on a baseline drive, protect the rim and recover on the pass.'],
 ['Transition safety','Transition',12,'Play 3-on-2 into 2-on-1. Identify the safety, stop the ball and protect the rim.'],
 ['Three stops','Defense',15,'Play live half court. The defense must secure three consecutive stops including rebounds.'],
 ['Advantage reads','Decision making',12,'Start 3-on-3 with a trailing defender. Attack the advantage and make the next pass.'],
 ['Pressure free throws','Shooting',5,'Shoot in pairs after a sprint. Record makes out of ten, using the normal routine.']
].map(([title,category,minutes,cue])=>({title,category,minutes,cue}));

export const defaultBlocks=()=>[0,2,4,9,11].map(i=>block(library[i]));
export function block(drill){
 return {title:drill.title,minutes:drill.minutes,cue:drill.cue,lead:'',done:false};
}
const priorities={'Off turnovers':3,'Second chance':4,'Free throws':5,'Three-pointers':6,'Paint · located':7,'Transition · tagged':8};
export function suggestedBlocks(notes){
 return notes.map(n=>{
  const b=block(library[priorities[n.label]??10]);
  b.cue=n.action+' '+b.cue;
  return b;
 });
}
export function today(date=new Date()){
 return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
}
export function shift(day,n){
 const date=new Date(day+'T12:00:00Z');
 date.setUTCDate(date.getUTCDate()+n);
 return date.toISOString().slice(0,10);
}
export function week(day){
 const start=shift(day,-((new Date(day+'T12:00:00Z').getUTCDay()+6)%7));
 return Array.from({length:7},(_,i)=>shift(start,i));
}
export function timeline(start,blocks){
 const [h,m]=start.split(':').map(Number);
 let clock=h*60+m;
 const stamp=()=>String(Math.floor(clock/60)%24).padStart(2,'0')+':'+String(clock%60).padStart(2,'0')+(clock>=1440?' +1':'');
 return blocks.map(b=>{
  const from=stamp();
  clock+=b.minutes;
  return {...b,from,to:stamp()};
 });
}
export const duration=blocks=>blocks.reduce((sum,b)=>sum+b.minutes,0);
export function blankPlan(team,season,day,source={}){
 return {team,season,day,start:source.start||'16:00',title:source.title||'',location:source.location||'',
  focus:source.focus||'',state:'Scheduled',blocks:source.blocks?.map(b=>({...block(b),lead:b.lead||''}))??defaultBlocks(),
  roll:[],recap:''};
}
export function templateOf(plan){
 const {title,location,start,focus,blocks}=blankPlan('','','',plan);
 return {title,location,start,focus,blocks};
}
export function captureRoll(players,team,prior=[]){
 // Keep historical entries, including players who have since changed teams.
 const ids=new Set(prior.map(r=>r.playerId));
 return [...prior,...lineup(players,team).filter(r=>!ids.has(r.playerId)).map(r=>({...r,mark:'Unmarked'}))];
}
export function attendanceSummary(plans){
 const rows=new Map();
 for(const plan of plans){
  if(plan.state!=='Completed')continue;
  for(const entry of plan.roll){
   if(!rows.has(entry.playerId))rows.set(entry.playerId,{name:entry.name,playerId:entry.playerId,counts:attendance.map(()=>0)});
   rows.get(entry.playerId).counts[attendance.indexOf(entry.mark)]++;
  }
 }
 return [...rows.values()].map(({name,counts,playerId})=>{
  const attended=counts[1]+counts[2]+counts[3],total=attended+counts[5];
  return {name,counts,playerId,rate:total?Math.round(100*attended/total)+'%':'—'};
 });
}
export function progress(goal){
 const current=goal.log.at(-1)?.value??goal.baseline;
 const percent=Math.round(100*(current-goal.baseline)/(goal.target-goal.baseline));
 return {current,percent,achieved:goal.target>goal.baseline?current>=goal.target:current<=goal.target};
}

const string=(v,max,optional=false)=>typeof v==='string'&&v.length<=max&&(optional||!!v.trim());
const date=v=>string(v,10)&&/^\d{4}-\d\d-\d\d$/.test(v)&&shift(v,0)===v;
const number=n=>Number.isFinite(n)&&Math.abs(n)<=1000000;
const minutes=n=>Number.isInteger(n)&&n>=1&&n<=180;
function requireValue(ok,message){if(!ok)throw Error(message);}
export function validate(kind,d){
 requireValue(d&&typeof d==='object','Missing record.');
 if(['drill','template','plan'].includes(kind))requireValue(string(d.title,100),'Enter a title up to 100 characters.');
 if(kind==='drill'){
  requireValue(string(d.category,40)&&minutes(d.minutes)&&string(d.cue,1000),'Check the drill category, instructions and minutes (1–180).');
  return;
 }
 if(kind==='template'||kind==='plan'){
  requireValue(string(d.start,5)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(d.start)&&string(d.location,100,true)&&string(d.focus,600,true),'Check the start time, location and focus.');
  requireValue(Array.isArray(d.blocks)&&d.blocks.length>0&&d.blocks.length<=30&&d.blocks.every(b=>
   string(b.title,100)&&minutes(b.minutes)&&string(b.cue,1000,true)&&string(b.lead,128,true)&&typeof b.done==='boolean'),
   'Use 1–30 drills, each with a title and 1–180 whole minutes.');
  requireValue(duration(d.blocks)<=480,'Limit practice to eight hours.');
  if(kind==='template')return;
 }
 requireValue(string(d.team,80)&&string(d.season,30,true)&&date(d.day),'Choose a team and a valid date.');
 if(kind==='plan'){
  requireValue(states.includes(d.state)&&string(d.recap,2000,true),'Check the session status and recap.');
  requireValue(Array.isArray(d.roll)&&d.roll.length<=60&&d.roll.every(r=>string(r.playerId,64)&&string(r.name,80)&&string(r.jersey,3)&&attendance.includes(r.mark))
   &&new Set(d.roll.map(r=>r.playerId)).size===d.roll.length,'Attendance requires unique players and valid marks.');
  return;
 }
 requireValue(string(d.playerId,64)&&skills.includes(d.skill),'Select a player and development area.');
 if(kind==='goal'){
  requireValue(string(d.title,100)&&string(d.unit,40)&&number(d.target)&&number(d.baseline)&&d.target!==d.baseline&&string(d.action,1000),'Add a measurable goal, different start and target values, units and an action plan.');
  requireValue(Array.isArray(d.log)&&d.log.length<=200&&d.log.every(x=>date(x.day)&&number(x.value)&&string(x.note,600,true)&&string(x.by,128)),'Check progress entries and the 200-entry limit.');
 }else{
  requireValue(kind==='evaluation'&&Number.isInteger(d.rating)&&d.rating>=1&&d.rating<=5&&
   ['strength','priority','action'].every(k=>string(d[k],1000)),'Complete the evaluation and select a rating.');
 }
}
