// Keys are scoped to this operator, program and game. On a correction, the
// original play still belongs to its author, even when the lead undoes it.
export function restoreWrites(storage,prefix,uid){
 const queue=new Map();
 let unreadable=0;
 for(const key of Object.keys(storage)){
  if(!key.startsWith(prefix))continue;
  try{
   const item=JSON.parse(storage.getItem(key));
   const {entry,id,undo,version}=item;
   if(typeof undo!=='boolean'||!Number.isInteger(version)||!entry||
      !/^[a-zA-Z0-9-]{36}$/.test(entry.id)||id!==entry.id+(undo?'-undo':'')||
      prefix+id!==key||(!undo&&entry.by!==uid)||typeof entry.kind!=='string'||
      ![0,1].includes(entry.side)||!Number.isInteger(entry.period)||!Number.isFinite(entry.time)||
      (entry.five!=null&&!Array.isArray(entry.five)))throw Error('Invalid pending play');
   queue.set(id,item);
  }catch{unreadable++;}
 }
 return {queue,unreadable};
}

export function disposition(item,events,game){
 const saved=events[item.entry.id];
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
