import {boardTracking} from '../offline-app/dist/basketball.js';
import {shootingAttempts} from '../offline-app/dist/court.js';

export const categories={
 early:['First quarter fouls',2,6],half:['First half fouls',3,6],foul:['Fouls at any time',4,6],
 run:['Unanswered points',6,30],swing:['Margin over last 5 trips each',8,30],
 solo:['Consecutive team points by one player',7,30],hot:['Consecutive field goals made',4,12],
 dry:['Empty offensive trips',5,15],leak:['Scoring trips allowed in a row',5,15],
 losses:['Turnovers in 5 trips',3,5],boards:['Offensive boards allowed in 5 trips',3,15],
 paint:['Trips without a tracked paint touch',6,15],kill:['Consecutive stops',3,12],
 lineup:['Current five · margin after 6+ trips',8,30]
};
const sum=items=>items.reduce((a,b)=>a+b,0);
const tail=(rows,test)=>{
 let n=0;
 while(n<rows.length&&test(rows[rows.length-1-n]))n++;
 return n;
};
function five(lineup){
 return lineup?.length===5&&lineup.every(j=>/^\d{1,3}$/.test(j))?[...lineup].sort().join('/'):null;
}
// Transmit counters, never the possession log, player names, or private coaching notes.
export function measures(g){
 const boundary=Math.max(-1,...(g.trackingGaps||[]).filter(x=>!x.resolved).map(x=>x.boundarySequence));
 const log=(g.possessions||[]).filter(p=>!p.voided&&p.sequence>boundary);
 const halves=g.gameFormat==='Halves';
 const us=log.filter(p=>p.teamSide==='offense'),them=log.filter(p=>p.teamSide==='defense');
 const points=rows=>sum(rows.map(p=>p.points));
 const lineup=five(g.lineup);
 const n=lineup?tail(log,p=>five(p.lineup)===lineup):0;
 const stretch=n?log.slice(-n):[];
 const scores=[];
 const tech=(g.technicalFreeThrows||[]).filter(e=>!e.voided&&e.made&&e.boundarySequence>boundary);
 for(const p of log){
  if(!p.points)continue;
  const makes=shootingAttempts([p],p.teamSide).filter(e=>/^(made[23]|ftMade)$/.test(e.type))
   .map(e=>({j:e.jersey,n:e.type==='ftMade'?1:Number(e.type.at(-1))}));
  const credited=sum(makes.map(m=>m.n))===p.points?makes:[{n:p.points}];
  for(const m of credited)scores.push({...m,i:p.teamSide==='offense'?0:1,at:p.sequence});
 }
 for(const e of tech)scores.push({j:e.jersey,n:1,i:e.side==='our'?0:1,at:e.boundarySequence});
 scores.sort((a,b)=>a.at-b.at);
 const leader=scores.at(-1)?.i;
 const players=[];
 for(const [i,rows] of [us,them].entries()){
  const team=scores.filter(s=>s.i===i),last=team.at(-1)?.j;
  if(/^\d{1,3}$/.test(last)){
   const count=tail(team,s=>s.j===last);
   players.push(['solo',i,last,sum(team.slice(-count).map(s=>s.n))]);
  }
  const streaks=new Map();
  for(const e of shootingAttempts(rows,i?'defense':'offense')){
   if(!/^(made|miss)[23]$/.test(e.type))continue;
   if(!/^\d{1,3}$/.test(e.jersey)){streaks.clear();continue;}
   streaks.set(e.jersey,e.type.startsWith('made')?(streaks.get(e.jersey)||0)+1:0);
  }
  for(const [j,count] of streaks)if(count)players.push(['hot',i,j,count]);
 }
 const paintEnabled=(g.focusBySide?.offense||g.focus||[]).some(t=>t.type==='paintTouch');
 return {
  early:!halves&&g.period===1,half:g.period<=(halves?1:2),players,
  dry:tail(us,p=>!p.points),leak:tail(them,p=>p.points>0),kill:tail(them,p=>!p.points),
  losses:us.length>=5?us.slice(-5).filter(p=>p.turnover).length:0,
  boards:boardTracking(g)&&them.length>=5?sum(them.slice(-5).map(p=>p.offensiveRebounds||0)):0,
  paint:paintEnabled&&!g.draft?.paintTouch&&!g.draft?.playEvents?.some(e=>e.type==='paintTouch')?
   tail(us,p=>p.trackedTags?.includes('paintTouch')&&!p.paintTouch):0,
  leader,run:scores.length?sum(scores.slice(-tail(scores,s=>s.i===leader)).map(s=>s.n)):0,
  swing:us.length>=5&&them.length>=5?points(us.slice(-5))-points(them.slice(-5)):0,
  trips:n,lineup:n>=6?sum(stretch.map(p=>p.points*(p.teamSide==='offense'?1:-1))):0
 };
}
export function signals(data,settings={}){
 const m=data.metrics||{run:data.run,leader:data.leader,kill:data.stops};
 const limit=k=>settings[k]??categories[k][1];
 const hits=(k,n)=>limit(k)>0&&n>=limit(k);
 const out=[];
 function add(key,tone,title,tip){
  out.push({key,tone,title,tip});
 }
 for(const [i,t] of data.teams.entries()){
  for(const [j,n] of t.fouls){
   if(j&&(hits('foul',n)||(m.early&&hits('early',n))||(m.half&&hits('half',n))))
    add('foul'+i+j+'-'+n,i?'watch':'attention',(i?'Opponent ':'Our ')+'#'+j+' · '+n+' fouls','Confirm the count with the scorer.');
  }
 }
 if(hits('run',m.run))add('run'+m.leader,m.leader?'attention':'positive',(m.leader?'Opponent':'Our team')+' · '+m.run+' unanswered points','What changed during this run?');
 else if(hits('swing',Math.abs(m.swing)))add('swing'+Math.sign(m.swing),m.swing<0?'attention':'positive',
  (m.swing<0?'Opponent':'Our team')+' +'+Math.abs(m.swing)+' over the last 5 possessions each','Compare the quality of the last few shots.');
 for(const [kind,i,j,n] of m.players||[]){
  if(!['solo','hot'].includes(kind)||!hits(kind,n))continue;
  add(kind+i+j,i?'attention':'positive',(i?'Opponent ':'Our ')+'#'+j+' · '+n+(kind==='hot'?' straight field goals made':' straight team points'),
   'Where is this player getting good looks?');
 }
 const reads=[
  ['leak','attention',' scoring trips allowed in a row','Where did the first advantage come from?'],
  ['dry','watch',' empty offensive possessions','What looks are we getting?'],
  ['losses','watch',' turnovers in 5 possessions','Where are we losing possession?'],
  ['boards','watch',' offensive boards allowed in 5 trips','Who is reaching the missed shots first?'],
  ['paint','watch',' trips without a paint touch','Is the defense taking away the paint?'],
  ['kill','positive',' consecutive stops','What is making these stops possible?']
 ];
 for(const [k,tone,text,tip] of reads)if(hits(k,m[k]))add(k,tone,m[k]+text,tip);
 if(hits('lineup',Math.abs(m.lineup)))add('lineup'+Math.sign(m.lineup),m.lineup>0?'positive':'watch',
  'Current five · '+(m.lineup>0?'+':'')+m.lineup+' across '+m.trips+' possessions','Check the matchups and sample size before changing the lineup.');
 return out.sort((a,b)=>['attention','watch','positive'].indexOf(a.tone)-['attention','watch','positive'].indexOf(b.tone));
}
