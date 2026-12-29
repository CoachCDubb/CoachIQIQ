import {categories} from './shared-data.js';

// Corrupt browser storage must never become an optimistic basket or lineup.
function validPlay(e){
 const jersey=n=>typeof n==='string'&&/^\d{1,3}$/.test(n);
 if(!Number.isSafeInteger(e.time)||e.time<=0||e.period<1||e.period>30||e.void!==false||
    typeof e.by!=='string'||!e.by||e.player!==''&&!jersey(e.player))return false;
 if(e.kind==='fg'||e.kind==='ft')return typeof e.made==='boolean'&&(e.kind==='fg'?[2,3]:[1]).includes(e.value);
 if('made' in e||'value' in e)return false;
 if(e.kind==='sub')return e.five!=null?Array.isArray(e.five)&&e.five.length===5&&new Set(e.five).size===5&&e.five.every(jersey):
  jersey(e.player)&&(e.out===''||jersey(e.out)&&e.out!==e.player);
 if('five' in e)return false;
 if(e.kind==='spot')return /^[a-zA-Z0-9-]{36}$/.test(e.shot)&&[e.x,e.y].every(x=>Number.isInteger(x)&&x>=0&&x<=100);
 if(e.kind==='clock'||e.kind==='playClock'){
  const shot=e.kind==='playClock';
  if((shot?['hold','resume']:['start','pause']).includes(e.action))return true;
  return ['length',shot?'reset':'set'].includes(e.action)&&Number.isInteger(e.seconds)&&e.seconds>=(e.action==='set'?0:1)&&e.seconds<=(shot?99:3600);
 }
 if(e.kind.startsWith('goal'))return /^goal([0-9]|1[01])$/.test(e.kind)&&['Yes','No','N/A'].includes(e.answer);
 return Object.hasOwn(categories,e.kind)||e.kind==='timeout';
}

// Keys are scoped to this operator, program and game. On a correction, the
// original play still belongs to its author, even when the lead undoes it.
export function restoreWrites(storage,prefix,uid){
 const queue=new Map();
 const damaged=new Map();
 for(const key of Object.keys(storage)){
  if(!key.startsWith(prefix))continue;
  const raw=storage.getItem(key);
  try{
   const item=JSON.parse(raw);
   const {entry,id,undo,version}=item;
   if(typeof undo!=='boolean'||!Number.isInteger(version)||!entry||
      !/^[a-zA-Z0-9-]{36}$/.test(entry.id)||id!==entry.id+(undo?'-undo':'')||
      prefix+id!==key||(!undo&&entry.by!==uid)||typeof entry.kind!=='string'||
      ![0,1].includes(entry.side)||!Number.isInteger(entry.period)||!Number.isFinite(entry.time)||
      version<1||!validPlay(entry))throw Error('Invalid pending play');
   queue.set(id,item);
  }catch{damaged.set(key,raw);}
 }
 return {queue,damaged,unreadable:damaged.size};
}

// Keep an exact local copy outside the replay namespace. A changed or
// inaccessible record must stay in place until the operator reopens the board.
export function archiveDamaged(storage,damaged){
 for(const [key,raw] of damaged){
  if(storage.getItem(key)!==raw)continue;
  const backup='review:'+key+':'+crypto.randomUUID();
  storage.setItem(backup,raw);
  if(storage.getItem(backup)===raw&&storage.getItem(key)===raw){
   storage.removeItem(key);
   damaged.delete(key);
  }
 }
}

// Firestore may reorder fields inside edit history maps
// and the original play may have been voided while this device was away.
function canonical(key,value){
 if(!value||typeof value!=='object'||Array.isArray(value))return value;
 return Object.fromEntries(Object.keys(value).sort().map(k=>[k,value[k]]));
}
function samePlay(a,b){
 for(const k of new Set([...Object.keys(a),...Object.keys(b)])){
  if(k!=='void'&&JSON.stringify(a[k],canonical)!==JSON.stringify(b[k],canonical))return false;
 }
 return true;
}

export function disposition(item,events,game){
 const saved=events[item.entry.id];
 if(saved&&!samePlay(saved,item.entry))return 'review';
 if(saved&&(!item.undo||saved.void))return 'confirmed';
 if(game.us!=null||item.version!==game.crew.version||item.undo&&!saved)return 'review';
 return 'send';
}

export function projectedEvents(source,game){
 const events={...source.data.events};
 for(const item of source.pending){
  if(source.rejected.has(item.id)||disposition(item,source.data.events,game)!=='send')continue;
  const {entry,undo}=item;
  events[entry.id]=undo?{...events[entry.id],void:true}:entry;
 }
 return events;
}

// Scoped to a single open board. Firestore snapshots and queued items are
// replaced, never mutated. Changes to selection, tab or connection alone do
// not require copying, sorting and replaying a full game.
export function boardReader(summarize){
 let previous,plan,final,state;
 return (source,game)=>{
  if(previous&&plan===game.crew.version&&final===game.us&&
     previous.data===source.data&&previous.pending.length===source.pending.length&&
     source.pending.every((item,i)=>item===previous.pending[i]&&
       previous.rejected.has(item.id)===source.rejected.has(item.id)))return state;
  const events=source.pending.length?projectedEvents(source,game):source.data.events;
  state=summarize(events);
  previous=source;plan=game.crew.version;final=game.us;
  return state;
 };
}

// A second tab may have queued a play since this tab opened. Check the same
// account's durable queue again against the authoritative board at handoff.
export function localClear(storage,prefix,uid,events,game){
 const {queue,unreadable}=restoreWrites(storage,prefix,uid);
 return !unreadable&&[...queue.values()].every(item=>disposition(item,events,game)==='confirmed');
}
