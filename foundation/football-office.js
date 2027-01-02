import {finalsView} from './grid-finals.js';
import {watchBook} from './play-store.js';
import {footballFaces} from './faces.js';
import {watchDepth} from './depth-store.js';
import {doc,onSnapshot,runTransaction,serverTimestamp} from 'firebase/firestore';
import {extract,readDocument,formats,help,pasted} from './document-import.js';
import {checkSchedule,gameId} from './season-setup.js';
import {player,headings,columns,availability,duplicates,rosterPreview} from './football.js';
import {renderRoster} from './football-view.js';

const source='<label>Choose one file<input type="file" name="upload" accept="'+formats+'"></label><label>Or paste cells with headings<textarea name="cells" rows="4"></textarea></label><p>'+help+'</p>';
function file({cells,upload}){
 if(!!cells===!!upload.size)throw Error('Choose one file or paste cells.');
 return cells?pasted(cells):upload;
}
const fields=(data,select,safe)=>columns.map((key,i)=>key==='status'?select('Availability',key,availability,data.status||'Unconfirmed'):
 '<label>'+headings[i]+(['offense','defense','special'].includes(key)?' position':'')+'<input name="'+key+'" maxlength="'+[80,3,30,30,30,30][i]+'" '+(key==='name'?'required':'')+' value="'+safe(data[key]||'')+'"></label>').join('');
export function footballOffice({db,uid,dialog,edit,select,field,btn,safe}){
 let book,faces,depth,stop,key,roster,state={},generation=0;
 function reset(){
  book?.close();book=null;faces?.close();faces=null;depth?.close();depth=null;stop?.();stop=null;key=null;roster=null;state={};generation++;
 }
 const path=(ref,team)=>doc(ref,'footballRosters','team-'+encodeURIComponent(team));
 function show(ref,team,editable,editDepth,school,owner,gameList,editPlan,access,viewRoster){
  const root=document.getElementById('football-list');
  if(!root){if(key)reset();return;}
  const target=path(ref,team),isWeek=root.hasAttribute('data-week'),isDepth=root.hasAttribute('data-depth')||isWeek;
  if(root.hasAttribute('data-analysis')){
   const finals=gameList.filter(g=>g.team===team&&g.us!=null).sort((a,b)=>a.day.localeCompare(b.day));
   const id=JSON.stringify(['analysis',target.path,finals,access,viewRoster]);
   if(key!==id){
    reset();key=id;book=finalsView(ref,team,finals,access,viewRoster);
   }
   book.render(root);return;
  }
  if(root.hasAttribute('data-book')){
   const id=JSON.stringify(['plays',target.path,editPlan,owner]);
   if(key!==id){
    reset();key=id;book=watchBook(db,uid,ref,team,editPlan,owner);
   }
   book.render(root);return;
  }
  const context=isWeek?{games:gameList.map(({id,team,day,opponent,site,time,us})=>({id,team,day,opponent,site,time,us})),edit:editPlan}:null;
  const next=JSON.stringify([target.path,editable,editDepth,isDepth,school,context]);
  function render(){
   const list=document.getElementById('football-list');
   if(!list||key!==next)return;
   if(depth)return depth.render(list,roster);
   if(roster?.error)list.textContent=roster.error;
   else if(roster)renderRoster(list,team,roster.players,editable,btn,safe,state,owner);
  }
  if(next===key)return render();
  reset();key=next;
  faces=footballFaces(db,target);
  if(isDepth)depth=watchDepth(db,uid,ref,team,school,editDepth,target,context);
  const failed=()=>{if(key===next){roster={error:'Roster unavailable. Check your connection and staff access, then reopen Roster.'};render();}};
  stop=onSnapshot(target,{includeMetadataChanges:true},snap=>{
   if(key!==next||snap.metadata.hasPendingWrites)return;
   if(snap.metadata.fromCache){roster={error:'Connect to load the latest roster.'};render();return;}
   try{
    const row=snap.data()||{team,version:0,players:[]};
    const ids=new Set();
    if(row.team!==team)throw Error();
    roster={version:row.version,players:row.players.map(p=>{
     if(typeof p.id!=='string'||!p.id||ids.has(p.id))throw Error();
     ids.add(p.id);return {...player(p),id:p.id};
    })};render();
   }catch{failed();}
  },failed);
 }
 async function action({act,id,p,ref,team,games,can}){
  const epoch=generation;
  const current=()=>{if(epoch!==generation||!dialog.open)throw Error('Reopen this team to continue.');};
  const stamp=()=>({by:uid,at:serverTimestamp()});
  if(act==='fb-schedule'&&can('schedule')){
   return edit('Import schedule',select('Default team','team',p.teams,team)+source,async values=>{
    const rows=await readDocument(file(values),'schedule',p,values.team,dialog);current();
    const plan=checkSchedule(rows,games);
    if(!plan.games.length)throw Error('No new games. Check the schedule.');
    const refs=await Promise.all(plan.games.map(async g=>doc(ref,'games',await gameId(g))));
    current();
    edit('Add '+refs.length+' games?',plan.games.map(g=>'<p>'+safe([g.team,g.day,g.time,g.site,g.opponent].filter(Boolean).join(' · '))+'</p>').join('')+'Already scheduled · '+plan.skipped.length,()=>runTransaction(db,async tx=>{
     const existing=await Promise.all(refs.map(r=>tx.get(r)));current();
     if(existing.some(s=>s.exists()))throw Error('Schedule changed. Review existing games.');
     refs.forEach((r,i)=>tx.set(r,{...plan.games[i],us:null,them:null,...stamp()}));
    }),'Add games');
   },'Review games');
  }
  const g=games.find(x=>x.id===id);
  async function change(callback){
   await runTransaction(db,async tx=>{
    const target=doc(ref,'games',id),snap=await tx.get(target);
    if(act!=='fb-remove'&&(await tx.get(doc(ref,'footballLive',id))).exists())throw Error('This game has play tracking. Open football scoring to review or finish it.');
    current();
    if(!snap.exists()||!snap.data().at?.isEqual(g.at))throw Error('This game changed. Reopen the schedule.');
    callback(tx,target);
   });
  }
  if(g&&act==='fb-remove'&&p.owner===uid)return edit('Remove game?',safe([g.team,g.day,g.opponent].join(' · '))+'<p>This also removes the entire play log, final score and coordinator plan.</p>',()=>change((tx,r)=>{tx.delete(doc(ref,'footballWeeks',id));tx.delete(doc(ref,'footballCalls',id));tx.delete(doc(ref,'footballLive',id));tx.delete(r);}),'Remove game');
  if(g&&act==='fb-score'&&can('results'))return edit('Final score',field(g.team,'us',g.us??'',3,'number')+field(g.opponent,'them',g.them??'',3,'number'),async data=>{
   if(![data.us,data.them].every(n=>/^\d{1,3}$/.test(n)))throw Error('Use whole scores from 0 to 999.');
   await change((tx,r)=>tx.update(r,{us:+data.us,them:+data.them,...stamp()}));
  });
  if(can('schedule')&&(act==='fb-game'||act==='fb-edit'&&g?.us===null)){
   return edit(g?'Edit game':'Add game',(g?safe(g.team):select('Team','team',p.teams,team))+field('Opponent','opponent',g?.opponent)+field('Game date','day',g?.day,10,'date')+select('Location','site',['Home','Away','Neutral'],g?.site)+'<label>Kickoff at the stadium (optional)<input type="time" name="time" value="'+safe(g?.time||'')+'"></label>',async data=>{
    if(!data.opponent)throw Error('Enter your opponent.');
    if(!data.time)delete data.time;
    const game={team:g?.team||team,...data,us:null,them:null};
    if(checkSchedule([game],games.filter(x=>x.id!==g?.id)).skipped.length)throw Error('This game is already scheduled.');
    if(g)return change((tx,r)=>tx.set(r,{...game,...stamp()}));
    const target=doc(ref,'games',await gameId(game));
    await runTransaction(db,async tx=>{
     if((await tx.get(target)).exists())throw Error('This matchup already exists or was rescheduled. Check the schedule.');
     current();tx.set(target,{...game,...stamp()});
    });
   });
  }
  if(!can('editRoster')||!roster?.players)return;
  const {players,version}=roster,target=path(ref,team);
  const save=async rows=>{
   if(rows.length>300)throw Error('This team already has 300 players.');
   await runTransaction(db,async tx=>{
    const saved=await tx.get(target);current();
    if((saved.data()?.version??0)!==version)throw Error('Another coach updated this roster. Close and review it before saving.');
    if(act==='fb-drop')tx.delete(doc(target,'faces',id));
    tx.set(target,{players:rows,team,version:version+1,...stamp()});
   });
  };
  const record=players.find(x=>x.id===id);
  if(act==='fb-face'&&record&&p.owner===uid)return faces.edit(record,version);
  if(act==='fb-drop'&&record)return edit('Remove '+record.name+'?',safe(team)+' · Their depth chart spots will show as removed. Adding the player again will not restore those assignments.',()=>save(players.filter(x=>x!==record)),'Remove player');
  if(act==='fb-add'||act==='fb-player'&&record){
   edit((record?'Edit player':'Add player')+' · '+team,fields(record||{},select,safe)+'<p class="fb-jersey" role="status"></p>',async data=>{
    const item={...player(data),id:record?.id||crypto.randomUUID()};
    if(players.some(x=>x!==record&&x.name.toLowerCase()===item.name.toLowerCase()))throw Error('Name already used. Add a middle initial to distinguish players.');
    await save(record?players.map(x=>x===record?item:x):[...players,item]);
   });
   const number=dialog.querySelector('[name=number]');
   number.oninput=()=>{dialog.querySelector('.fb-jersey').textContent=number.value&&players.some(x=>x!==record&&x.number&&+x.number===+number.value)?'Another player wears this number. Save only if shared.':'';};number.oninput();
  }
  if(act==='fb-import')return edit('Import · '+team,source+'<p>Use one team per sheet with Name and Number headings. Use separate Offense, Defense and Special teams columns. Existing players stay unchanged.</p>',async values=>{
   const sheets=(await extract(file(values))).filter(s=>s.rows.length);current();
   if(!sheets.length)throw Error('No readable rows. Paste a table with headings or use the template.');
   function preview(sheet){
    const {added,skipped}=rosterPreview(sheet.rows,players,team);
    if(!added.length)throw Error('No new players. Use Edit to update existing players.');
    const rows=[...players,...added.map(x=>({...x,id:crypto.randomUUID()}))];
    const shared=duplicates(rows);
    edit('Add '+added.length+' to '+team+'?',(shared.length?'<p>Shared numbers · '+shared.join(', ')+'</p>':'')+'<p>Skipped existing or repeated players · '+safe(skipped.join(', ')||'None')+'</p>'+added.map(x=>'<p>'+safe(columns.map(k=>x[k]).filter(Boolean).join(' · '))+'</p>').join(''),()=>save(rows),'Add players');
   }
   if(sheets.length===1)return preview(sheets[0]);
   const labels=sheets.map((s,i)=>(i+1)+' · '+s.name);
   edit('Choose a sheet',select('Sheet','sheet',labels),data=>preview(sheets[labels.indexOf(data.sheet)]),'Review players');
  },'Review players');
 }
 return {reset,show,action};
}
