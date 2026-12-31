import {tip} from './tip.js';
import {probeQueue} from './court-status.js';
import {add,group,button} from './practice-ui.js';
import {allowed,readChecks} from './pilot-data.js';
import {orderGames,stations,missingDuties,readiness,stationTips,training,emergency,handout} from './competition-data.js';

export function walkthrough({program,p,games,uid,today,filter,perform,connected,waiting,selected}){
 const owner=p.owner===uid,can=key=>allowed(p,uid,key);
 const list=orderGames(games,today);
 const panel=add(document.body,'dialog',null,'tour');
 panel.setAttribute('aria-label','Program walkthrough');
 const top=group(panel,'tour-top');
 add(top,'strong','Program walkthrough');
 button(top,'Close',()=>panel.close());
 const hero=group(panel,'tour-hero');
 add(hero,'small',owner?'HEAD COACH':p.staff?.[uid]?.role||'STAFF');
 add(hero,'h2',p.name);
 const picker=add(hero,'select');
 picker.setAttribute('aria-label','Walkthrough matchup');
 for(const g of list)add(picker,'option',[g.day,tip(g.time),g.team].filter(Boolean).join(' · ')+' vs '+g.opponent+(g.us==null?'':' · Final')).value=g.id;
 picker.hidden=!list.length;
 const initial=list.find(g=>g.id===selected)||list.find(g=>g.team===filter);
 if(initial)picker.value=initial.id;
 const status=group(panel,'tour-status');
 status.setAttribute('role','status');
 const area=group(panel,'tour-body');
 const release=document.querySelector('header small')?.textContent;
 const context=JSON.stringify([p.staff,p.members,p.season,p.teams,p.name]);
 panel.matchesProgram=(next,rows)=>!!next&&rows===games&&context===JSON.stringify([next.staff,next.members,next.season,next.teams,next.name]);
 const current=()=>list.find(g=>g.id===picker.value);
 let storage=false;
 function probe(){
  try{storage=probeQueue(localStorage,'station-probe:'+crypto.randomUUID());}catch{storage=false;}
 }
 probe();
 function audit(){
  const issues=readiness(p,current(),connected(),waiting());
  const game=current();
  const gaps=game?.us==null?missingDuties(game?.crew):[];
  if(!storage)issues.push('This iPad can’t save plays. Pause scoring and check available storage.');
  if(gaps.length)issues.push('Missing duties · '+gaps.join(' · '));
  status.replaceChildren();
  status.classList.toggle('attention',!!issues.length);
  add(status,'strong',issues.length?'Check before you start scoring':'Schedule connected');
  for(const issue of issues)add(status,'p',issue);
  if(!issues.length)add(status,'p','This iPad can save plays. Run this check on every other iPad before the game.');
  if(!storage)button(status,'Retry local saving',()=>{probe();audit();});
 }
 function draw(){
  audit();area.replaceChildren();
  const game=current(),crew=game?.crew,rows=stations(p,crew);
  const final=game?.us!=null,lead=crew?.period===uid;
  function action(parent,label,act,id=''){
   button(parent,label,()=>{panel.close();perform({act,id});});
  }
  const box=group(area,'tour-duty');
  const mine=rows.find(r=>r.user===uid);
  add(box,'small',final?'FINAL':crew?'PLAN '+crew.version:'GAME DAY');
  add(box,'h3',final?game.us+' – '+game.them:!game?'Choose a matchup':!crew?'Single tracker':mine?.valid?'Your assignments':'You have no stats assigned');
  if(final)add(box,'p','Compare the final score with the official scorebook. Save a backup before you leave.');
  else if(mine?.valid)add(box,'p',mine.duties.join(' · '));
  else if(game)add(box,'p',crew?'Ask the head coach before entering plays.':can('results')?'Scoring alone? Tap Start / resume. For two or more scorers, assign each stat to one person first.':'Ask the head coach for a game assignment.');
  if(crew&&!final){
   const count=crew.roster?.length||0;
   add(box,'p',count?'Game roster · '+count+' players. Confirm numbers in Rotation.':'No roster yet. Check the five players on the court and enter their jersey numbers.');
  }
  if(game&&!crew&&!final&&can('results'))action(box,'Start / resume','track',game.id);
  if(crew&&!final&&!mine?.valid)action(box,'View shared board','shared',game.id);
  if(crew&&!final&&mine?.valid)action(box,'Open stat entry','shared',game.id);
  if(!final&&game&&owner)action(box,crew?'Review assignments':'Set up iPads','devices',game.id);
  if(game&&!final){
   const prep=group(box,'tipoff-steps');
   const details=mine?.valid?stationTips(crew,uid):[];
   const items=['Match '+game.team+' vs '+game.opponent+' · '+[game.day,tip(game.time)].filter(Boolean).join(' · ')+'.',
    ...details,crew?'On every iPad compare the game, score, plan, revision and zero pending under Synced.':'Confirm one scorer, the starting five and the paper book.'];
   for(const text of items)add(prep,'p',text);
   if(owner&&crew&&rows.some(r=>!r.valid))action(box,'Fix staff access','nav','Staff');
   if(can('scout'))action(box,'Review game plan','scout',game.id);
   if(can('results'))action(box,'Check roster','tour-roster',game.id);
  }
  if(final&&crew)action(box,'Review box score','shared',game.id);
  if(final&&can('results'))action(box,'Film Room','film',game.id);
  if(final)action(box,'Open history','all-finals');
  if(rows.length){
   const roster=add(box,'details');
   add(roster,'summary','Station duties · '+rows.length);
   for(const row of rows){
    add(roster,'strong',row.name+(row.user===uid?' · You':'')+(row.valid?'':' · Check access'));
    add(roster,'p',row.duties.join(' · '));
   }
   add(roster,'p','Published duties do not confirm that a device is paired or online.');
  }
  const paths=group(area,'tour-path');
  const title=group(paths,'tour-progress');
  add(title,'h3','Program checklist');
  const progress=add(title,'b');
  const bar=add(paths,'progress');
  bar.setAttribute('aria-label','Walkthrough progress');
  const steps=[];
  const step=(...params)=>steps.push(params);
  if(owner)step('School and teams','Check the season, colors and every team level.','Teams','nav','Teams');
  if(owner&&p.teams?.length)step('Roster and schedule','Review jersey numbers and dates before importing. Check the team filter on Game Day.','Season setup','onboard');
  else if(can('results'))step('Players','Check the roster and jersey numbers for this team.','Players',game?'tour-roster':'nav',game?.id||'Players');
  step('Staff access',owner?'Approve verified staff with only the access they need. Pair game managers separately.':'Verify your role and permissions before the game.','Staff','nav','Staff');
  if(can('practice'))step('Practice','Review player development targets and the next practice plan.','Practice','nav','Practice');
  if(can('scout'))step('Opponent prep','Check the scouting report, objectives and printed game plan.','Scouting','nav','Scouting');
  step('Device rehearsal','Run checks on this device. Test sleep, Wi-Fi loss and recovery with fictional players.','Device checks','pilot');
  step('Tipoff and live entry',crew?'Compare game, plan, revision and zero pending on each iPad. Confirm starters.':'Confirm the scorer and fallback paper book. Prepare the tracker online.','Game Day',game?'tour-game':'schedule-list',game?.id);
  step('Postgame',lead||can('results')?'Compare the scorebook, post once and verify the final in History.':'Verify your entries synced and check the final in History.','History','all-finals');
  if(can('results')){
   step('Recovery','Check backups and rehearse a restore with fictional records.','Backup & recovery','backups');
   step('Season review','Check team trends, individual totals and coaching reports.','Season analytics','season');
  }
  const key='walkthrough:'+JSON.stringify([program,uid,p.season,release,game?.id,game?.team,game?.day,game?.opponent,game?.us,game?.them,crew?.version,steps.map(s=>s[0])]);
  let saved;
  try{saved=localStorage.getItem(key);}catch{}
  const marks=readChecks(saved,steps.length);
  const update=()=>{
   bar.max=steps.length;bar.value=marks.filter(Boolean).length;
   progress.textContent=bar.value+' / '+steps.length;
  };
  update();
  const note=add(paths,'p','Mark each step after checking it. Progress stays on this device for this matchup and setup. These marks do not certify readiness.');
  steps.forEach(([name,text,label,act,id],i)=>{
   const row=group(paths,'tour-step');
   const field=add(row,'label');
   const check=add(field,'input');check.type='checkbox';check.checked=!!marks[i];
   check.setAttribute('aria-label',name);
   const info=group(field,'tour-text');
   add(info,'strong',name);add(info,'p',text);
   action(row,label,act,id);
   check.onchange=()=>{
    marks[i]=check.checked?Date.now():0;update();
    try{localStorage.setItem(key,JSON.stringify(marks));}catch{note.textContent='Storage unavailable. Progress is temporary.';}
   };
  });
  const staff=group(area,'tour-staff');
  add(staff,'h3','Staff briefing');
  const role=add(staff,'select');role.setAttribute('aria-label','Training role');
  for(const [value,[name]] of Object.entries(training))add(role,'option',name).value=value;
  role.value=lead||(!crew&&can('results'))?'lead':mine||owner?'staff':'viewer';
  const guide=add(staff,'p');
  role.onchange=()=>guide.textContent=training[role.value][1];role.onchange();
  add(staff,'p',emergency);
  button(staff,'Save staff briefing',()=>{
   const a=add(staff,'a');
   const url=URL.createObjectURL(new Blob([handout(rows,crew)],{type:'text/plain'}));
   a.href=url;a.download='CoachSense-staff.txt';a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  });
  add(staff,'small','No names, sign-in links or pairing codes.');
 }
 picker.onchange=draw;
 panel.refresh=audit;
 const events=['storage','online','offline'];
 for(const type of events)window.addEventListener(type,audit);
 panel.onclose=()=>{for(const type of events)window.removeEventListener(type,audit);panel.remove();};
 draw();panel.showModal();
 return panel;
}
