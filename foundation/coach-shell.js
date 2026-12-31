import {allowed} from './pilot-data.js';

export function programBar(menu,btn){
 return `<div class="coach-switch">
 <select aria-label="Switch program" id="program">${menu}</select>
 ${btn('+ Program','new')}
 <button class="coach-find" data-act="find" data-id=""><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.3"><circle cx="10" cy="10" r="7"/><path d="m15 15 7 7"/></svg>Find game or tool</button>
 </div>`;
}

export function firstVisit(btn){
 return `<section class="coach-start">
 <div><small>WELCOME TO COACHSENSE</small><h1>How are you joining?</h1></div>
 <div class="start-paths">
 <article><small>HEAD COACH</small><h2>Start a program</h2><p>Choose basketball or football. Add your school and season, then bring in your teams.</p>${btn('Create program','new','','primary')}</article>
 <article><small>STAFF</small><h2>Join a program</h2><p>Open the invitation link your head coach sent you while signed in to this account. Wait for approval here.</p><strong>Already on staff?</strong> Check that you signed in with the right email.</article>
 </div>
 <div class="try-score"><div><strong>Want to try scoring first?</strong><br>Play a sample basketball game. Nothing saves to your school.</div>${btn('Try a practice game','rehearse')}</div>
 </section>`;
}

// Recompute on each refresh and just before routing. No player data in the index.
export function footballLinks(p,uid){
 if(p?.sport!=='football'||!p.members.includes(uid))return [];
 const can=key=>allowed(p,uid,key);
 const links=[['Home','fb-tab','Home','program overview next game record'],
  ['Schedule','fb-tab','Schedule','game day gameday live score kickoff calendar final results report track stats'],
  ['Analytics','fb-tab','Analytics','season trends plays play effectiveness performance scouting reports'],
  ['Staff','fb-tab','Staff','coach permissions roles'+(p.owner===uid?' invite assistant coach access':'')],
  ['Settings','fb-tab','Settings','program account default dark mode display']];
 if(can('viewRoster')){
  links.push(['Roster','fb-tab','Roster','player numbers positions jerseys'+(can('editRoster')?' add import upload sheets excel pdf':'')],
   ['Depth chart','fb-tab','Depth chart','lineup personnel packages starters second string backup substitution']);
  if(can('viewPlan'))links.push(['Playbook','fb-tab','Playbook','plays routes formation design motion blocking coverage call sheets'],
   ['Coordinator','fb-tab','Coordinator','game plan week preparation scouting tendencies opponent']);
 }
 if(can('schedule')&&p.teams?.length)links.push(['Add game','fb-game','','schedule new matchup opponent'],['Import schedule','fb-schedule','','upload schedule sheets excel pdf games']);
 if(p.owner===uid)links.push(['Photos & logos','media','','picture team photo school logo'],['Branding & rules','settings','','colors school name quarter length'],['Add team','team','','level varsity freshman jv']);
 return links;
}
