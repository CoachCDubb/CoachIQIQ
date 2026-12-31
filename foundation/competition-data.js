import {byTip} from './tip.js';
import {manual,requirements} from './objectives.js';
import {allowed} from './pilot-data.js';
import {categories,contributor} from './shared-data.js';
import {isManager} from './manager-data.js';

export function orderGames(games,today){
 const rank=g=>g.us!=null?2:g.day<today?1:0;
 return [...games].sort((a,b)=>rank(a)-rank(b)||(rank(a)?-1:1)*byTip(a,b));
}

export function stations(p,crew){
 if(!crew)return [];
 const rows=new Map();
 function grant(user,duty){
  if(!user)return;
  if(!rows.has(user)){
   const manager=isManager(user),lead=user===crew.period;
   const name=manager?crew.managers?.[user]:user===p.owner?'Head coach':p.staff?.[user]?.name;
   const valid=lead?allowed(p,user,'results'):manager?!!name:contributor(p,user);
   rows.set(user,{user,name:name||(valid?'Staff':'Check operator'),lead,manager,valid,duties:[]});
  }
  rows.get(user).duties.push(duty);
 }
 grant(crew.period,'Clock, periods and final');
 for(const [key,label] of Object.entries(categories))grant(crew[key],label);
 for(const [i] of (crew.goals||[]).entries())grant(crew['goal'+i],'Objective '+(i+1));
 return [...rows.values()];
}

export function readiness(p,game,connected,counts){
 const issues=[],crew=game?.crew;
 if(!connected)issues.push('Reconnect and wait for the program and schedule to sync.');
 if(!counts)issues.push('Check browser storage before recording plays.');
 else if(counts.size)issues.push('Resolve '+[...counts.values()].reduce((a,b)=>a+b,0)+' pending local changes on this device.');
 if(!p.teams?.length)issues.push('Add a team before scheduling a game.');
 else if(!game)issues.push('Schedule your first matchup.');
 else if(game.us==null&&crew){
  if(!crew.period||!crew.fg||!crew.ft)issues.push('Assign a lead, field goals and free throws.');
  if(stations(p,crew).some(r=>!r.valid))issues.push('Check staff access and republish assignments before entry.');
 }
 return issues;
}

export const training={
 lead:['Lead scorer','Open the scheduled game. Confirm the team, starters and clock. Compare Synced on every iPad before tipoff, period changes and the final.'],
 manager:['Paired manager','Stay signed out. Tap Pair iPad and show the code to the coach. Check This iPad under Synced. Tap a team and jersey before the assigned stat.'],
 staff:['Program staff','Use your own verified sign-in. Open the private invitation and request access. After approval, choose the program and use Find game.'],
 viewer:['Observer','Open Game Day and verify the opponent and date. Follow the game without entering plays. Ask the owner to adjust access if needed.']
};
export const emergency='If Wi-Fi drops, keep the game open. Use paper if saving fails. Review pending plays, reconnect and compare revisions before correcting anything. Never clear site data with unsent plays.';

export function handout(rows,crew){
 return ['CoachSense · Courtside briefing',crew?'Shared entry · Check assignments on each device.':'Single tracker · One scorer records the game.',
  ...Object.values(training).flatMap(([name,text])=>['',name,text]),
  ...rows.flatMap(r=>['',r.lead?'Lead scorer':r.manager?'Manager':'Staff',r.duties.join(' · '),...stationTips(crew,r.user)]),
  '',emergency,'After the game, verify History and backups. Sign out on borrowed devices after syncing.'].join('\n');
}

// Instructions come from assigned capabilities, never private scouting notes.
export function stationTips(crew,user){
 const has=k=>!!user&&crew?.[k]===user;
 const tips=[];
 if(has('period'))tips.push('Pause the clock if you use it. Before changing periods or posting the final, check that scores and revision numbers match and no plays are pending.');
 if(has('fg')||has('ft'))tips.push('Pick the team and jersey before each make or miss. Reselect the shooter for the second free throw.');
 if(has('sub'))tips.push('Confirm five in Rotation. In Entry use Quick sub, select one out and one in, then check the new five.');
 if(has('spot'))tips.push(has('fg')?'Tap the court after the shot or choose Map later.':'Choose the recorded shot and tap its location on the court. Do not enter the shot again.');
 if(has('oreb')||has('dreb'))tips.push('Pick the team that got the rebound. Use offensive if the shooting team keeps the ball and defensive if the other team gets it.');
 if(has('foul')||has('teamFoul'))tips.push('Personal fouls go to the player. Use a team-only foul when the book gives no individual foul. Never enter both for one call.');
 if(crew?.goals?.some((_,i)=>has('goal'+i)))tips.push('Use the assigned game plan controls once per opportunity. Check progress at timeouts.');
 if(!tips.length)tips.push('Review your assignments and verify the game and team before entry. Ask the lead to change duties if needed.');
 return tips;
}

// Scope warnings to published duties. Optional stats are not required by default.
export function missingDuties(crew){
 if(!crew)return [];
 const missing=new Set();
 if(!crew.period)missing.add('Game lead');
 for(const key of ['fg','ft'])if(!crew[key])missing.add(categories[key]);
 (crew.goals||[]).forEach((goal,i)=>{
  if(manual(goal)&&!crew['goal'+i])missing.add('Objective '+(i+1)+' operator');
  for(const key of requirements(goal))if(!crew[key])missing.add(categories[key]);
 });
 return [...missing];
}
