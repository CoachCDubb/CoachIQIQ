import {localPlayers} from './field-roster.js';
import {replay,snaps,flips,tries} from '../../foundation/gridiron.js';

export const protocol='CoachSense Football 1';
export const seats=[2,3,4,5,6,7,8];
export const operator=n=>n===2?'assistant':'ipad'+n;
const key=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const check=(ok,message='Football copy needs review.')=>{if(!ok)throw Error(message);};
export function createBook(id,team,opponent,day){
 return validate({id,team,opponent,day,version:0,crew:['lead','lead','lead'],log:[],trail:[],final:false,receipts:[]});
}
export function validate(b){
 check(key(b.id)&&[b.team,b.opponent].every(t=>typeof t==='string'&&t.trim()&&t.length<=80)&&typeof b.day==='string'&&/^\d{4}-\d\d-\d\d$/.test(b.day));
 check(Number.isSafeInteger(b.version)&&b.version>=0&&Array.isArray(b.log)&&b.log.length<=1200&&b.log.length<=b.version);
 check(Array.isArray(b.trail)&&b.trail.length===b.version&&b.trail.every(key));
 check(Array.isArray(b.crew)&&b.crew.length===3&&b.crew.every(x=>['lead',...seats.map(operator)].includes(x)));
 check(Array.isArray(b.receipts)&&b.receipts.length<=b.version&&b.receipts.every(key)&&new Set(b.receipts).size===b.receipts.length);
 check(typeof b.final==='boolean'&&(b.log.length||!b.final));
 if(b.log.length){
  const s=replay(b.log);
  check(!b.final||s.phase!=='Try','Complete the try first.');
 }
 return b;
}
export function update(b,{log,crew,version,final=false}){
 check(!b.final&&version===b.version,'Game changed. Check the last play.');
 check(log.length<=1200,'Play log full. Review the game and finish.');
 const token=Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
 return validate({...b,log,crew,final,trail:[...b.trail,token],version:version+1});
}
function validRequest(r,b){
 check(r.base===(b.trail[r.version-1]??b.id)&&key(r.id)&&r.game===b.id&&Number.isSafeInteger(r.version)&&r.version>=0&&r.version<=b.version);
 check(r.play&&!r.play.call&&[...snaps,...flips,...tries,'Penalty','Timeout','Field goal','Safety','Kickoff','OT possession'].includes(r.play.type));
}
export function propose(b,change,id,seat=2){
 check(!change.final&&same(change.crew,b.crew)&&change.log.length===b.log.length+1&&same(change.log.slice(0,-1),b.log));
 const request={id,base:b.trail.at(-1)??b.id,version:change.version,game:b.id,play:change.log.at(-1)};
 accept(b,request,seat);
 return request;
}
// A retry after a lost acknowledgement can never replay a snap, even after undo.
export function accept(b,r,seat=2){
 check(seats.includes(seat));
 validRequest(r,b);
 if(b.receipts.includes(r.id))return b;
 check(!b.final&&b.version===r.version&&b.log.length&&b.crew[replay(b.log).turn]===operator(seat),'Review this play with the lead.');
 const next=update(b,{...b,log:[...b.log,r.play]});
 return {...next,receipts:[...b.receipts,r.id]};
}
export function follow(local,incoming){
 const b=validate(incoming);
 check(!local||local.role==='assistant'&&local.book.id===b.id,'Different game. Reconnect to the original lead.');
 if(local){
  const old=local.book;
  check(b.version>=old.version,'The lead has an older copy. Compare both game logs.');
  check(old.trail.every((token,i)=>token===b.trail[i]),'Copies disagree. Compare both game logs.');
  check(b.version!==old.version||same(old,b),'Copies disagree. Compare both game logs.');
  check(!old.final||same(old,b));
 }
 const pending=local?.pending;
 return {role:'assistant',book:b,pending:pending&&!b.receipts.includes(pending.id)?pending:null};
}
export function readCopy(text){
 const data=JSON.parse(text);
 check(data.format===protocol&&['lead','assistant'].includes(data.role));
 validate(data.book);
 if(data.seat!==undefined)check(data.role==='assistant'&&seats.includes(data.seat));
 if(data.linked!==undefined)check(data.role==='lead'&&Array.isArray(data.linked)&&data.linked.every(n=>seats.includes(n))&&new Set(data.linked).size===data.linked.length);
 if(data.binding){
  check(data.role==='lead'&&data.binding.uid&&data.binding.program&&data.binding.fixture&&Array.isArray(data.players)&&Array.isArray(data.library)&&typeof data.published==='boolean'&&(!data.published||data.book.final));
  check(['team','opponent','day'].every(k=>data.binding[k]===data.book[k]));
 }
 if(data.directory!==undefined){
  check(data.role==='lead'&&typeof data.directory==='string');
  localPlayers(data.directory);
 }
 if(data.pending){
  check(data.role==='assistant');
  validRequest(data.pending,data.book);
 }
 return data;
}
