import {doc,onSnapshot} from 'firebase/firestore';
import {openShared} from './shared.js';

// A game link never joins the program or starts a schedule listener.
export function managerScreen(db,[program,id,operator],container){
 const title=document.createElement('h2'),status=document.createElement('p');
 const button=document.createElement('button');
 button.className='primary';button.textContent='Open my assignments';button.hidden=true;
 container.replaceChildren(title,status,button);
 title.textContent='Game manager';
 status.textContent='Checking this game and your verified email…';
 let panel,closed=false;
 function unavailable(){
  panel?.close();button.hidden=true;
  status.textContent='This game has ended or access is unavailable. Check that you signed in with the email assigned by the coach.';
 }
 const stop=onSnapshot(doc(db,'programs',program,'games',id),{includeMetadataChanges:true},snap=>{
  if(closed||snap.metadata.fromCache)return;
  const game={...snap.data(),id};
  const name=game.crew?.managers?.[operator];
  if(!name||game.us!=null){unavailable();return;}
  const staff={owner:'',members:[operator],staff:{[operator]:{role:'Manager',name}}};
  title.textContent=game.team+' vs '+game.opponent;
  status.textContent=name+' · Game manager · '+game.day;
  button.hidden=false;
  button.onclick=()=>{panel=openShared(db,program,game,staff,operator);};
  if(panel?.open)panel=panel.refreshMatch(staff,[game])||panel;
 },unavailable);
 return ()=>{closed=true;stop();panel?.close();};
}
