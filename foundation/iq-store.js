import {collection,doc,getDocFromServer,getDocsFromServer,onSnapshot,query,where,runTransaction,serverTimestamp,setDoc,deleteDoc} from 'firebase/firestore';
import {readDirectory,assignments} from './roster-data.js';
import {loadFinals} from './season-data.js';
import {readFinal} from './continuity.js';
import {combine} from './growth.js';
import {today} from './practice-data.js';
import {mediaUrl} from './team-media.js';
import {playerView,add,button} from './iq-view.js';
import {replyAfter} from './iq-data.js';

export const inviteId=()=>/^#player=([a-f0-9-]{36})$/.exec(location.hash)?.[1];
export function routeAccount(db,user,root,staff){
 const path=doc(db,'playerAccounts',user.uid);
 let token=inviteId(),closed=false,seen=false,tab='Home',off;
 function title(text){
  root.replaceChildren();root.className='';document.querySelector('#view h1').textContent='PlayerIQ';
  add(root,'p',text);
 }
 function listen(){
  off=onSnapshot(path,{includeMetadataChanges:true},snap=>{
   if(closed||snap.metadata.hasPendingWrites)return;
   const a=snap.data();
   if(snap.metadata.fromCache){
    if(seen||!navigator.onLine)title('Reconnect to check access.');
    return;
   }
   if(a){
    seen=true;
    if(token){history.replaceState(null,'',location.pathname);token=null;}
    const prior=root.querySelector('.chosen')?.textContent;
    title('');
    if(a.state==='pending'){
     title('Your request is with the coach. This screen will update on approval.');
     button(root,'Withdraw request',()=>runTransaction(db,async tx=>{
      if((await tx.get(path)).data()?.state==='pending')tx.delete(path);
     }).catch(()=>title('Refresh to check the request.')));
    }else{
     playerView(root,a,(patch,current)=>{
      tab=current;
      return runTransaction(db,async tx=>{
       const latest=(await tx.get(path)).data();
       if(latest?.revision!==a.revision||latest?.token!==a.token)throw Error();
       tx.update(path,{reply:{...latest.reply,...patch}});
      });
     },prior||tab);
    }
   }else if(seen)title('PlayerIQ access ended. Contact your coach for another invitation.');
   else if(token){
    title('Use a dedicated player account. After requesting access, your coach will confirm your email and roster spot.');
    button(root,'Request PlayerIQ access',async e=>{
     e.target.disabled=true;
     try{
      await runTransaction(db,async tx=>{
       const ref=doc(db,'playerInvites',token),i=(await tx.get(ref)).data();
       if(!i||i.claimed)throw Error();
       tx.update(ref,{claimed:user.uid});
       tx.set(path,{token,program:i.program,player:i.player,email:user.email,state:'pending'});
      });
     }catch{if(!closed)title('Invitation unavailable. Ask your coach for a fresh link and use a separate player email.');}
    },'primary');
   }else{
    off();off=staff();
   }
  },()=>{if(!closed)title('Unable to verify access. Reconnect and refresh.');});
 }
 listen();
 return ()=>{closed=true;off?.();};
}
export function iqStore({db,ref,p,games,club}){
 const program=ref.id;
 const accounts=collection(db,'playerAccounts'),invites=collection(db,'playerInvites');
 const list=async c=>(await getDocsFromServer(query(c,where('program','==',program)))).docs.map(d=>({...d.data(),id:d.id}));
 const url=id=>location.origin+location.pathname+'#player='+id;
 const get=async(kind,id)=>(await getDocFromServer(doc(ref,kind,id))).data();
 return {
  url,
  async load(){
   const [directory,users,links]=await Promise.all([readDirectory(db,program,p.teams),list(accounts),list(invites)]);
   return {players:directory.players,users,links:links.filter(l=>!l.claimed&&Date.now()-l.at.toMillis()<172800000)};
  },
  async invite(player){
   const id=crypto.randomUUID();
   await setDoc(doc(invites,id),{program,player,at:serverTimestamp()});
  },
  cancel:id=>deleteDoc(doc(invites,id)),
  revoke:account=>runTransaction(db,async tx=>{
   const path=doc(accounts,account.id),latest=(await tx.get(path)).data();
   if(latest?.token!==account.token)throw Error();
   tx.delete(path);
  }),
  async sources(person){
   const teams=assignments(person).map(a=>a.team);
   const rows=games.filter(g=>teams.includes(g.team)&&(!club.start||g.day>=club.start)&&(!club.end||g.day<=club.end));
   const finals=rows.filter(g=>g.us!=null).sort((a,b)=>b.day.localeCompare(a.day));
   const [portrait,practices,data]=await Promise.all([get('portraits',person.id),
    getDocsFromServer(query(collection(ref,'practices'),where('kind','==','plan'))),
    loadFinals(finals,g=>readFinal(db,program,g),()=>true,()=>{},g=>get('statBoards',g.id))]);
   const events=rows.filter(g=>g.us==null&&g.day>=today()).map(g=>({id:g.id,day:g.day,title:g.team+' vs '+g.opponent+' · '+g.site,time:'',location:''}));
   for(const item of practices.docs){
    const d=item.data().data;
    if(teams.includes(d.team)&&d.day>=today()&&d.season===(p.season||'')&&d.state==='Scheduled')
     events.push({id:item.id,day:d.day,title:d.team+' practice',time:d.start||'',location:d.location||''});
   }
   const history=combine(finals,data.games,data.boards,program).map((r,i)=>{
    const g=finals[i];
    const roster=g.crew?.roster||[];
    const candidates=r.people.map(x=>({...x,label:'#'+x.jersey+' '+(roster.find(a=>a.jersey===x.jersey)?.name||'')}));
    return {id:g.id,team:g.team,line:data.games.find(m=>m.matchId===g.id)?.program?.line||'High school',
     row:r,auto:r.people.find(x=>x.key==='id:'+person.id),manual:g.crew?candidates:[]};
   }).filter(x=>x.row.teams&&(x.auto||x.manual.length));
   return {photo:mediaUrl({kind:'logo',src:portrait?.src}),events:events.sort((a,b)=>a.day.localeCompare(b.day)),history,
    finals,record:finals.filter(g=>g.team===person.team)};
  },
  publish:changes=>runTransaction(db,async tx=>{
   const latest=await Promise.all(changes.map(c=>tx.get(doc(accounts,c.account.id))));
   changes.forEach(({account,sheet},i)=>{
    const a=latest[i].data();
    if(!a||a.token!==account.token||a.revision!==account.revision||a.program!==program)throw Error();
    tx.update(latest[i].ref,{state:'active',revision:(a.revision||0)+1,sheet,reply:replyAfter(a,sheet)});
   });
  })
 };
}
