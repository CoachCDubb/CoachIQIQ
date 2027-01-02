import {accept,operator,seats,protocol} from './field-book.js';
import {fresh,age,retryApproved} from './link.js';

// Storage format stays compatible. A seat-aware wire version prevents old
// clients from treating every connection as iPad 2.
export const wire=protocol+' / seats 2';
export const linked=c=>c.linked??(c.shared?[2]:[]);
export function duties(book,n){
 return [...(book.creditSeat===operator(n)?['Player credit']:[]),...['Offense','Defense','Special teams'].filter((_,i)=>book.crew[i]===operator(n))].join(' · ')||'View only';
}
export function fieldRooms({current,persist,channel,draw}){
 const rooms=new Map();
 const synced=n=>{
  const r=rooms.get(n);
  return r?.online&&fresh(r.at,15000)&&!r.review&&!r.checking&&r.ack===current().book.version;
 };
 const required=()=>linked(current());
 const ready=()=>required().every(synced);
 const missing=()=>required().filter(n=>!synced(n));
 const list=()=>seats.filter(n=>rooms.has(n)||required().includes(n));
 function status(){
  const count=required().length;
  if(!count)return rooms.size?'Waiting to pair':'Saved on lead';
  const behind=missing();
  return behind.length?'Check iPad '+behind.join(', ')+' · Devices':(count+1)+' iPads synced';
 }
 async function close(n){
  rooms.delete(n);await channel(n,'stop');
 }
 async function host(n){
  if(!seats.includes(n)||rooms.get(n)?.online)return;
  await close(n);
  rooms.set(n,{code:await channel(n,'host'),ack:-1,at:0});
 }
 async function retry(n,r){
  r.online=false;r.proof='';r.ack=-1;
  if(!await retryApproved(op=>channel(n,op)))rooms.delete(n);
 }
 async function send(n,r,payload){
  try{await channel(n,'send',JSON.stringify({protocol:wire,seat:n,...payload}));}
  catch{await retry(n,r);}
 }
 async function push(n){
  const r=rooms.get(n);
  if(!r?.online||!r.at)return;
  const book=current().book;
  await send(n,r,r.ack===book.version?{type:'current',game:book.id,version:r.ack}:{type:'board',book});
 }
 const broadcast=()=>Promise.all(list().map(push));
 async function receive(n,type,value){
  const r=rooms.get(n);
  if(!r)return;
  if(type==='approve')r.proof=value;
  if(type==='connected')Object.assign(r,{online:true,code:'',proof:'',at:0,since:Date.now(),ack:-1});
  if(type==='lost')Object.assign(r,{online:false,proof:'',ack:-1});
  if(type==='failed'){await close(n);throw Error('iPad '+n+' · '+value);}
  if(type==='data'&&r.online){
   const data=JSON.parse(value),c=current(),b=c.book;
   let error;
   if(data.protocol!==wire||data.type!=='hello')error='update';
   else if(data.game&&data.game!==b.id)error='wrong';
   else if(data.seat&&data.seat!==n)error='seat';
   else if(data.game&&(data.version>b.version||data.base!==b.trail[data.version-1]))error='diverged';
   if(error){
    await send(n,r,{type:error});await close(n);
    throw Error('iPad '+n+' · Check game, assigned iPad number and app version before pairing again.');
   }
   const ack=data.game===b.id?data.version:-1;
   const changed=!r.at||r.checking||r.ack!==ack||r.review!==!!data.request;
   // Keep a request outstanding if writing the new snapshot fails.
   if(data.request)r.review=true;
   let next=c;
   if(!linked(c).includes(n))next={...c,shared:true,linked:[...linked(c),n]};
   if(data.request&&(data.request.version>=(b.snapEpoch??b.version)||data.request.kind==='credit')){
    try{next={...next,book:accept(b,data.request,n,c.players)};}
    catch(err){
     // Deliver the newer book so the helper can review a stale, unfilled request.
     if(data.request.version===b.version)throw err;
    }
   }
   if(next!==c)await persist(next);
   Object.assign(r,{at:Date.now(),ack,review:!!data.request,checking:false});
   if(next.book!==b)await broadcast();else await push(n);
   if(!changed&&next===c&&r.online)return;
  }
  draw();
 }
 async function check(force){
  for(const [n,r] of rooms){
   if(!r.online)continue;
   if(!fresh(r.at||r.since,15000)){await retry(n,r);draw();continue;}
   if(force)r.checking=true;
   if(force||!synced(n))await push(n);
  }
 }
 function cards(btn,esc){
  const shown=list();
  const available=seats.filter(n=>!shown.includes(n));
  const next=available.find(n=>current().book.crew.includes(operator(n)))||available[0];
  const cards=shown.map(n=>{
   const r=rooms.get(n);
   const text=r?.proof?'Compare both screens':r?.code?'Enter this code on the helper':r?.review?'Waiting play · compare both logs':synced(n)?'Synced · '+age(r.at):r?.online?'Syncing…':r?'Reconnecting…':'Disconnected';
   const key=n===2?'match':'match'+n;
   return '<div class="room42"><div><b>iPad '+n+' · '+duties(current().book,n)+'</b><p>'+text+'</p></div>'+
    (r?.proof||r?.code?'<output>'+esc(r.proof||r.code)+'</output>':'')+
    (r?.proof?btn(key,'Numbers match','go'):'')+
    (r?btn('stop'+n,r.online?'Disconnect':'Cancel pairing'):btn('host'+n,'Pair iPad '+n,'go'))+'</div>';
  }).join('');
  const other=available.filter(n=>n!==next);
  const choose=other.length?'<details><summary>Pair a different iPad</summary>'+other.map(n=>btn('host'+n,'Pair iPad '+n+' · '+duties(current().book,n))).join('')+'</details>':'';
  return cards+(next?btn(next===2?'host':'host'+next,'Pair iPad '+next,'go'):'')+choose+
   '<p>After a restart, pair each helper to its original number.</p>';
 }
 return {receive,check,broadcast,ready,missing,status,cards,host,close,
  approve:n=>rooms.get(n)?.proof&&channel(n,'approve',rooms.get(n).proof),
  active:()=>rooms.size>0,clear:()=>rooms.clear()};
}
