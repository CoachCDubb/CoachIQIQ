// Coordinates use the same half-court units on every screen and in saved events.
export function shotPoint(rect,x,y){
 return {x:Math.round(500*(x-rect.left)/rect.width),y:Math.round(420*(y-rect.top)/rect.height)};
}
// Keep the saved 500-unit court width and basket origin for legacy locations.
function arc(line){
 const [r,c]=line==='College'?[10*(22+1.75/12),10*(21+7.875/12)]:line==='FIBA'?[225,220]:[197.5,197.5];
 return {r,c,y0:52.5+Math.sqrt(r*r-c*c)};
}
export function signedDistance({x,y},line){
 const {r,c,y0}=arc(line);
 return y<=y0?Math.abs(x-250)-c:Math.hypot(x-250,y-52.5)-r;
}
export function shotValue(point,line){return signedDistance(point,line)>0?3:2;}
export function court(shots=[],line){
 const {r,c,y0}=arc(line);
 const marks=shots.map(({type,spot:{x,y}})=>type.startsWith('made')
  ?`<circle cx="${x}" cy="${y}" r="8" fill="#007652" stroke="white" stroke-width="2"/>`
  :`<path transform="translate(${x} ${y})" d="M-7 -7L7 7M-7 7L7 -7" stroke="#b32136" stroke-width="5" stroke-linecap="round"/>`).join('');
 return `<svg class="shot-court" viewBox="0 0 500 420" role="img" aria-label="Half court, basket at top">
 <rect width="500" height="420" fill="#ebc38c"/>
 <g fill="none" stroke="#534736" stroke-width="2.5">
 <rect x="2" y="2" width="496" height="416"/>
 <path d="M${250-c} 0V${y0}a${r} ${r} 0 0 0 ${2*c} 0V0" fill="#f9e4c0"/>
 <rect x="190" width="120" height="190" fill="#b0dcd0"/>
 <path stroke="#875417" opacity=".11" stroke-width="1" d="${Array.from({length:24},(_,i)=>'M'+(i+1)*20+' 2v416').join('')}"/>
 <path d="M150 0H350M190 72h-9m9 23h-9m9 23h-9m129-46h9m-9 23h9m-9 23h9M210 52.5a40 40 0 0 0 80 0"/>
 <path d="M190 190a60 60 0 0 0 120 0M190 420a60 60 0 0 1 120 0"/>
 <path d="M190 190a60 60 0 0 1 120 0" stroke-dasharray="6 6"/>
 <path d="M220 40h60M250 40v5" stroke-width="4"/>
 <circle cx="250" cy="52.5" r="7.5" stroke="#cb4b15" stroke-width="4"/>
 </g>${marks}</svg>`;
}
export function shootingAttempts(log,side,technical=[],jersey='all'){
 const events=log.filter(p=>!p.voided&&p.teamSide===side).flatMap(p=>p.playEvents||[])
  .filter(e=>/^(made[23]|miss[23]|ftMade|ftMiss)$/.test(e.type));
 for(const ft of technical||[]){
  if(!ft.voided&&ft.side===(side==='offense'?'our':'opponent'))
   events.push({type:ft.made?'ftMade':'ftMiss',jersey:ft.jersey});
 }
 return jersey==='all'?events:events.filter(e=>String(e.jersey??'')===jersey);
}
export function shootingSplits(events){
 const groups=[['Overall FG',['made2','miss2','made3','miss3']],['2FG',['made2','miss2']],['3FG',['made3','miss3']],['FT',['ftMade','ftMiss']]];
 return groups.map(([label,types])=>{
  const attempts=events.filter(e=>types.includes(e.type));
  const made=attempts.filter(e=>e.type.startsWith('made')||e.type==='ftMade').length;
  return {label,made,total:attempts.length,pct:attempts.length?Math.round(100*made/attempts.length)+'%':'—'};
 });
}
export function plottedShots(events){
 return events.filter(e=>/^(made|miss)[23]$/.test(e.type)&&Number.isFinite(e.spot?.x)&&Number.isFinite(e.spot?.y));
}
export function locatedShots(log,side,jersey='all'){
 return plottedShots(shootingAttempts(log,side,[],jersey));
}
export function shotCharts(log){
 return ['offense','defense'].map(side=>{
  const shots=locatedShots(log,side);
  if(!shots.length)return '';
  const made=shots.filter(e=>e.type.startsWith('made')).length;
  return `<figure><figcaption>${side==='offense'?'Us':'Opponent'} · ${made}/${shots.length} charted shots</figcaption>${court(shots)}</figure>`;
 }).join('');
}

// The shooter is on the possession side. A personal foul belongs to the other team.
export function courtFouls(log,side){
 const counts=new Map();
 let total=0;
 for(const p of log){
  if(p.voided||p.teamSide!==(side==='offense'?'defense':'offense'))continue;
  for(const e of p.playEvents||[]){
   if(!['foulRetained','foulFreeThrows'].includes(e.type))continue;
   total++;
   const jersey=e.jersey||'';
   counts.set(jersey,(counts.get(jersey)||0)+1);
  }
 }
 return {total,rows:[...counts].sort((a,b)=>b[1]-a[1])};
}

// Keep jersey strings intact (0 and 00 can be different players).
export function teamJerseys(roster,log,side,technical=[]){
 const numbers=new Set();
 const add=j=>{if(j!=null&&/^\d{1,3}$/.test(String(j)))numbers.add(String(j));};
 for(const p of roster)add(p.jersey);
 for(const p of log){
  if(p.voided)continue;
  for(const e of p.playEvents||[]){
   const defending=['deflection','foulRetained','foulFreeThrows','turnoverForced','defenseBreakdown'].includes(e.type);
   const ours=e.playerSide?e.playerSide==='us':(p.teamSide==='offense')!==defending;
   if(ours===(side==='offense'))add(e.jersey);
  }
 }
 for(const ft of technical||[])if(!ft.voided&&ft.side===(side==='offense'?'our':'opponent'))add(ft.jersey);
 return [...numbers];
}

export function shootingRows(jerseys,events){
 const rows=new Map(jerseys.map(j=>[j,[]]));
 for(const event of events){
  const j=String(event.jersey??'');
  if(!rows.has(j))rows.set(j,[]);
  rows.get(j).push(event);
 }
 return [...rows].map(([jersey,attempts])=>({jersey,splits:shootingSplits(attempts)}));
}

export function shotConflicts(log,line){
 const conflicts=[];
 for(const p of log){
  if(p.voided)continue;
  for(const e of plottedShots(p.playEvents||[])){
   const recorded=Number(e.type.slice(-1)),location=shotValue(e.spot,line);
   if(recorded!==location)conflicts.push({p,e,recorded,location});
  }
 }
 return conflicts;
}
