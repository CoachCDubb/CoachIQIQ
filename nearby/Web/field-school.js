import {createBook} from './field-book.js';
import {replay} from '../../foundation/gridiron.js';
import {slots} from '../../foundation/grid-players.js';

export function schoolCopy({binding,players,library},id){
 const {team,opponent,day,program,fixture,uid}=binding;
 if(!program||!fixture||!uid||!Array.isArray(players)||!Array.isArray(library))throw Error('Download this matchup again from Program.');
 return {role:'lead',book:createBook(id,team,opponent,day),binding,players,library,calls:{},published:false};
}
export function belongs(copy,b){
 return copy?.role==='lead'&&copy.binding&&['uid','program','fixture'].every(k=>copy.binding[k]===b[k]);
}
// Number-only helper entries can be linked to a player only if the downloaded
// game-day roster has one match. Never link opponents or guess between teammates.
export function creditRoster(log,players){
 const state=replay(log);
 return log.map((e,i)=>{
  if(!e.credit)return e;
  const credit={...e.credit};
  for(const k of slots(e.type,state.history[i].before.side)[0]){
   if(!credit[k]||credit[k].includes('@'))continue;
   const found=players.filter(p=>p.number===credit[k]);
   if(found.length===1)credit[k]+='@'+found[0].id;
  }
  return {...e,credit};
 });
}
export const awaiting=c=>!!(c?.binding&&c.book.final&&!c.published);
export function schoolStatus(c){
 if(c.published)return 'Final saved to school · Open Program for reports';
 if(awaiting(c))return 'Final saved here · Open this football program online to finish sending.';
 return 'School game · '+c.players.length+' players · '+c.library.length+' calls · Sends when locked';
}
