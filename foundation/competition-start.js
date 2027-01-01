import {nativeScoring,launchLabels} from './court-launch.js';
import {allowed,grants} from './pilot-data.js';
import {stations,missingDuties} from './competition-data.js';

export function scheduleBatch(rows,size,highlight){
 const visible=rows.slice(0,size);
 if(highlight&&!visible.some(g=>g.id===highlight)){
  const match=rows.find(g=>g.id===highlight);
  if(match)visible.push(match);
 }
 return {visible,left:rows.length-visible.length};
}

export function destinations(p,uid,basketball){
 if(!p?.members.includes(uid))return [];
 const entries=[['Home','nav','Home','program'],['Game Day','nav','Game Day','schedule games calendar live scoreboard pregame check shared stats rotation substitutions huddle timeouts start resume keep score record points enter basket sub lineup change period end game'],['History','nav','History','finals scores postgame results box score past games final report print finished game']];
 if(p.owner===uid){
  if(p.teams?.length)entries.push(['Season setup','onboard','','import upload roster schedule spreadsheet excel pdf sheets documents add team list file load names']);
  entries.push(['Photos & logos','media','','school team picture opponent logo branding']);
  if(basketball)entries.push(['Customize Coach Board','coach-board','','alerts timeout halftime change settings']);
  if(basketball)entries.push(['Competition setup','launch','','roster schedule checklists']);
 }
 if(allowed(p,uid,'schedule')&&p.teams?.length)entries.push(['Schedule a game','game','','add new game opponent date']);
 if(allowed(p,uid,'results')){
  entries.push(['Players','nav','Players','roster profiles add player edit jersey number name']);
  if(basketball)entries.push(['Film Room in History','all-finals','film','video clips replay highlights teaching tape'],['Season analytics','season','','reports shooting shot charts trends lineup minutes statistics'],['Backup & recovery','backups','','restore lost saved copies download data']);
 }
 if(allowed(p,uid,'practice'))entries.push(['Practice','nav','Practice','attendance development drills plan week goals player training roll call']);
 if(allowed(p,uid,'scout'))entries.push(['Scouting','nav','Scouting','game plan opponent prepare tendencies matchup report']);
 if(basketball)entries.push(['Coach help','coach-help','','getting started instructions larger controls big buttons text size make easier read font screen help'],['Video lessons','lessons','','tutorials how to learn watch clips'],['Try a practice game','rehearse','','demo trial sample scrimmage score undo substitution'],['Two-iPad gym check','gym','','rehearsal competition readiness test practice game staff equipment scorebook verification'],['Device checks','pilot','','ipad storage sync offline network gym rehearsal check wifi internet test connection'],['Program walkthrough','walkthrough','','onboarding training help getting started checklist manager briefing']);
 entries.push(['Customize Home','identity','','shortcuts favorites layout'],['Account & privacy','privacy','','sign in change password email account access sign out']);
 entries.push(['Teams','nav','Teams','levels'],['Staff','nav','Staff','invite permissions'],['Settings','nav','Settings','account branding display dark mode pair second ipad assign stats devices manager setup play clock shot clock coach board customize alerts change helper duties']);
 return entries;
}

export function assignmentSummary(p,game,uid){
 const crew=game.crew;
 if(nativeScoring()&&game.us==null&&p.owner===uid&&allowed(p,uid,'results')&&(p.sport??'basketball')==='basketball'){
  if(crew?.ipad)return {title:'Game in progress',detail:'Tap Resume game on the lead iPad to keep scoring.'};
  if(!crew)return {title:'How many iPads?',detail:'Scoring alone? Tap '+launchLabels.solo+'. With helpers, tap '+launchLabels.crew+' on the lead iPad.'};
 }
 if(!crew)return {title:'Single tracker',detail:allowed(p,uid,'results')?(p.owner===uid?'One iPad? Tap Start / resume. Using two or more? Tap Assign stats first.':'Tap Start / resume to score on this iPad. For multiple iPads, ask the head coach to assign stats.'):'Tap Watch live to follow the game. Ask your coach to assign you stats.'};
 const rows=stations(p,crew),mine=rows.find(r=>r.user===uid);
 const errors=missingDuties(crew);
 if(rows.some(r=>!r.valid))errors.push('operator access');
 const title=errors.length?'Check '+errors.join(' · '):mine?.valid?(mine.lead?'Game lead':'Your station')+' · '+mine.duties.length+(mine.duties.length===1?' duty':' duties'):'No entry duties';
 const detail=errors.length?(p.owner===uid?'Open Assign stats and check the highlighted duties before anyone records a play.':'Ask the head coach to check the setup.'):
  mine?.valid?mine.duties.slice(0,3).join(' · ')+(mine.duties.length>3?' +'+(mine.duties.length-3):''):'Tap Shared stats to follow the game.';
 return {title,detail,review:!!errors.length};
}

export function pregame(p,g,uid,btn,safe){
 const r=assignmentSummary(p,g,uid);
 const plan=g.crew?.ipad&&nativeScoring()?'Game setup':g.crew?'Plan '+g.crew.version+' · '+(g.crew.roster?.length?g.crew.roster.length+' players':'Check roster'):'Game setup';
 return '<div class="tipoff'+(r.review?' review':'')+'"><div><small>'+safe(plan)+'</small><strong>'+safe(r.title)+'</strong><p>'+safe(r.detail)+'</p></div>'+btn('Pregame check','pregame',g.id)+'</div>';
}

export const presets=[
 ['View only','Read only',[]],
 ['Stat entry only','Statistician',[]],
 ['Scorekeeper with backups','Statistician',['results']],
 ['Practice coach','Assistant coach',['practice']],
 ['Opponent scout','Assistant coach',['scout']],
 ['Schedule coordinator','Assistant coach',['schedule']]
];
export function accessLine(p,id){
 if(p.owner===id)return 'Program owner';
 const enabled=Object.keys(grants).filter(k=>allowed(p,id,k)).map(k=>grants[k]);
 return enabled.join(' · ')||(p.staff?.[id]?.role==='Read only'?'View only':'No extra permissions');
}
export function setupAccess(form){
 const role=form.elements.namedItem('role'),planning=form.elements.namedItem('practice');
 const preset=form.elements.namedItem('preset'),checks=[...form.querySelectorAll('[type=checkbox]')];
 const note=form.querySelector('[data-access-note]');
 function describe(){
  for(const c of checks)c.disabled=role.value==='Read only'||(c.name==='development'&&!planning.checked);
  const enabled=checks.filter(c=>c.checked&&!c.disabled).map(c=>grants[c.name]);
  note.textContent=role.value==='Read only'?'View only · Cannot enter shared stats.':
   (enabled.join(' · ')||'No extra permissions')+'. Shared entry requires a game assignment.';
 }
 preset.onchange=()=>{
  const item=presets[preset.selectedIndex-1];
  if(!item)return;
  role.value=item[1];
  for(const c of checks)c.checked=item[2].includes(c.name);
  describe();
 };
 for(const el of [role,...checks])el.onchange=()=>{preset.selectedIndex=0;describe();};
 describe();
}
export function staffGuide(p,uid,upcoming,btn,safe){
 const head=p.owner===uid;
 const match=upcoming.find(g=>g.crew&&stations(p,g.crew).some(r=>r.user===uid&&r.valid))||upcoming[0];
 const title=match?safe(match.team+' vs '+match.opponent+' · '+match.day):'No upcoming game';
 return '<div class="staff-start"><div><small>'+(head?'GAME STAFF':'YOUR NEXT GAME')+'</small><h2>'+title+'</h2>'+
 (match?'<p>'+safe(assignmentSummary(p,match,uid).detail)+'</p>'+btn('Open matchup','tour-game',match.id)+btn('Pregame check','pregame',match.id):btn('View schedule','schedule-list'))+
 '</div><div><h3>'+(head?'Pair a manager':'Your access')+'</h3><p>'+
 (head&&nativeScoring()?'On each helper iPad, open Basketball and tap Join game. Enter the code from the lead iPad.':head?'Helping for one game? The manager stays signed out and taps Pair iPad. The coach enters that code under Assign stats.':safe(accessLine(p,uid))+'. Use your own sign-in. If a duty is missing, ask the head coach to republish assignments.')+'</p>'+
 (head&&match?btn('Set up game iPads','assign',match.id):'')+'</div></div>';
}
