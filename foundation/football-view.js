import {programBar} from './coach-shell.js';
import {footballIcon,ballArt} from './football-art.js';
import {rulesets,duplicates,availability,positions} from './football.js';

export const tabs=['Home','Roster','Depth chart','Playbook','Analytics','Coordinator','Schedule','Staff','Settings'];
export function footballView({fieldFixture,fieldApp,p,role,head,can,page,menu,teamFilter,filter,cover,badge,shown,date,btn,safe,error,preferred}){
 const tab=(name,text=name)=>btn(text,'fb-tab',name,name===page?'primary':'');
 const team=filter||p.teams[0];
 const future=shown.filter(g=>g.us==null&&g.day>=date);
 const activeGame=fieldApp&&head&&shown.find(g=>g.id===fieldFixture&&g.us==null);
 const pending=shown.filter(g=>g!==activeGame&&g.us==null&&g.day<date).reverse();
 const upcoming=activeGame||future[0],finals=shown.filter(g=>g.us!=null);
 const record=[finals.filter(g=>g.us>g.them).length,finals.filter(g=>g.us<g.them).length,finals.filter(g=>g.us===g.them).length];
 const dateText=g=>new Date(g.day+'T12:00').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',year:'numeric'});
 function gameActions(g){
  const native=fieldApp&&head&&g.us==null;
  if(native&&fieldFixture===g.id)return btn('Resume on iPad','fb-resume',g.id,'primary');
  let actions=native?btn('Start on iPad','fb-field',g.id,'primary'):'';
  actions+=btn(g.us!=null?'Game report':native?'Track online':'Track football','fb-live',g.id,g.us==null&&!native?'primary':'');
  if(page==='Schedule'){
   if(can('results'))actions+=btn(g.us==null?'Enter final':'Edit score','fb-score',g.id);
   if(can('schedule')&&g.us==null)actions+=btn('Edit game','fb-edit',g.id);
   if(head)actions+=btn('Remove','fb-remove',g.id);
  }
  return actions;
 }
 const game=g=>`<div class="fb-game" data-match-id="${safe(g.id)}"><div><small>${safe(g.team)} · ${safe(g.site)}</small><h3>${safe(g.opponent)}</h3>${safe(dateText(g))} · ${g.time?safe(new Date(g.day+'T'+g.time).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})):'Kickoff TBD'}</div>
 ${g.us!=null?'<strong>Final · '+(g.us===g.them?'Tie':g.us>g.them?'Won':'Lost')+' '+safe(g.us)+'–'+safe(g.them)+'</strong>':''}
 <div class="fb-actions">${gameActions(g)}</div></div>`;
 let html=`<div class="fb">${programBar(menu,btn)}
 <div class="fb-banner ${page==='Home'?'stadium':''}">${cover?'<button type="button" class="show-photo team-frame" aria-label="View full team photo"><img class="fb-photo" src="'+cover+'" alt=""></button>':''}
 ${page==='Home'&&!cover?ballArt:''}<div class="fb-mark">${badge}</div><div><small>FOOTBALL &nbsp; / &nbsp; ${safe(p.season)}</small><h1>${safe(p.name)}</h1>${safe(role)} · ${safe(p.ruleset)}</div></div>
 <div class="fb-tabs" role="navigation" aria-label="Football">${tabs.map(t=>tab(t).replace('>',()=> '>'+footballIcon(t))).join('')}</div>
 <div class="fb-body"><div class="fb-switch"><h2>${page==='Home'?'Team overview':page}</h2>${team&&['Home','Schedule','Roster','Depth chart','Playbook','Analytics','Coordinator'].includes(page)?teamFilter:''}</div>
 ${error?'<p role="status">'+safe(error)+'</p>':''}`;
 if(!team&&['Home','Roster','Depth chart','Playbook','Analytics','Coordinator','Schedule'].includes(page))return html+'<h3>Start with a team level</h3>'+(head?btn('Add team','team','','primary'):'Ask your head coach to add a team.');
 if(page==='Home'||page==='Schedule'){
  html+='<details class="pairGuide45"><summary>Set up iPads · 1–8 devices</summary>'+
   '<p><b>Lead iPad</b> · In the CoachSense app, the head coach opens Schedule → Start on iPad while online. For one iPad, choose Start game and keep all units.</p>'+
   '<p><b>More iPads</b> · Tap Add iPads on the lead. Each helper opens Football → Assistant iPad and enters their own nine-digit code. Compare the second number before approving. Keep Wi-Fi and Bluetooth on and allow Local Network.</p>'+
   '<p><b>Assignments</b> · In Start game, assign offense, defense and special teams. Everyone else can follow Coach. Change roles during the game under Staff.</p>'+
   '<p>Browser scoring requires internet and uses signed-in staff. Use one scoring method per game.</p></details>';
 }
 if(page==='Home'){
  html+='<div class="fb-grid"><div class="fb-card fb-next"><small>'+(activeGame?'ON THIS IPAD':upcoming?.day===date?'GAME DAY':'NEXT GAME')+'</small>'+(upcoming?game(upcoming):'<h3>No upcoming games</h3>')+(can('schedule')&&!upcoming?btn('Add game','fb-game','','primary'):tab('Schedule','View schedule'))+'</div><div class="fb-card"><small>'+safe(filter||'All teams')+' · WINS / LOSSES / TIES</small><h2 class="fb-record">'+record.join(' – ')+'</h2>'+(finals.length?'Last final · '+safe(finals.at(-1).opponent)+' · '+safe(finals.at(-1).us)+'–'+safe(finals.at(-1).them):'Record updates after each final.')+'</div></div>';
  if(pending.length)html+='<details class="fb-pending" '+(!upcoming?'open':'')+'><summary>Past games without a final score ('+pending.length+')</summary>Open Track football to review or continue a game.'+pending.map(game).join('')+'</details>';
  if(head&&!error&&!shown.length)html+='<div class="coach-steps"><h3>Get ready for your first game</h3><p>Start with your players. Set starters and backups in Depth chart, then use Playbook to draw your first play.</p>'+tab('Roster','1 · Roster')+tab('Depth chart','2 · Depth chart')+tab('Playbook','3 · Playbook')+'</div>';
  html+='<h3>Quick actions</h3><div class="fb-actions">'+tab('Analytics','Play effectiveness')+(can('viewRoster')&&!(head&&!error&&!shown.length)?tab('Roster','Open roster')+tab('Depth chart'):'')+(can('schedule')?btn('Import schedule','fb-schedule'):'')+tab('Staff',head?'Invite staff':'View staff')+(head?btn('Photos & logos','media'):'')+'</div>';
 }
 if(page==='Schedule'){
  if(can('schedule'))html+='<div class="fb-actions">'+btn('Add game','fb-game','','primary')+btn('Import schedule','fb-schedule')+'</div>';
  if(!shown.length)html+='<p>No games scheduled for this selection.</p>';
  for(const [label,items] of [['On this iPad',activeGame?[activeGame]:[]],['Upcoming',future.filter(g=>g!==activeGame)],['Awaiting final',shown.filter(g=>g!==activeGame&&g.us==null&&g.day<date)],['Finals',finals.reverse()]]){
   if(items.length)html+='<h3>'+label+'</h3>'+items.map(game).join('');
  }
 }
 if(page==='Analytics'){
  html+='<div id="football-list" data-analysis>Opening analytics…</div>';
 }
 if(page==='Playbook'){
  html+=can('viewPlan')&&can('viewRoster')?'<div id="football-list" data-book>Loading plays…</div>':'<p>Ask your head coach for Playbook viewing access under Staff.</p>';
 }
 if(page==='Coordinator'){
  html+=can('viewPlan')&&can('viewRoster')?'<div id="football-list" data-week>Loading game plan…</div>':'<p>Ask your head coach for Coordinator access under Staff.</p>';
 }
 if(page==='Depth chart'){
  html+=can('viewRoster')?'<div id="football-list" data-depth>Loading depth chart…</div>':'<p>Ask your head coach for roster viewing access under Staff to see lineups.</p>';
 }
 if(page==='Roster'){
  html+=can('viewRoster')?'<div id="football-list" aria-live="polite">Loading roster…</div>':'<p>Ask your head coach for roster access under Staff.</p>';
 }
 if(page==='Settings'){
  html+='<h3>'+safe(p.ruleset)+' · '+safe(rulesets[p.ruleset])+'</h3><p>Default quarter length for planning. Confirm local rules with your league.</p>'+
   (head?'<div class="fb-actions">'+btn('Branding & rules','settings')+btn('Photos & logos','media')+btn('Add team','team')+'</div>':'')+
   '<h3>Team levels</h3>'+p.teams.map(safe).join(' · ')+ '<p>Each team has its own roster. All staff can see the schedule.</p>'+btn(preferred?'Remove default program':'Open this program by default','fb-default')+btn('Account & privacy','privacy')+btn('Development Hub','hub');
 }
 return html;
}

export function renderRoster(root,team,players,editable,btn,safe,state,owner=false){
 const shared=duplicates(players);
 const groups=[...new Set(players.flatMap(positions))].sort();
 const options=(items,val)=>items.map(x=>'<option '+(x===val?'selected':'')+'>'+safe(x)+'</option>').join('');
 root.innerHTML='<p>'+safe(team)+' · '+players.length+' of 300 players</p>'+
  (editable?'<div class="fb-actions">'+btn('Add player','fb-add','','primary')+btn('Import roster','fb-import')+'<a href="CoachIQ-Football.xlsx" download="CoachSense-Football.xlsx">Download template</a></div>':'')+
  (shared.length?'<p class="fb-warning">Shared jersey numbers · '+shared.map(n=>'#'+n).join(', ')+'. Check players before game day.</p>':'')+
  '<div class="fb-search"><input type="search" aria-label="Find player" placeholder="Name, number or position"><select aria-label="Unit">'+options(['All units','Offense','Defense','Special teams','Two-way'],state.unit)+'</select><select aria-label="Position">'+options(['All positions',...groups],state.position)+'</select><select aria-label="Availability">'+options(['All statuses',...availability],state.status)+'</select></div><div class="fb-results"></div>';
 const [query,unit,position,status]=root.querySelectorAll('input,select');
 query.value=state.text||'';
 function list(){
  Object.assign(state,{text:query.value,unit:unit.value,position:position.value,status:status.value});
  const rows=players.filter(p=>[true,p.offense,p.defense,p.special,p.offense&&p.defense][unit.selectedIndex]&&
   (!position.selectedIndex||positions(p).includes(position.value))&&(!status.selectedIndex||p.status===status.value)&&[p.name,p.number,p.offense,p.defense,p.special].join(' ').toLowerCase().includes(query.value.trim().toLowerCase().replace(/^#/,'')));
  root.querySelector('.fb-results').innerHTML=rows.map(p=>'<div class="fb-game"><strong><img hidden alt="" class="fb-face" data-face="'+safe(p.id)+'">'+(p.number?'#'+safe(p.number)+' · ':'')+safe(p.name)+'</strong><div>'+[p.grade,p.offense&&'Offense · '+p.offense,p.defense&&'Defense · '+p.defense,p.special&&'ST · '+p.special,p.status].filter(Boolean).map(safe).join(' / ')+'</div>'+(editable?'<div class="fb-person-actions">'+(owner?btn('Photo','fb-face',p.id):'')+btn('Edit','fb-player',p.id)+btn('Remove','fb-drop',p.id)+'</div>':'')+'</div>').join('')||(players.length?'No matches. Try another filter.':'No players yet.');
 }
 query.oninput=unit.onchange=position.onchange=status.onchange=list;list();
}
