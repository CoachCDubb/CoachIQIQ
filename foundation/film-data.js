import {categories,describe,summarize} from './shared-data.js';

export function sharedPlays(match,board){
 if(!board?.events||!Number.isSafeInteger(board.revision)||board.revision!==match.revision)
  throw Error('The final play log is missing or has changed. Reopen the result online.');
 const {log,spots,teams}=summarize(board.events);
 if(teams[0].total.pts!==match.us||teams[1].total.pts!==match.them)
  throw Error('The play log and posted score disagree. Review the box score before matching film.');
 return log.reverse().filter(e=>!e.void&&!['period','clock','playClock','spot'].includes(e.kind)).map(e=>{
  const spot=spots.get(e.id);
  const group=e.kind==='fg'?(e.made?'Makes':'Misses'):categories[e.kind]||(e.kind==='timeout'?'Timeouts':'Game plan');
  return {id:e.id,period:e.period,time:e.time,side:e.side,jersey:e.player||'',label:describe(e),
   groups:[group,...(e.kind==='fg'&&e.value===3?['Threes']:[])],
   dots:e.kind==='fg'&&spot?[{x:spot.x*5,y:spot.y*4.2,made:e.made}]:[]};
 });
}

// The solo tracker stamps possession completion, even when the trip has several shots.
export function soloPlays(game){
 return game.possessions.filter(p=>!p.voided).map(p=>{
  const events=p.playEvents||[],shots=events.filter(e=>/^(made|miss)[23]$/.test(e.type));
  const groups=new Set(),dots=[];
  for(const e of shots){
   const made=e.type.startsWith('made');
   groups.add(made?'Makes':'Misses');
   if(e.type.endsWith('3'))groups.add('Threes');
   if(e.spot)dots.push({...e.spot,made,jersey:e.jersey});
  }
  if(p.turnover||p.forcedTurnover)groups.add('Turnovers');
  if(p.transition)groups.add('Transition');
  if(p.offensiveRebounds)groups.add('Second chances');
  if(events.some(e=>/^ft(Made|Miss)$/.test(e.type)))groups.add('Free throws');
  const players=[...new Set(shots.map(e=>e.jersey).filter(Boolean))];
  const outcome=p.turnover||p.forcedTurnover?'Turnover':p.points+' PT';
  return {id:p.possessionId,period:p.period,time:p.recovered?NaN:Date.parse(p.timestamp),
   side:p.teamSide==='offense'?0:1,players,label:'Trip '+p.sequence+' · '+outcome+(players.length?' · #'+players.join(', #'):''),
   groups:[...groups],dots};
 });
}

export function stamp(seconds){
 if(!Number.isFinite(seconds)||seconds<0)return '—';
 const n=Math.floor(seconds);
 return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
}

// One offset per period. Carry it forward across continuous footage, never stretch
// play timing to absorb a halftime cut. Individual pins never move other plays.
export function timeline(plays,duration,{anchors={},pins={},separate=false}={}){
 const points=plays.filter(p=>Number.isFinite(p.time)&&anchors[p.period]?.id===p.id&&valid(anchors[p.period].at))
  .sort((a,b)=>a.period-b.period);
 function valid(n){return Number.isFinite(n)&&n>=0&&n<=duration;}
 return plays.map(p=>{
  const exact=points.find(a=>a.period===p.period);
  const anchor=exact||(!separate&&(points.filter(a=>a.period<p.period).at(-1)||points[0]));
  const pinned=valid(pins[p.id]);
  const estimate=pinned?pins[p.id]:anchor?anchors[anchor.period].at+(p.time-anchor.time)/1000:NaN;
  const conflict=!pinned&&points.some(a=>a.period<p.period&&anchors[a.period].at>estimate||
   a.period>p.period&&anchors[a.period].at<estimate);
  const ok=valid(estimate)&&!conflict;
  const status=pinned?'Pinned':!Number.isFinite(estimate)?(!Number.isFinite(p.time)?'Pin manually':'Sync period'):
   conflict?'Check cut':!ok?'Outside video':anchor===p?'Matched':exact?'Estimated':'Check period';
  return {...p,at:ok?estimate:null,status};
 });
}

export function selectPlays(rows,{period='',side='',player='',group=''},stars=[]){
 return rows.filter(p=>(!period||String(p.period)===period)&&(!side||String(p.side)===side)&&
  (!player||(p.players||[p.jersey]).some(j=>p.side+'/'+j===player))&&
  (!group||(group==='Teaching tape'?stars.includes(p.id):group==='Needs review'?
   p.at===null||p.status==='Check period':p.groups.includes(group))));
}
export function clipRange(at,duration,lead,tail){
 return [Math.max(0,at-lead),Math.min(duration,at+tail)];
}

// Group closely recorded actions during continuous playback only. A basket and its
// assist can share one clip while each row still has an independent replay.
export function reelFor(rows){
 const clips=[];
 for(const p of rows.filter(p=>p.at!==null).sort((a,b)=>a.at-b.at)){
  const prev=clips.at(-1);
  if(prev&&p.period===prev.first.period&&p.at-prev.first.at<=3)prev.last=p;
  else clips.push({first:p,last:p});
 }
 return clips;
}
