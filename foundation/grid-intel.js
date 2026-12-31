import {snaps,period,spot,series} from './gridiron.js';

const counted=[...snaps,'Interception','Fumble lost'];
export const distance=n=>n<=3?'1–3':n<=6?'4–6':'7+';
export const downs=['','1st','2nd','3rd','4th'];
export const windows=['Game','First half','Second half','Overtime','Last 10'];
export const tagOptions={
 formation:['Shotgun','Pistol','Under center','Wildcat','Other'],
 direction:['Left','Middle','Right'],
 rush:['Blitz','No blitz'],
 pocket:['Pressure','Clean']
};
export function readTags(data){
 const tags={};
 for(const [k,options] of Object.entries(tagOptions))if(options.includes(data[k]))tags[k]=data[k];
 return tags;
}
export function tagsForm(t,tags={}){
 if(!counted.includes(t))return '';
 const pass=!['Run','Fumble lost'].includes(t);
 return '<details class="gi-tags"><summary>Formation, direction &amp; pressure</summary>'+
 Object.entries(tagOptions).filter(([k])=>k!=='pocket'||(pass&&t!=='Sack')).map(([k,opts])=>
 '<label>'+({formation:'Backfield',direction:'Play direction',rush:'Defensive call',pocket:'Pass protection'})[k]+
 '<select name="'+k+'"><option value="">Not tracked</option>'+opts.map(v=>'<option'+(tags?.[k]===v?' selected':'')+'>'+v+'</option>').join('')+'</select></label>').join('')+'</details>';
}
export function rowsFor(log,state){
 return state.history.flatMap((h,i)=>{
  if(!counted.includes(h.type))return [];
  const e=log[i],s=h.before,t=h.type,pass=t!=='Run'&&t!=='Fumble lost';
  const gain=['Run','Complete','Sack'].includes(t)?e.yards:0;
  const need=s.line-s.ball,turnover=['Interception','Fumble lost'].includes(t);
  const conversion=!turnover&&gain>=need;
  const tags=readTags(e.tags||{});
  const pressure=pass&&(t==='Sack'||!!e.credit?.hurry||tags.pocket==='Pressure');
  return [{i,h,q:s.q,side:s.side,down:s.down,band:distance(need),need,ball:s.ball,drive:h.driveNo,
   pass,run:t==='Run',gain,turnover,conversion,pressure,clean:pass&&!pressure&&tags.pocket==='Clean',
   explosive:t==='Run'?gain>=10:t==='Complete'&&gain>=20,
   success:!turnover&&gain>=need*([0,0.5,0.7,1,1][s.down]),tags,credit:e.credit||{}}];
 });
}
export function summarize(rows){
 const count=fn=>rows.filter(fn).length;
 const n=rows.length,yards=rows.reduce((sum,r)=>sum+r.gain,0);
 const runs=count(r=>r.run),passes=count(r=>r.pass);
 return {n,yards,avg:n?(yards/n).toFixed(1):'—',runs,passes,known:runs+passes,
  wins:count(r=>r.success),converted:count(r=>r.conversion),big:count(r=>r.explosive),
  turnovers:count(r=>r.turnover),sacks:count(r=>r.h.type==='Sack'),
  completions:count(r=>r.h.type==='Complete'),negative:count(r=>r.gain<0)};
}
export function inWindow(q,range){return range==='First half'?q<=2:range==='Second half'?q>=3&&q<=4:range==='Overtime'?q>4:true;}
export function sample(rows,side,range){
 const selected=rows.filter(r=>r.side===side&&inWindow(r.q,range));
 return range==='Last 10'?selected.slice(-10):selected;
}
export function matching(rows,s){
 return rows.filter(r=>r.down===s.down&&r.band===distance(s.line-s.ball));
}
// Derive trips only from events in the window. A later score must never
// leak into a first-half trip through the live drive's current result.
export function redZone(state,side,range){
 const trips=new Map();
 for(const h of state.history){
  const s=h.before;
  if(!inWindow(s.q,range)||s.phase!=='Play'||s.side!==side||!h.driveNo)continue;
  if(![...counted,'Field goal','Missed FG','Punt','Safety'].includes(h.type))continue;
  if(!trips.has(h.driveNo)&&s.ball<80)continue;
  const trip=trips.get(h.driveNo)||{id:h.driveNo,td:false,fg:false};
  if(h.after.phase==='Try'&&h.after.side===side)trip.td=true;
  if(h.type==='Field goal')trip.fg=true;
  trips.set(h.driveNo,trip);
 }
 const all=[...trips.values()];
 return {n:all.length,td:all.filter(t=>t.td).length,fg:all.filter(t=>t.fg).length};
}
export function kicks(log,state,side,range){
 const kicks=[],returns=[];
 for(const [i,h] of state.history.entries()){
  if(!inWindow(h.before.q,range))continue;
  const t=h.type;
  if(!['Kickoff','Punt','Field goal','Missed FG','PAT good','PAT missed'].includes(t))continue;
  const kicker=t==='Kickoff'?1-h.before.side:h.before.side;
  if(kicker===side)kicks.push(h);
  if(['Kickoff','Punt'].includes(t)&&h.after.side===side&&!log[i].onside)returns.push({h,td:!!log[i].td,spot:log[i].spot});
 }
 const starts=returns.filter(r=>!r.td);
 const count=t=>kicks.filter(h=>h.type===t).length;
 return {kicks,returns,starts,td:returns.filter(r=>r.td).length,fg:count('Field goal'),fgMiss:count('Missed FG'),
  pat:count('PAT good'),patMiss:count('PAT missed'),punts:count('Punt'),kickoffs:count('Kickoff'),
  average:starts.length?spot(Math.round(starts.reduce((n,r)=>n+r.spot,0)/starts.length)):'—'};
}
export function firstHalf(log,state){
 const i=state.history.findIndex(h=>h.after.q===3);
 const end=i<0?state.history.length:i;
 const rows=rowsFor(log,state).filter(r=>r.q<=2);
 return {complete:i>=0,score:state.history[end-1].scores,
  teams:[0,1].map(side=>{
   const a=sample(rows,side,'First half');
   return {all:summarize(a),run:summarize(a.filter(r=>r.run)),pass:summarize(a.filter(r=>r.pass)),
    third:summarize(a.filter(r=>r.down===3)),fourth:summarize(a.filter(r=>r.down===4)),
    zone:redZone(state,side,'First half'),special:kicks(log,state,side,'First half'),
    pressure:summarize(a.filter(r=>r.pressure)),big:a.filter(r=>r.explosive),pattern:repeatedPattern(a)};
  })};
}
export function playLabel(r){
 return [period(r.q),series(r.h.before),spot(r.ball),r.h.type,r.h.detail,...Object.values(r.tags)].filter(Boolean).join(' · ');
}

// Rank repeated observations by supporting snaps. Never infer play calls
// from lost fumbles or fill in missing tags and player assignments.
export function repeatedPattern(rows){
 const candidates=[];
 function examine(label,plays){
  const known=plays.filter(r=>r.pass||r.run);
  if(known.length<4)return;
  const runs=known.filter(r=>r.run).length;
  const count=Math.max(runs,known.length-runs);
  if(count*4<known.length*3)return;
  const run=runs===count;
  const outcomes=known.filter(r=>r.run===run);
  const stat=summarize(outcomes);
  candidates.push({label,count,total:known.length,kind:run?'runs':'dropbacks',
   avg:stat.avg,rows:known,converted:stat.converted});
 }
 for(const d of [1,2,3,4]){
  const plays=rows.filter(r=>r.down===d);
  examine(downs[d]+' down',plays);
  for(const group of ['1–3','4–6','7+'])examine(downs[d]+' & '+group,plays.filter(r=>r.band===group));
 }
 for(const tag of tagOptions.formation)examine(tag,rows.filter(r=>r.tags.formation===tag));
 examine('Red zone',rows.filter(r=>r.ball>=80));
 return candidates.sort((a,b)=>b.count-a.count||a.total-b.total)[0];
}
