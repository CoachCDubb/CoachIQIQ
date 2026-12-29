import {doc,getDocFromServer,runTransaction} from 'firebase/firestore';
import {prepareImage,mediaUrl} from './team-media.js';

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
 form.onsubmit=async e=>{
  e.preventDefault();if(button.disabled)return;
  button.disabled=true;note.textContent='Saving…';
  const incoming=file.files[0];
  const data={height:height.value.trim(),role:role.value.trim(),src:remove.checked?'':record?.src||'',version:(record?.version||0)+1};
  try{
   if(!remove.checked&&incoming)data.src=await prepareImage(incoming,false);
   await runTransaction(db,async tx=>{
    const prior=(await tx.get(ref)).data();
    if(!hero.isConnected||prior?.version!==record?.version)throw Error('Changed');
    tx.set(ref,data);
   });
   record=data;show(data);note.textContent='Player card saved.';file.value='';remove.checked=false;
  }catch{note.textContent='Unable to save. Check access and image format, then reopen the card.';}
  finally{button.disabled=false;}
 };
}
