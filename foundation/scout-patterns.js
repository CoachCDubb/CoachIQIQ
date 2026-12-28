import {shotReport} from './shot-data.js';

function profile(shots){
 const {selected,mapped,areas,made,points}=shotReport(shots,{side:1});
 const three=selected.filter(s=>s.value===3);
 const tries=selected.length;
 return {tries,mapped,areas,made,points,threes:three.length,hit:three.filter(s=>s.made).length,
  share:tries?three.length/tries:null,efg:tries?points/(2*tries):null};
}

// Rows arrive newest first. Keep the actual last meeting separate even when
// only its score is available. Never infer a shooter's identity across games.
export function patterns(rows){
 const games=rows.filter(g=>g.attempts);
 const shots=games.flatMap(g=>g.attempts).filter(s=>s.side===1);
 const all=profile(shots);
 const latest=rows[0]?.attempts?profile(rows[0].attempts):null;
 const prior=profile(rows.slice(1).flatMap(r=>r.attempts||[]));
 const periods=[...new Set(shots.map(s=>s.period).filter(Boolean))].sort((a,b)=>a-b).map(period=>{
  const sample=shots.filter(s=>s.period===period);
  return {period,...profile(sample),games:games.filter(g=>g.attempts.some(s=>s.side===1&&s.period===period)).length};
 });
 const shifts=[];
 if(latest?.tries>=15&&prior.tries>=15){
  for(const [key,label] of [['share','Three-point share'],['efg','Effective FG']]){
   const change=100*(latest[key]-prior[key]);
   if(Math.abs(change)+1e-8>=10)shifts.push({label,delta:Math.round(change)});
  }
 }
 const recurring=all.areas.map(area=>{
  const samples=games.map(g=>g.attempts.filter(s=>s.side===1&&s.zone===area.label));
  return {...area,games:samples.filter(list=>list.length>=3).length};
 }).filter(a=>a.games>=2&&a.n>=10);
 return {all,latest,prior,periods,shifts,recurring};
}

// Fill gaps only. Leave staff assignments, saved targets and matchups untouched.
export const gamePlans=[
 {name:'Full-court pressure',focus:'Protect the middle. Meet every pass and keep a safety behind the ball.',
  offense:'Use two outlets. Flash to the middle when the ball reaches the sideline. Reverse before the trap arrives.',
  defense:'Stop the first drive and make them score over a set defense.',
  transition:'Attack the advantage after breaking pressure. If numbers are even, organize the half court.',
  special:'After a made basket, run the baseline when permitted. On a dead ball, screen the first receiver free.'},
 {name:'Zone defense',focus:'Make the zone shift before the shot. Find the high post and short corner.',
  offense:'Flash behind the top line. Turn to the rim and read the opposite corner or the baseline cutter.',
  defense:'Communicate cutters and close out under control.',
  transition:'Advance the ball before the zone sets. Send the weak-side forward to the glass and keep floor balance.',
  special:'On baseline inbounds, screen the low defender and occupy the opposite block.'},
 {name:'Three-point shooting',focus:'Identify shooters early and finish every closeout on balance.',
  offense:'Attack the paint and make the next pass when help commits.',
  defense:'Call screens early. Chase shooters off pin-downs. The next defender shows until the chaser recovers.',
  transition:'Call out the nearest shooter on the sprint back. Pursue long rebounds outside the lane.',
  special:'On a late-clock switch, name the new matchup and stay connected on the return pass.'},
 {name:'Interior scoring',focus:'Win the first post position. Force catches away from the block.',
  offense:'Move their size with high screens, then cut behind help.',
  defense:'Apply pressure to the entry pass. Establish weak-side support before denying the post. Contest vertically.',
  transition:'Protect the rim first. Find a body before tracking the rebound.',
  special:'On baseline inbounds, guard the rim and call the first cross screen.'}
];
export function completeStrategy(data,plan){
 const result={...data};
 for(const key of ['focus','offense','defense','transition','special']){
  if(!result[key]?.trim())result[key]=plan[key];
 }
 return result;
}
