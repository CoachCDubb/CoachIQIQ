import {doc,getDocFromServer,runTransaction} from 'firebase/firestore';
import {photoFrame} from './photo-frame.js';
import {mediaUrl} from './team-media.js';

export async function playerIdentity({db,program,person,owner,hero}){
 const ref=doc(db,'programs',program,'portraits',person.id);
 const avatar=document.createElement('div');avatar.className='player-portrait';
 const bio=document.createElement('p');hero.append(avatar);
 hero.children[1].append(bio);
 const controls=document.createElement('div');controls.className='portrait-edit no-print';
 hero.after(controls);
 function show(data){
  avatar.textContent='#'+person.jersey;
  const src=mediaUrl({kind:'logo',src:data?.src});
  if(src){const image=new Image();image.alt='';image.src=src;avatar.replaceChildren(image);}
  bio.textContent=[data?.height,data?.role].filter(Boolean).join(' · ');
  bio.hidden=!bio.textContent;
 }
 show();
 let record;
 try{record=(await getDocFromServer(ref)).data();}
 catch{controls.textContent='Player details unavailable. Check your connection.';return;}
 if(!hero.isConnected)return;
 show(record);
 if(!owner)return;
 controls.innerHTML=`<details><summary>Edit player card</summary>
 <p>Only use approved headshots. Results staff can view and print these cards. Photos stay separate from public score graphics.</p>
 <form><label>Height<input maxlength="16" name="height"></label><label>Team role<input maxlength="64" name="role" placeholder="Point guard · Captain"></label>
 <label>Headshot<input type="file" accept="image/png,image/jpeg,image/webp"></label>
 <label><input type="checkbox"> Remove headshot</label>
 <button class="primary">Save player card</button><span role="status"></span></form></details>`;
 const form=controls.querySelector('form'),[height,role,file,remove]=form.querySelectorAll('input');
 height.value=record?.height||'';role.value=record?.role||'';
 const button=form.querySelector('button'),note=form.querySelector('span');
 const box=document.createElement('div');file.parentElement.after(box);
 const framing=photoFrame(box,{square:true});
 let seq=0;
 async function load(source){
  const request=++seq;button.disabled=true;
  try{await framing.load(source);}
  catch{if(request===seq){note.textContent='Choose a JPEG, PNG or WebP up to 16 MB.';file.value='';}}
  finally{if(request===seq)button.disabled=false;}
 }
 if(record?.src)load(mediaUrl({kind:'logo',src:record.src}));
 file.onchange=()=>{remove.checked=false;note.textContent='';load(file.files[0]||record?.src);};
 form.onsubmit=async e=>{
  e.preventDefault();if(button.disabled)return;
  button.disabled=true;note.textContent='Saving…';
  const incoming=file.files[0];
  const data={height:height.value.trim(),role:role.value.trim(),src:remove.checked?'':record?.src||'',version:(record?.version||0)+1};
  try{
   if(!remove.checked&&(incoming||framing.dirty))data.src=framing.encode();
   await runTransaction(db,async tx=>{
    const prior=(await tx.get(ref)).data();
    if(!hero.isConnected||prior?.version!==record?.version)throw Error('Changed');
    tx.set(ref,data);
   });
   record=data;show(data);await load(data.src);note.textContent='Player card saved.';file.value='';remove.checked=false;
  }catch{note.textContent='Unable to save. Check access and image format, then reopen the card.';}
  finally{button.disabled=false;}
 };
}
