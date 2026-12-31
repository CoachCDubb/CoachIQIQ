// Only use information recorded on each snap. Do not infer a blitz from
// pressure, or a run/pass decision from an unclassified lost fumble.
import {breakdown,metrics} from './grid-analysis.js';
import {matching} from './grid-intel.js';

export const pct=(n,d)=>d?Math.round(100*n/d)+'%':'—';
export const fraction=(n,d)=>d?n+' of '+d:'—';
export function gameSeries(rows){
 const games=new Map();
 for(const r of rows){
  if(!games.has(r.game.id))games.set(r.game.id,{game:r.game,rows:[]});
  games.get(r.game.id).rows.push(r);
 }
 return [...games.values()].sort((a,b)=>a.game.day.localeCompare(b.game.day));
}
export function weekly(rows,id=''){
 const series=gameSeries(rows);
 const selected=series.find(g=>g.game.id===id)||series.at(-1);
 if(!selected)return null;
 // Same-day games lack a guaranteed kickoff order.
 const earlier=series.filter(g=>g.game.day<selected.game.day).slice(-3);
 return {selected,earlier,previous:earlier.flatMap(g=>g.rows)};
}
export const situations={
 early:['First & second',r=>!r.late],third:['Third down',r=>r.down===3],
 fourth:['Fourth down',r=>r.down===4],short:['3rd / 4th · 1–3',r=>r.late&&r.need<=3],
 long:['3rd / 4th · 7+',r=>r.late&&r.need>=7],red:['Red zone',r=>r.red],
 goal:['Goal to go',r=>r.ball+r.need===100],pressure:['Pressured passes',r=>r.pressure],
 run:['Runs',r=>r.run],pass:['Dropbacks',r=>r.pass]
};
export function summary(rows){
 const m=metrics(rows);
 const third=rows.filter(r=>r.down===3);
 return {...m,third:third.length,thirdWon:third.filter(r=>r.win).length,
  games:new Set(rows.map(r=>r.game.id)).size,
  pressureKnown:rows.filter(r=>r.pressure||r.clean).length};
}
export const trendMetrics={
 efficiency:['Success rate','Stop rate',m=>m.n?100*m.won/m.n:null,'%'],
 yards:['Yards / snap','Yards allowed / snap',m=>m.n?m.yards/m.n:null,' yd'],
 third:['3rd down conversions','3rd down stops',m=>m.third?100*m.thirdWon/m.third:null,'%'],
 explosive:['Explosive rate','Explosive rate allowed',m=>m.n?100*m.big/m.n:null,'%'],
 turnovers:['Giveaways','Takeaways',m=>m.n?m.turnovers:null,''],
 run:['Run share','Opponent run share',m=>m.known?100*m.runs/m.known:null,'%'],
 pressure:['Pressure faced','Pressure generated',m=>m.pressureKnown?100*m.pressures/m.pressureKnown:null,'%']
};
export function display(key,m){
 const [,,value,suffix]=trendMetrics[key],v=value(m);
 return v===null?'—':(key==='yards'?v.toFixed(1):Math.round(v))+suffix;
}
export function changeText(key,m,base){
 const [,,fn,suffix]=trendMetrics[key],now=fn(m),prev=fn(base);
 if(now===null||prev===null)return 'No comparison';
 const delta=Number((now-prev).toFixed(key==='yards'?1:0));
 return delta===0?'No change':(delta>0?'+':'')+delta+(suffix==='%'?' percentage points':suffix);
}
export function liveSample(rows,state,side,range,final){
 const current=range==='Game'&&!final&&state.phase==='Play'&&state.side===side;
 const similar=current?matching(rows,state):rows.slice(-5);
 const recent=rows.slice(-5);
 return {current,similar,recent,prior:rows.slice(-10,-5),runs:similar.filter(r=>r.run),passes:similar.filter(r=>r.pass)};
}
export function scoutSignals(rows,side,access,minimum=5){
 const result=[];
 function signal(label,list,tag,a,b){
  const recorded=list.filter(r=>tag(r)!=null);
  if(recorded.length<minimum)return;
  const first=recorded.filter(r=>tag(r)),second=recorded.filter(r=>!tag(r));
  const dominant=first.length>=second.length?first:second;
  if(dominant.length*4<recorded.length*3)return;
  result.push({label,choice:dominant===first?a:b,n:recorded.length,total:list.length,
   count:dominant.length,games:new Set(recorded.map(r=>r.game.id)).size,rows:recorded,dominant,m:summary(dominant)});
 }
 const classify=r=>r.run?true:r.pass?false:null;
 const blitz=r=>r.tags.rush==='Blitz'?true:r.tags.rush==='No blitz'?false:null;
 function check(label,list){
  if(side)signal(label,list,blitz,'Blitz','No blitz');
  else signal(label,list,classify,'Run','Dropback');
 }
 for(const key of ['down','backfield','area',...(access?['set','personnel','combo']:[])]){
  for(const group of breakdown(rows,key).items){
   const name=key==='backfield'&&side?'Opposing '+group.label:group.label;
   check(name,group.rows);
  }
 }
 // Suppress duplicates when e.g. the same package runs from one set.
 const seen=new Set();
 return result.sort((a,b)=>b.count-a.count||b.count/b.n-a.count/a.n).filter(p=>{
  const key=p.rows.map(r=>JSON.stringify([r.game.id,r.i])).join('|');
  if(seen.has(key))return false;
  seen.add(key);return true;
 });
}
export function opponentSignals(rows){
 const known=rows.filter(r=>r.run||r.pass);
 if(!known.length)return [];
 return ['down','backfield','area'].flatMap(key=>breakdown(known,key).items).filter(g=>g.m.n>=5&&Math.max(g.m.runs,g.m.passes)*4>=g.m.n*3)
  .sort((a,b)=>b.m.n-a.m.n);
}
