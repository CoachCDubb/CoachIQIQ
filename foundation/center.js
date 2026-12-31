import {today} from './practice-data.js';
import {add,group,actions,button,field} from './practice-ui.js';
import {allowed,grants,audit} from './pilot-data.js';
import {searchGames} from './launch.js';
import {checkFile} from './recovery.js';

export function center({available,connectAccount,mode,user,p,id,games,go,preferred,setDefault,reset,tabOnly,pending,project,production}){
 const titles={privacy:'Account & privacy',homebase:'My program',backups:'Backup & recovery'};
 const panel=add(document.body,'dialog',null,'watch practice center');
 panel.setAttribute('aria-label',titles[mode]);
 panel.context=JSON.stringify(p);
 panel.games=games;
 panel.onclose=()=>panel.remove();
 const bar=group(panel,'bar');
 add(bar,'strong',titles[mode]);
 button(bar,'Close',()=>panel.close());
 const hero=group(panel,'center-hero');
 add(hero,'small',production?'LIVE  /  SCHOOL USE':'PILOT  /  FICTIONAL DATA ONLY');
 add(hero,'h2',p.name);
 const uid=user.uid,owner=p.owner===uid;
 add(hero,'p',[p.season,owner?'Head coach':p.staff?.[uid]?.role||'Staff',project].filter(Boolean).join(' · '));
 function card(title,description){
  const row=add(panel,'section',null,'center-row');
  add(row,'h3',title);
  if(description)add(row,'p',description);
  return row;
 }
 function link(row,label,act,key,primary=false){
  return button(row,label,()=>{panel.close();go({act,id:key});},primary);
 }
 function task(row,label,fn){
  const note=add(row,'p');
  note.setAttribute('role','status');
  const run=button(row,label,async()=>{
   run.disabled=true;run.setAttribute('aria-busy','true');
   try{note.textContent=await fn();}catch{note.textContent='Could not complete this change. Check site storage and connectivity, then try again.';}
   finally{run.disabled=false;run.removeAttribute('aria-busy');}
  });
  return run;
 }
 if(mode==='privacy'){
  const providers=user.providerData.map(v=>v.providerId);
  const password=providers.includes('password');
  const identity=card(user.email,['Verified email',password?'Password':'',providers.includes('google.com')?'Google':'',providers.includes('apple.com')?'Apple':''].filter(Boolean).join(' · '));
  if(password)task(identity,'Send password reset',async()=>{
   if(!confirm('Send a password reset link to '+user.email+'?'))return 'No email requested.';
   await reset();
   return 'Check your inbox and spam folder for the reset link.';
  });
  if(providers.includes('google.com'))add(identity,'p','Manage your Google password and two-step verification in your Google Account.');
  available?.then(list=>{
   if(!identity.isConnected)return;
   for(const method of list){
    if(providers.includes(method+'.com'))continue;
    const control=task(identity,'Connect '+(method==='apple'?'Apple':'Google'),async()=>{
     const result=await connectAccount(user,method);
     if(user.providerData.some(v=>v.providerId===method+'.com'))control.hidden=true;
     return result;
    });
   }
  });
  const football=p.sport==='football';
  const labels=football?{schedule:'Schedule games',results:'Final scores',viewRoster:'View rosters',editRoster:'Edit rosters',editDepth:'Edit depth charts',viewPlan:'View plans',editPlan:'Edit plans'}:grants;
  const access=Object.keys(labels).filter(k=>allowed(p,uid,k)).map(k=>labels[k]);
  const permissions=card('Your access',access.join(' · ')||'Program and schedule viewing');
  add(permissions,'p',football?'Each staff member needs a separate sign-in. Review roster access under Staff.':'Pair managers from Game Day. Share only their assigned game. Never lend them your staff sign-in.');
  if(owner)link(permissions,'Review staff',football?'fb-tab':'nav','Staff');
  const device=card('On this device',pending+' Signing out does not remove saved games, access keys or downloads from this device.');
  task(device,'Use tab-only sign-in',async()=>{
   if(!confirm('Finish syncing first. Remove the offline shortcut and limit sign-in to this tab? Local games stay here.'))return 'No changes made.';
   await tabOnly();return 'Shortcut removed. Sign-in is limited to this tab.';
  });
  link(device,'Sign out','out');
  const privacy=card('Records & removal','Firebase stores program records. Game backups can include names and notes. Keep exports in approved private storage. Never send player records or pairing codes in support requests.');
  add(privacy,'p','For corrections, access removal or deletion, contact your head coach and school data administrator. Include your sign-in email and program. Transfer responsibility for any owned programs before account removal.');
  add(privacy,'p','After verifying sync and backups, remove downloads and follow school procedures to clear site data on borrowed devices.');
 }else if(mode==='homebase'){
  const home=card('Start here','Use the program switcher to find an existing program before creating another. This preference applies only to your account on this browser.');
  let selected=preferred===id;
  const label=()=>selected?'Remove default':'Open this program by default';
  const toggle=task(home,label(),()=>{
   setDefault(selected?'':id);selected=!selected;toggle.textContent=label();
   return selected?'Default saved. Staff links still open their own game.':'Default removed.';
  });
  const teams=p.teams||[];
  const count=(n,word)=>n+' '+word+(n===1?'':'s');
  const info=card(count(teams.length,'team')+' · '+count(games.length,'game'),teams.join(' · ')||'Start with your first team.');
  if(owner){
   const team=actions(info);
   link(team,'Add team','team',null,!teams.length);
   link(team,'Edit program','settings');
   if(teams.length){
    const setup=card('Roster & schedule','Check returning players before importing. For a new season, use Season rollover in Players.');
    const row=actions(setup);
    link(row,'Season setup','onboard',null,true);
    link(row,'Players','nav','Players');
    link(row,'Import roster','upload');
    link(row,'Schedule game','game');
    const template=add(setup,'a','Download editable roster template ↓');
    template.href='/CoachIQ-Roster.xlsx';template.download='CoachSense-Roster.xlsx';
   }
   const review=audit(p).filter(a=>a.review).length;
   link(card('Staff access',count(p.members.length,'member')+' · '+review+' flagged for review'),'Manage staff','nav','Staff');
  }
  link(card('Before tipoff','Check storage, access and offline reopening on each device.'),'Run device checks','pilot');
 }else{
  const row=card('Choose a game',pending+' For shared stats, check the play log. For one scorer, look for the latest online save and up to three earlier copies.');
  const matches=searchGames(games,'',today());
  if(!matches.length)add(row,'p','No games available. Check the schedule and connection.');
  else{
   const pick=field(row,'Game','backup-game',matches[0].id,matches.map(g=>[g.id,g.day+' · '+g.team+' vs '+g.opponent]));
   const box=group(row,'center-check');
   const render=()=>{
    box.replaceChildren();
    const g=matches.find(game=>game.id===pick.value);
    if(g.crew){
     add(box,'p','Verify each iPad has synced and compare the play log with the book. A shared board has no single-tracker takeover.');
     link(box,'Open shared board','shared',g.id,true);return;
    }
    link(box,'Review cloud copies','recover',g.id,true);
    add(box,'h3','Check a downloaded game');
    add(box,'p','Select a GameDay JSON file. This check runs here without uploading, restoring or replacing records. Compare the teams, date and score before using it.');
    const file=field(box,'Backup file','copy','','file');
    file.accept='.json,application/json';
    const note=add(box,'p');
    note.setAttribute('role','status');
    file.onchange=async()=>{
     const chosen=file.files[0];
     note.textContent='';
     if(!chosen)return;
     try{
      if(chosen.size>4000000)throw Error();
      const info=checkFile(await chosen.text(),g);
      if(file.files[0]===chosen)note.textContent=info;
     }catch{if(file.files[0]===chosen)note.textContent='Cannot verify this file. Use a GameDay JSON under 4 MB with matching teams and date.';}
    };
   };
   pick.onchange=render;render();
  }
  add(panel,'p','Keep the original game on the first device until the score and last play match on both devices. Game files exclude program settings, practice and development records. Ask your administrator about full project backups.');
 }
 panel.showModal();
 return panel;
}
