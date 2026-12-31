import {doc,runTransaction,serverTimestamp,collection,getDocsFromServer} from 'firebase/firestore';
import {lineup,readDirectory} from './roster-data.js';
import {previewRoster} from './roster-import.js';
import {readDocument,formats,help,pasteBox,pasted} from './document-import.js';

import {add,group,actions,button,field,table} from './practice-ui.js';

const key=value=>value.trim().replace(/\s+/g,' ').toLowerCase();
const identity=g=>JSON.stringify([key(g.team),g.day,key(g.opponent)]);
export function checkSchedule(rows,existing){
 const saved=new Set(existing.map(identity)),seen=new Set(),games=[],skipped=[];
 for(const game of rows){
  const id=identity(game);
  if(seen.has(id))throw Error('Duplicate matchup on '+game.day+' vs '+game.opponent+'. Review your selection.');
  seen.add(id);
  (saved.has(id)?skipped:games).push(game);
 }
 return {games,skipped};
}
export function scheduleRows(text,team,existing){
 if(text.length>20000)throw Error('Paste up to 60 games at a time.');
 const saved=new Map(existing.map(g=>[identity(g),g])),seen=new Set(),games=[],skipped=[];
 for(const [i,line] of text.split(/\r?\n/).entries()){
  if(!line.trim())continue;
  const fail=msg=>{throw Error('Schedule row '+(i+1)+' · '+msg);};
  const values=line.split(line.includes('\t')?'\t':',').map(x=>x.trim());
  if(!seen.size&&values.map(key).join(',')==='date,opponent,site')continue;
  const [date,opponent,place]=values;
  if(values.length!==3||!opponent||opponent.length>80)fail('Use date, opponent and site. Paste spreadsheet columns for names containing commas.');
  const us=/^(\d{1,2})\/(\d{1,2})\/(20\d\d)$/.exec(date);
  const day=us?[us[3],us[1].padStart(2,'0'),us[2].padStart(2,'0')].join('-'):date;
  if(!/^20\d\d-\d\d-\d\d$/.test(day)||!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day)
   fail('Enter the date like 11/15/2027 or 2027-11-15.');
  const site=['Home','Away','Neutral'].find(x=>key(x)===key(place));
  if(!site)fail('Use Home, Away or Neutral.');
  const game={team,day,opponent,site},id=identity(game),old=saved.get(id);
  if(seen.has(id))fail('Duplicate matchup. Add a second game against the same team manually.');
  seen.add(id);
  if(old&&old.site!==site)fail('A game with a different site already exists. Check the schedule.');
  (old?skipped:games).push(game);
  if(seen.size>60)fail('Paste up to 60 games at a time.');
 }
 return {games,skipped};
}
// A repeated import addresses the same document even on a second device.
export async function gameId(game){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(identity(game)));
 return Array.from(new Uint8Array(bytes,0,10),x=>x.toString(16).padStart(2,'0')).join('');
}
export function setupStore(db,id,uid,p){
 const root=doc(db,'programs',id);
 const schedule=async()=>(await getDocsFromServer(collection(root,'games'))).docs.map(d=>({...d.data(),id:d.id}));
 return {
  load:async()=>({directory:await readDirectory(db,id,p.teams),games:await schedule()}),
  async save(plan,stillOpen){
   const refs=await Promise.all(plan.games.map(async g=>doc(root,'games',await gameId(g))));
   const roster=doc(root,'directory','players');
   const changed=()=>{throw Error('Someone updated the team, roster or schedule. Review the latest changes before saving.');};
   if(refs.length){
    const saved=new Set((await schedule()).map(identity));
    if(plan.games.some(g=>saved.has(identity(g))))changed();
   }
   await runTransaction(db,async tx=>{
    const now=(await tx.get(root)).data();
    if(now?.owner!==uid||now.name!==p.name||now.season!==p.season||JSON.stringify(now.teams)!==JSON.stringify(p.teams))changed();
    if(plan.players&&((await tx.get(roster)).data()?.version??0)!==plan.version)changed();
    const snaps=await Promise.all(refs.map(ref=>tx.get(ref)));
    if(snaps.some(s=>s.exists())||!stillOpen())changed();
    if(plan.players)tx.set(roster,{players:plan.players,version:plan.version+1});
    refs.forEach((ref,i)=>tx.set(ref,{...plan.games[i],us:null,them:null,by:uid,at:serverTimestamp()}));
   });
  }
 };
}

export function seasonSetup(p,initial,store,go,live){
 const dlg=add(document.body,'dialog',null,'watch practice center onboarding');
 dlg.setAttribute('aria-label','Season setup');
 dlg.onclose=()=>dlg.remove();
 const bar=group(dlg,'bar');
 add(bar,'strong','Season setup');
 const close=button(bar,'Close',()=>dlg.close());
 const hero=group(dlg,'center-hero');
 add(hero,'small',live?'SCHOOL PROGRAM':'PILOT  /  FICTIONAL DATA ONLY');
 add(hero,'h2',p.name);
 const summary=add(hero,'p',p.season+' · Loading current roster and games…');
 const content=group(dlg,'setup-content');
 const note=add(dlg,'p');
 note.setAttribute('role','status');
 dlg.showModal();
 let busy=false;
 dlg.oncancel=e=>{if(busy)e.preventDefault();};
 function message(error){
  note.textContent=error.code?'Could not confirm the save. Reconnect and review the latest program before retrying.':error.message;
  note.scrollIntoView({block:'nearest'});
 }
 async function load(){
  content.replaceChildren();note.textContent='';
  try{
   const current=await store.load();
   if(dlg.open)input(current);
  }catch{
   summary.textContent='Program unavailable';
   note.textContent='Check your connection and owner access. Nothing was imported.';
   button(content,'Retry',load);
  }
 }
 function input({directory,games}){
  const form=group(content,'setup-form');
  const team=field(form,'Team for this schedule and for players with no team listed','setup-team',p.teams.includes(initial)?initial:p.teams[0],p.teams);
  const refresh=()=>summary.textContent=[p.season,team.value,lineup(directory.players,team.value).length+' active players',games.filter(g=>g.team===team.value).length+' games'].join(' · ');
  team.onchange=refresh;refresh();
  const roster=add(form,'section',null,'center-row');
  add(roster,'h3','01   Roster');
  add(roster,'p','Upload a file or paste a table. Players missing from the file stay on your roster.');
  const link=add(roster,'a','Download roster template ↓');
  link.href='/CoachIQ-Roster.xlsx';link.download='CoachSense-Roster.xlsx';
  const file=field(roster,'Roster file','setup-roster','','file');
  file.accept=formats;
  const rosterPaste=pasteBox(roster,file);
  add(roster,'p',help);
  const schedule=add(form,'section',null,'center-row');
  add(schedule,'h3','02   Schedule');
  const scheduleFile=field(schedule,'Schedule file','setup-schedule','','file');
  scheduleFile.accept=formats;
  add(schedule,'p','Upload the schedule or paste the date, opponent and location for each game. Use Home, Away or Neutral. For a CoachSense JSON file, open Competition setup.');
  const text=field(schedule,'Date, opponent, site','setup-rows','','textarea',20000);
  text.placeholder='11/12/2027, East, Home\n11/15/2027, Central, Away';
  text.rows=4;
  scheduleFile.onchange=()=>{text.value='';};
  text.oninput=()=>{scheduleFile.value='';};
  const review=group(content,'setup-review');
  const preview=button(form,'Review changes',async()=>{
   preview.disabled=true;note.textContent='';
   const selected=team.value,chosen=file.files[0],raw=text.value,rosterText=rosterPaste.value,doc=scheduleFile.files[0];
   const rosterFile=chosen||(rosterText.trim()?pasted(rosterText):null);
   note.textContent='Reading entries…';
   try{
    const simple=raw.trim().split(/\r?\n/).every(line=>!line.trim()||/^\s*(?:20\d\d-\d\d-\d\d|\d{1,2}\/\d{1,2}\/20\d\d)[,\t]/.test(line)&&line.split(/[,\t]/).length===3&&/[,\t]\s*(home|away|neutral)\s*$/i.test(line));
    const source=doc||(!simple?pasted(raw):null);
    const {games:added,skipped}=source?checkSchedule(await readDocument(source,'schedule',p,selected,dlg),games):scheduleRows(raw,selected,games);
    const {players,changes}=rosterFile?previewRoster(await readDocument(rosterFile,'roster',p,selected,dlg),directory.players,p.teams,selected):{players:directory.players,changes:[]};
    if(!dlg.open||team.value!==selected||chosen!==file.files[0]||raw!==text.value||doc!==scheduleFile.files[0]||rosterText!==rosterPaste.value)return;
    note.textContent='';
    const edits=changes.filter(c=>c.action!=='Keep');
    if(!edits.length&&!added.length)throw Error(skipped.length||changes.length?'Everything already matches. No changes needed.':'Upload or paste a roster, a schedule or both before you review.');
    form.hidden=true;review.replaceChildren();
    add(review,'h2','Review changes');
    add(review,'p',edits.length+' player changes · '+added.length+' new '+(added.length===1?'game':'games')+' · '+skipped.length+' already scheduled');
    if(changes.length)table(review,['Action','Player','Team','Position','Year','Status'],changes.map(c=>[c.action,'#'+c.next.jersey+' '+c.next.name,c.next.team,c.next.position,c.next.year,c.next.status]));
    if(added.length||skipped.length)table(review,['Action','Date','Team','Opponent','Site','Time'],[...added,...skipped].map(g=>[skipped.includes(g)?'Keep':'Add',g.day,g.team,g.opponent,g.site,g.time||'—']));
    add(review,'p','Existing games and scores stay unchanged. Confirm all teams and player details before saving.');
    const row=actions(review);
    const back=button(row,'Edit',()=>{form.hidden=false;review.replaceChildren();note.textContent='';});
    const save=button(row,'Save changes',async()=>{
     busy=save.disabled=back.disabled=close.disabled=true;
     note.textContent='Saving…';
     try{
      await store.save({players:edits.length?players:null,version:directory.version,games:added},()=>dlg.open);
      if(!dlg.open)return;
      content.replaceChildren();note.textContent='';
      summary.textContent=p.season+' · '+selected;
      add(content,'h2','Changes saved');
      add(content,'p',lineup(players,selected).length+' active players on '+selected+' · '+added.length+' games added');
      button(content,'Open Game Day',()=>{dlg.close();go({act:'open',id:selected});},true);
      button(content,'Set up another team',load);
     }catch(err){
      message(err);back.disabled=false;
      button(review,'Reload program',load);
     }finally{busy=close.disabled=false;}
    },true);
    dlg.scrollTop=0;
   }catch(err){message(err);}
   finally{preview.disabled=false;}
  },true);
 }
 load();
 return dlg;
}
