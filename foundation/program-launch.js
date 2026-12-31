import {readDocument,formats,help,pasteBox,pasted} from './document-import.js';
import {brand} from './branding.js';
import {tip,byTip} from './tip.js';
import {scheduleRows} from './season-setup.js';
import {lineup} from './roster-data.js';
import {add,group,actions,button,field} from './practice-ui.js';

const key=s=>s.toLowerCase().trim().replace(/\s+/g,' ');
const label=(s,n)=>typeof s==='string'&&s.trim()&&s.length<=n&&!/[\x00-\x1f]/.test(s);
export function readPack(text){
 const data=JSON.parse(text);
 if(data?.format!=='CoachIQ schedule 1'||!label(data.program,80)||!label(data.season,30)||
    !Array.isArray(data.games)||!data.games.length||data.games.length>120)throw Error('Choose a CoachSense schedule with 1–120 games.');
 const teams=new Map(),seen=new Set();
 const games=data.games.map(({team,day,opponent,site,review='',time='',...extra},i)=>{
  if(Object.keys(extra).length||!label(team,50)||!label(day,10)||!label(opponent,80)||!label(site,7)||
     (review!==''&&!label(review,120))||(time!==''&&!(typeof time==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(time))))
   throw Error('Check schedule game '+(i+1)+'. Only scheduled games can be loaded.');
  if(!teams.has(key(team)))teams.set(key(team),team.trim());
  const [game]=scheduleRows([day,opponent,site].join('\t'),teams.get(key(team)),[]).games;
  const id=JSON.stringify([game.team,game.day,key(game.opponent)]);
  if(seen.has(id))throw Error('Duplicate game in file. Check '+game.opponent+' on '+game.day+'.');
  seen.add(id);
  return {...game,time,review};
 });
 return {program:data.program,season:data.season,teams:[...teams.values()],games:games.sort(byTip)};
}

export function comparePack(pack,mapping,existing,today){
 const targets=[...mapping.values()].filter(Boolean).map(key);
 if(new Set(targets).size!==targets.length)throw Error('Choose a different destination for each team.');
 return pack.games.map(({team:source,day,opponent,site,time,review})=>{
  const team=mapping.get(source);
  const matches=existing.filter(g=>team&&key(g.team)===key(team)&&g.day===day);
  const saved=matches.find(g=>key(g.opponent)===key(opponent));
  const blocked=!team?'Team skipped':saved?(saved.us!=null?'Final on file':saved.site!==site?'Site differs':time&&time!==saved.time?'Saved time differs or is missing':'Already scheduled'):day<today?'Date passed':'';
  const caution=[review,matches.length&&!saved?'Another game on this date':''].filter(Boolean).join(' · ');
  return {game:{team,day,opponent,site,...(time?{time}:{})},source,time,blocked,caution};
 });
}

export function launchRows(teams,players,games,today){
 return teams.map(team=>{
  const roster=lineup(players,team);
  const open=games.filter(g=>g.team===team&&g.us==null);
  const next=open.filter(g=>g.day>=today).sort(byTip)[0];
  return {team,count:roster.length,next,past:open.filter(g=>g.day<today).length};
 });
}

export function programLaunch(p,store,go,today,waiting){
 const dlg=add(document.body,'dialog',null,'watch practice center onboarding launch');
 dlg.setAttribute('aria-label','Competition setup');
 dlg.onclose=()=>dlg.remove();
 const bar=group(dlg,'bar');
 add(bar,'strong','Competition setup');
 const close=button(bar,'Close',()=>dlg.close());
 const hero=group(dlg,'center-hero');
 const {logo}=brand(p);
 if(logo){
  const mark=add(hero,'img');
  mark.src=logo;mark.alt='';
 }
 add(hero,'small',p.season+'   /   BASKETBALL');
 add(hero,'h2',p.name);
 const summary=add(hero,'p','Checking saved rosters and games…');
 const note=add(dlg,'p');
 note.setAttribute('role','status');
 const body=group(dlg,'launch-body');
 const jump=(parent,title,act,id='',primary=false)=>button(parent,title,()=>{dlg.close();go({act,id});},primary);
 dlg.showModal();
 async function load(){
  body.replaceChildren();
  try{
   const {directory,games}=await store.load();
   if(!dlg.open)return;
   const rows=launchRows(p.teams||[],directory.players,games,today());
   summary.textContent=rows.length?rows.length+' teams · '+rows.filter(r=>r.count>=5).length+' with 5+ players · '+rows.filter(r=>r.next).length+' with upcoming games':'Add your first team to start.';
   const tools=actions(body);
   button(tools,'Load schedule file',()=>upload(games),true);
   jump(tools,'Add team','team');
   jump(tools,'School branding','settings');
   const grid=group(body,'launch-grid');
   for(const {team,count,next,past} of rows){
    const card=add(grid,'section',null,'center-row');
    add(card,'small',count+' / 20 ACTIVE');
    add(card,'h3',team);
    add(card,'p',next?[next.day,tip(next.time),next.site].filter(Boolean).join(' · ')+' vs '+next.opponent:'No upcoming game');
    if(past)add(card,'p',past+' awaiting a final');
    jump(card,count<5?'Set up roster':'Roster & schedule','onboard',team,count<5);
    if(next)jump(card,'Pregame check','pregame',next.id,count>=5);
    if(past)jump(card,'Review schedule','open',team);
   }
   const check=add(body,'section',null,'center-row');
   add(check,'h3','Before tipoff');
   const queue=waiting();
   add(check,'p',queue?.size===0?'No pending shared plays on this device.':queue?'Sync pending plays in '+queue.size+' games here.':'Check storage before taking stats.');
   add(check,'p','Check every iPad separately. Verify the same game, plan and revision with zero pending plays. Confirm starters against the scorebook.');
   const links=actions(check);
   jump(links,'Device checks','pilot', '',true);
   jump(links,'Staff access','nav','Staff');
   jump(links,'Program walkthrough','walkthrough');
  }catch{
   summary.textContent='Unable to check the program. Reconnect and verify owner access.';
   button(body,'Retry',load);
  }
 }
 function upload(existing){
  body.replaceChildren();note.textContent='';
  button(body,'Back to teams',load);
  const file=field(body,'Schedule document or CoachSense JSON','schedule-file','','file');
  file.accept=formats+',.json,application/json';
  add(body,'p',help);
  const paste=pasteBox(body,file);
  const use=button(paste.parentElement.parentElement,'Read pasted schedule',()=>file.onchange());
  const review=group(body,'launch-review');
  file.addEventListener('pastechange',()=>{review.replaceChildren();note.textContent='';});
  file.onchange=async()=>{
   review.replaceChildren();note.textContent='';
   const chosen=file.files[0]||(paste.value.trim()?pasted(paste.value):null);
   if(!chosen)return;
   use.disabled=paste.disabled=file.disabled=true;
   try{
    const json=/\.json$/i.test(chosen.name);
    if(json&&chosen.size>80000)throw Error('Choose a JSON schedule under 80 KB.');
    const pack=readPack(json?await chosen.text():JSON.stringify({format:'CoachIQ schedule 1',program:p.name,season:p.season,
     games:await readDocument(chosen,'schedule',p,p.teams?.[0],dlg)}));
    add(review,'h3',pack.program+' · '+pack.season);
    add(review,'p','Match each level to your team. Add missing teams from Back to teams first. Times are local to the gym. Notes stay in the file.');
    const mapping=new Map();
    const targets=group(review,'launch-grid');
    const list=group(review,'launch-list');
    for(const source of pack.teams){
     const teams=p.teams||[];
     const select=field(targets,source,'destination',teams.find(t=>key(t)===key(source))||'',[['','Skip'],...teams]);
     mapping.set(source,select.value);
     select.onchange=()=>{mapping.set(source,select.value);render();};
    }
    function render(){
     list.replaceChildren();note.textContent='';
     let rows;
     try{rows=comparePack(pack,mapping,existing,today());}
     catch(e){note.textContent=e.message;return;}
     const choices=[];
     const info=add(list,'p');
     const matchups=group(list,'launch-matches');
     matchups.tabIndex=0;
     matchups.setAttribute('aria-label','Games in the schedule file');
     for(const {game,source,time,blocked,caution} of rows){
      const line=add(matchups,'label',null,'launch-line');
      const box=add(line,'input');box.type='checkbox';box.disabled=!!blocked;box.checked=!blocked&&!caution;
      const copy=group(line,'launch-copy');
      add(copy,'strong',(game.team||source)+' · '+game.opponent);
      add(copy,'div',[game.day,tip(time),game.site,blocked||caution].filter(Boolean).join(' · '));
      if(!blocked)choices.push({box,game});
     }
     if(!choices.length){info.textContent='No games to add with this selection.';return;}
     const confirm=field(list,'I verified the program, season and matchups for '+p.name+' · '+p.season,'verified','','checkbox');
     const selected=()=>choices.filter(c=>c.box.checked).map(c=>c.game);
     const save=button(list,'Add games',async()=>{
      const games=selected();
      if(!confirm.checked||!games.length||games.some(g=>g.day<today())){render();return;}
      const inputs=[file,use,paste,...review.querySelectorAll('input,button,select'),body.querySelector('button'),close].filter(el=>!el.disabled);
      inputs.forEach(el=>el.disabled=true);
      dlg.oncancel=e=>e.preventDefault();
      save.textContent='Saving…';
      try{
       await store.save({games},()=>dlg.open);
       note.textContent=games.length+' games added. Existing games and scores were left in place.';
       await load();
      }catch{
       note.textContent='Save unconfirmed. Reconnect and reload the schedule to check for changes before retrying.';
       body.replaceChildren();button(body,'Reload teams',load);
      }finally{
       inputs.forEach(el=>el.disabled=false);dlg.oncancel=null;dlg.scrollTop=0;
      }
     },true);
     function refresh(){
      const n=selected().length;
      info.textContent=n+' of '+rows.length+' selected · '+(rows.length-choices.length)+' unavailable · Review unchecked games';
      save.textContent='Add '+n+(n===1?' game':' games');
      save.disabled=!n||!confirm.checked;
     }
     list.onchange=e=>{if(e.target!==confirm)confirm.checked=false;refresh();};
     refresh();
    }
    render();
   }catch(e){note.textContent=e instanceof SyntaxError||e instanceof TypeError?'Check the schedule file format.':e.message;}
   finally{use.disabled=paste.disabled=file.disabled=false;}
  };
 }
 load();
 return dlg;
}
