import {photoFrame} from './photo-frame.js';
import {logoPicker} from './logo-search.js';
// One asset per document. Empty level is the program-wide default.
const clean=s=>s.trim().replace(/\s+/g,' ');
export function mediaId(kind,team='',opponent=''){
 return [kind,team,opponent].map(s=>encodeURIComponent(clean(s).toLowerCase())).join(':');
}
export function mediaUrl(item){
 if(!item||typeof item.src!=='string')return '';
 const photo=item.kind==='photo';
 if(item.src.length>(photo?360000:90000))return '';
 const prefix=photo?'data:image/jpeg;base64,':'data:image/png;base64,';
 return item.src.startsWith(prefix)&&/^[A-Za-z0-9+/]+=*$/.test(item.src.slice(prefix.length))?item.src:'';
}
export function asset(media,kind,team,opponent=''){
 return mediaUrl(media.get(mediaId(kind,team,opponent)))||mediaUrl(media.get(mediaId(kind,'',opponent)));
}

export async function prepareImage(file,photo){
 if(!file?.size||file.size>16000000||!['image/jpeg','image/png','image/webp'].includes(file.type))
  throw Error('Choose a JPEG, PNG or WebP up to 16 MB.');
 const img=await createImageBitmap(file);
 try{
  const canvas=document.createElement('canvas');
  for(const size of photo?[1680,1400,1120,920,720]:[384,288,224,160,128]){
   const ratio=Math.min(1,size/Math.max(img.width,img.height));
   canvas.width=Math.max(1,Math.round(img.width*ratio));
   canvas.height=Math.max(1,Math.round(img.height*ratio));
   const ctx=canvas.getContext('2d');
   ctx.imageSmoothingQuality='high';
   ctx.drawImage(img,0,0,canvas.width,canvas.height);
   const src=photo?canvas.toDataURL('image/jpeg',.84):canvas.toDataURL();
   if(mediaUrl({kind:photo?'photo':'logo',src}))return src;
  }
  throw Error('Try a smaller or simpler image.');
 }finally{img.close();}
}

export function mediaEditor({teams,games,initial,media,load,save,school,lookup,read}){
 const panel=document.createElement('dialog');
 panel.className='team-media';
 panel.setAttribute('aria-label','Team photos and logos');
 panel.innerHTML=`<div class="media-top"><h2>Team photos & logos</h2><button>Done</button></div>
 <p>Use school-approved images only. Program members can see them. Paired guest iPads have no access to this library.</p>
 <div class="media-grid"><label>Image<select name="kind"><option value="photo">Team photo</option><option value="logo">Our logo</option><option value="opponent">Opponent logo</option></select></label>
 <label>Level<select name="level"><option value="">All levels</option></select></label></div>
 <label hidden>Opponent<input maxlength="80" list="opponent-options" placeholder="Use the name on your schedule"><datalist id="opponent-options"></datalist></label>
 <div class="logo-search" hidden></div>
 <div class="media-preview"><img hidden alt="Image preview"><span></span></div>
 <div class="review-logo" hidden></div>
 <label>Choose image<input type="file" accept="image/jpeg,image/png,image/webp"></label>
 <small>Use a wide photo or a transparent logo. JPEG, PNG or WebP up to 16 MB. All levels applies unless a level has its own image.</small>
 <p role="status"></p><div class="media-buttons"><button disabled class="primary">Save image</button><button hidden>Remove</button></div>
 <h3>Logo library</h3><div class="mark-list"></div>`;
 document.body.append(panel);
 const [kind,level]=panel.querySelectorAll('select'),[opponent,file]=panel.querySelectorAll('input');
 const [done,submit,remove]=panel.querySelectorAll('button'),preview=panel.querySelector('img');
 const holder=document.createElement('div');preview.parentElement.after(holder);
 const frame=photoFrame(holder,{change:()=>{if(!busy){src='framed';submit.disabled=false;}}});
 const status=panel.querySelector('[role=status]'),list=panel.querySelector('.mark-list');
 for(const t of teams)level.add(new Option(t,t));
 level.value=initial||'';
 for(const name of [...new Set(games.map(g=>g.opponent))].sort())panel.querySelector('datalist').append(new Option(name,name));
 let token=0,src='',busy=false,current='';
 const name=()=>kind.value==='opponent'?clean(opponent.value):'';
 const id=()=>mediaId(kind.value,level.value,name());
 const search=panel.querySelector('.logo-search'),review=panel.querySelector('.review-logo');
 const picker=logoPicker(search,prepareImage,item=>{
  if(busy)return;
  token++;file.value='';show(src=item.image);
  search.hidden=true;review.hidden=false;
  const link=document.createElement('a'),back=document.createElement('button');
  link.textContent=item.title+' ↗';link.href=item.source;link.target='_blank';link.rel='noopener noreferrer';
  back.textContent='Choose another';back.onclick=()=>{if(!busy)reset();};
  review.replaceChildren(link,back);
  status.textContent='Confirm you can use this logo for '+(name()||school)+' · '+(level.value||'All levels')+'.'+(current?' Replaces the saved logo.':'');
  submit.textContent='Approve & save logo';submit.disabled=false;
  submit.scrollIntoView({block:'nearest'});
 },lookup,read);
 function resetSearch(){
  picker.reset(kind.value==='logo'?school||'':name());
  search.hidden=kind.value==='photo'||(kind.value==='opponent'&&!name());
  review.hidden=true;review.replaceChildren();submit.textContent='Save image';
 }
 function show(url){
  preview.hidden=!url;
  if(url)preview.src=url;else preview.removeAttribute('src');
  preview.nextElementSibling.textContent=url?'':kind.value==='photo'?'Team cover photo':'Team logo';
  preview.parentElement.classList.toggle('cover',kind.value==='photo');
 }
 function library(){
  list.replaceChildren();
  for(const item of [...media.values()].filter(m=>m.kind!=='photo'&&mediaUrl(m)).sort((a,b)=>a.opponent.localeCompare(b.opponent))){
   const b=document.createElement('button'),img=document.createElement('img');
   img.src=item.src;img.alt='';
   b.append(img,(item.opponent||'Our logo')+' · '+(item.team||'All levels'));
   b.onclick=()=>{if(!busy){kind.value=item.kind;level.value=item.team;opponent.value=item.opponent;reset();}};
   list.append(b);
  }
  if(!list.childElementCount)list.textContent='Saved logos will appear here.';
 }
 async function reset(){
  const seq=++token;
  resetSearch();
  opponent.parentElement.hidden=kind.value!=='opponent';
  frame.reset();preview.parentElement.hidden=false;file.value='';src=current='';submit.disabled=true;remove.hidden=true;status.textContent='';
  show('');
  if(kind.value==='opponent'&&!name())return;
  try{
   const item=kind.value==='photo'?await load(id()):media.get(id());
   if(seq!==token)return;
   current=mediaUrl(item);
   show(current);remove.hidden=!current;
   if(current&&kind.value==='photo'){await frame.load(current);if(token===seq)preview.parentElement.hidden=true;}
   if(!current&&level.value)status.textContent='No level override. The program default applies.';
  }catch{if(seq===token)status.textContent='Could not check this image. Reconnect and reopen.';}
 }
 kind.onchange=()=>{
  if(kind.value==='opponent'&&!opponent.value){
   const matches=games.filter(g=>!level.value||g.team===level.value);
   const next=matches.filter(g=>g.us==null).sort((a,b)=>a.day.localeCompare(b.day));
   opponent.value=(next.find(g=>!asset(media,'opponent',level.value,g.opponent))||next[0]||matches[0])?.opponent||'';
  }
  reset();
 };
 level.onchange=opponent.oninput=reset;
 file.onchange=async()=>{
  resetSearch();
  const seq=++token;
  src='';submit.disabled=true;status.textContent='Preparing preview…';
  try{
   if(kind.value==='opponent'&&!name())throw Error('Enter an opponent first, then choose an image.');
   const photo=kind.value==='photo';
   if(photo)await frame.load(file.files[0]);
   if(token!==seq)return;
   const result=photo?frame.encode():await prepareImage(file.files[0],false);
   preview.parentElement.hidden=photo;
   if(seq!==token)return;
   show(src=result);submit.disabled=false;
   status.textContent=current?'Saving replaces the current image.':'Ready to save.';
  }catch(e){if(seq===token){preview.parentElement.hidden=false;show(current);status.textContent=e.message;file.value='';}}
 };
 async function commit(deleting){
  if(busy||(!deleting&&!src))return;
  if(deleting&&!confirm('Remove this image for the selected level?'))return;
  if(!deleting&&kind.value==='photo'){
   try{src=frame.encode();}catch(e){status.textContent=e.message;return;}
  }
  const item={kind:kind.value,team:level.value,opponent:name(),src};
  picker.clear();search.inert=true;busy=true;status.textContent='Saving…';
  for(const el of [done,kind,level,opponent,file,submit,remove])el.disabled=true;
  try{
   await save(id(),deleting?null:item,current);
   if(!panel.open)return;
   library();await reset();status.textContent=deleting?'Image removed.':'Image saved.';
  }catch(e){submit.disabled=!src;status.textContent=e.message==='Image changed'?'Image changed. Reopen the editor and review before replacing it.':'Could not save. Check your connection and program permissions.';}
  finally{search.inert=false;busy=false;for(const el of [done,kind,level,opponent,file,remove])el.disabled=false;}
 }
 done.onclick=()=>panel.close();
 panel.oncancel=e=>{if(busy)e.preventDefault();};
 panel.onclose=()=>{picker.clear();token++;panel.remove();};
 submit.onclick=()=>commit(false);remove.onclick=()=>commit(true);
 panel.refresh=library;
 library();reset();panel.showModal();
 return panel;
}

export function showPhoto(src,name){
 const panel=document.createElement('dialog');
 panel.className='full-photo';
 panel.setAttribute('aria-label','Team photo');
 const img=new Image();
 img.alt=name+' team photo';
 img.src=src;
 const close=document.createElement('button');
 close.textContent='Close';
 close.onclick=()=>panel.close();
 panel.append(img,close);
 document.body.append(panel);
 panel.onclose=()=>panel.remove();
 panel.showModal();
}
