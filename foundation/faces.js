import {doc,getDocFromServer,runTransaction} from 'firebase/firestore';
import {mediaUrl} from './team-media.js';
import {photoFrame} from './photo-frame.js';

// Keep approved images out of game documents, pairing payloads and offline backups.
export function faceReader(parent,collection){
 const cache=new Map();
 async function get(id){
  if(!/^[a-f0-9-]{36}$/i.test(id||''))return '';
  if(!cache.has(id)){
   cache.set(id,getDocFromServer(doc(parent,collection,id)).then(s=>mediaUrl({kind:'logo',src:s.data()?.src})).catch(()=>{cache.delete(id);return '';}));
  }
  return cache.get(id);
 }
 get.invalidate=id=>cache.delete(id);
 return get;
}
export function footballFaces(db,target){
 const read=faceReader(target,'faces');
 let closed=false,panel;
 function fill(img){
  const id=img.dataset.face;
  read(id).then(src=>{
   if(!closed&&img.isConnected&&img.dataset.face===id){
    if(src)img.src=src;else img.removeAttribute('src');
    img.hidden=!src;
   }
  });
 }
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){observer.unobserve(entry.target);entry.target.querySelectorAll('img[data-face]').forEach(fill);}
 });
 const changes=new MutationObserver(events=>{
  for(const e of events)for(const node of e.addedNodes){
   if(node.nodeType!==1||!node.isConnected)continue;
   if(node.matches('img[data-face]'))observer.observe(node.parentElement);
   node.querySelectorAll('img[data-face]').forEach(img=>observer.observe(img.parentElement));
  }
 });
 changes.observe(document.body,{subtree:true,childList:true});
 async function edit(player,version){
  const ref=doc(target,'faces',player.id);
  const d=panel=document.createElement('dialog');d.className='dp-dialog';
  d.innerHTML='<div class="dp-top"><h2></h2><button type="button">Close</button></div><p>Only use approved photos. Coaches with roster access can see these images.</p><label>Headshot<input type="file" accept="image/jpeg,image/png,image/webp"></label><div class="framer"></div><p role="status">Loading…</p><button class="primary" disabled>Save headshot</button><button hidden>Remove photo</button>';
  d.querySelector('h2').textContent=player.name;
  const [exit,save,remove]=d.querySelectorAll('button'),input=d.querySelector('input'),note=d.querySelector('[role=status]');
  const frame=photoFrame(d.querySelector('.framer'),{square:true});
  exit.onclick=()=>d.close();d.onclose=()=>d.remove();input.disabled=true;
  document.body.append(d);d.showModal();
  let original;
  try{
   original=(await getDocFromServer(ref)).data()?.src||'';
   if(original)await frame.load(mediaUrl({kind:'logo',src:original}));
   remove.hidden=!original;save.disabled=!original;note.textContent='';input.disabled=false;
  }catch{note.textContent='Could not load this photo. Check access and connection.';return;}
  input.onchange=async()=>{
   input.disabled=save.disabled=true;
   try{await frame.load(input.files[0]||original);save.disabled=!input.files[0]&&!original;note.textContent='';}
   catch{note.textContent='Select a JPEG, PNG or WebP up to 16 MB.';}
   finally{input.disabled=false;}
  };
  async function write(clear){
   if(clear&&!confirm('Remove this headshot?'))return;
   d.inert=true;
   try{
    const src=clear?'':frame.encode();
    await runTransaction(db,async tx=>{
     const roster=(await tx.get(target)).data(),old=(await tx.get(ref)).data();
     if(!d.open||closed||roster?.version!==version||!roster.players.some(p=>p.id===player.id)||(old?.src||'')!==original)throw Error();
     if(clear)tx.delete(ref);else tx.set(ref,{src});
    });
    if(closed)return;
    read.invalidate(player.id);
    document.querySelectorAll('img[data-face]').forEach(img=>{if(img.dataset.face===player.id)fill(img);});
    d.close();
   }catch{note.textContent='Could not save. Check your connection and reopen the latest player record.';}
   finally{d.inert=false;}
  }
  save.onclick=()=>write(false);remove.onclick=()=>write(true);
 }
 return {edit,close(){closed=true;panel?.close();observer.disconnect();changes.disconnect();}};
}
export function sharedFaces(panel,read,rows,jersey,card){
 const person=rows.find(p=>p.jersey===jersey);
 if(!person)return;
 read(person.playerId).then(src=>{
  if(!src||!panel.open||!card.isConnected)return;
  const img=new Image();img.alt='';img.src=src;img.className='rotation-face';card.prepend(img);
 });
}
