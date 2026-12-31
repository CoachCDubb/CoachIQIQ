import {collection,doc,onSnapshot,query,where,serverTimestamp,runTransaction,writeBatch,addDoc,updateDoc,deleteDoc,arrayUnion,arrayRemove,getDocFromServer} from 'firebase/firestore';
import {hubLink,stages,priorities,newest,filtered,brief,screenshot} from './hub-data.js';

const safe=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const button=(label,act,id='',primary=false)=>`<button type="button" data-h="${act}" data-key="${safe(id)}" class="${primary?'primary':''}">${safe(label)}</button>`;
const options=(values,current)=>values.map(s=>`<option ${s===current?'selected':''}>${safe(s)}</option>`).join('');
const when=row=>row.at?.toDate().toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})||'Saving…';
const required=x=>{if(!x?.trim())throw Error('Fill in the required fields.');return x.trim();};
const form=(act,body,label)=>`<form data-form="${act}">${body}<button class="primary">${label}</button></form>`;
const nickname='<label>Your display name<input required maxlength="48" name="nickname" autocomplete="nickname"></label>';
const warning='Use fictional examples. Leave out student records, private team plans and login details.';
const code=()=>crypto.randomUUID();

export function openHub(db,user){
 const uid=user.uid,root=collection(db,'sportHubs');
 const dlg=document.createElement('dialog');
 dlg.className='dev-hub';dlg.setAttribute('aria-label','Development Hub');
 dlg.innerHTML=`<div class="hub-top"><div><small>COACHSENSE &nbsp; / &nbsp; PRIVATE</small><h2>Development Hub</h2></div>${button('Close','close')}</div><div class="hub-note" role="status"></div><div class="hub-content">Connecting…</div>`;
 document.body.append(dlg);dlg.showModal();
 const get=s=>dlg.querySelector(s),body=get('.hub-content');
 let target=hubLink(location.hash),rooms=[],room,ideas=[],requests=[],opened,tab='Ideas',panel='',loading=true;
 let search='',filter='All',sort='Priority',revision,busy=false,dirty=false,alive=true;
 let unrooms,off=[],thread,waiting,previewToken;
 const notify=s=>{get('.hub-note').textContent=s;};
 const name=id=>room?.names[id]||'Former partner';
 const owner=()=>room?.owner===uid;
 const item=()=>ideas.find(x=>x.id===opened);
 const rows=s=>s.docs.map(d=>({...d.data(),id:d.id})).sort(newest);
 function release(){
  off.forEach(f=>f());off=[];thread?.();thread=null;waiting?.();waiting=null;
  previewToken=null;room=null;opened=null;requests=[];ideas=[];panel='';dirty=false;
 }
 function forgetLink(){
  if(hubLink(location.hash))history.replaceState(null,'',location.pathname+location.search);
 }
 function close(){
  if(!alive)return;
  alive=false;release();unrooms?.();window.removeEventListener('offline',disconnect);forgetLink();
  dlg.close();dlg.remove();
 }
 function disconnect(){
  release();rooms=[];unrooms?.();body.innerHTML='<h3>Connect to use the Hub</h3><p>Close and reopen when you are online.</p>';
  notify('Private rooms need a connection.');
 }
 function failed(){
  if(!alive)return;
  release();rooms=[];body.textContent='This space is unavailable. Close the Hub and check your connection and access.';
 }
 window.addEventListener('offline',disconnect);
 dlg.oncancel=e=>{e.preventDefault();if(canLeave())close();};
 dlg.onclose=close;
 dlg.addEventListener('click',e=>{
  const b=dlg.getBoundingClientRect();
  if(e.target===dlg&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)&&canLeave())close();
 });
 function canLeave(){return !busy&&(!dirty||confirm('Discard the text or screenshot you have not posted?'));}
 function show(html){
  dirty=false;previewToken=null;thread?.();thread=null;panel='';body.innerHTML=html;dlg.scrollTop=0;
 }
 const back=()=>button('← Back','back');
 function join(){
  const ref=doc(root,target,'requests',uid);
  show('<h3>Join a private sport room</h3><p>Only the room owner sees your request and verified email. Confirm who sent the link before continuing.</p><p>'+safe(user.email)+'</p><div class="hub-join">Checking invitation…</div>'+button('My rooms','rooms'));
  waiting=onSnapshot(ref,s=>{
   const box=get('.hub-join');if(!box||s.metadata.fromCache)return;
   box.innerHTML=s.exists()?'<h3>Waiting for approval</h3><p>After approval, open Development Hub or use this link again.</p>'+button('Withdraw request','withdraw'):form('join',nickname,'Request access');
  },failed);
 }
 function create(){
  show((room?back():'')+'<h3>Create a sport room</h3><p>Only people you approve can see this room. School rosters, games and staff stay separate.</p>'+
   form('create','<label>Sport<input name="sport" list="sports" maxlength="40" required placeholder="Football"></label><datalist id="sports">'+options(['Football','Basketball','Baseball','Softball','Volleyball','Soccer'])+'</datalist>'+nickname,'Create private room'));
  panel='create';
 }
 function choose(next){
  release();room=next;target=null;forgetLink();notify('');
  search='';filter='All';sort='Priority';tab='Ideas';loading=true;
  const id=room.id;
  board();
  function watch(key,update){
   off.push(onSnapshot(collection(root,id,key),{includeMetadataChanges:true},s=>{
    if(!alive||room?.id!==id||s.metadata.fromCache||s.metadata.hasPendingWrites)return;
    update(rows(s));
   },()=>{if(room?.id===id)failed();}));
  }
  watch('ideas',list=>{
   ideas=list;loading=false;
   if(panel==='detail'&&item())summary();
   else if(!panel)results();
  });
  if(owner())watch('requests',list=>{
   requests=list;
   if(!panel){if(tab==='Partners')people();badges();}
  });
 }
 function switcher(){
  const select=get('.hub-room');
  if(select)select.innerHTML=rooms.map(r=>`<option value="${safe(r.id)}" ${room.id===r.id?'selected':''}>${safe(r.sport)} · ${r.owner===uid?'My room':safe(r.names[r.owner])}</option>`).join('');
 }
 function board(){
  opened=null;
  show(`<div class="hub-row"><select class="hub-room" aria-label="Sport room"></select>${button('+ Room','new-room')}</div>
   <div class="hub-hero"><small>${owner()?'ROOM OWNER':'PARTNER'} · ${room.members.length} OF 40 MEMBERS</small><h2>${safe(room.sport)}</h2>
   ${button('+ Share an idea','new','',true)}${owner()?button('Invite partner','invite'):''}</div>
   <div class="hub-tabs">${['Ideas','Roadmap','Partners'].map(t=>button(t,'tab',t,t===tab)).join('')}</div>
   <div class="hub-filters" ${tab!=='Ideas'?'hidden':''}><input type="search" aria-label="Search ideas" placeholder="Search ideas" value="${safe(search)}"><select aria-label="Show ideas">${options(['All','Assigned to me','My ideas',...stages],filter)}</select><select aria-label="Sort ideas">${options(['Priority','Most votes','Newest'],sort)}</select></div>
   <div class="hub-results"></div>`);
  switcher();badges();
  if(tab==='Partners')people();else results();
 }
 function badges(){
  const b=get('[data-key="Partners"]');if(b)b.textContent='Partners'+(requests.length?' ('+requests.length+' pending)':'');
 }
 function card(i){
  return `<button class="hub-card" data-h="open" data-key="${safe(i.id)}"><small>${safe(i.stage)} · ${safe(i.kind)}${i.priority==='High'?' · HIGH PRIORITY':''}</small><strong>${safe(i.title)}</strong>
   <div>${safe(name(i.author))} · ${when(i)} · ${i.votes.length} ${i.votes.length===1?'vote':'votes'}${i.image?' · Screenshot':''}</div>${i.assigned?'<div>Assigned to '+safe(name(i.assigned))+'</div>':''}</button>`;
 }
 function results(){
  const out=get('.hub-results');if(!out||tab==='Partners')return;
  if(loading){out.textContent='Loading ideas…';return;}
  if(!ideas.length){out.innerHTML='<div class="hub-empty"><h3>What would make coaching easier?</h3><p>Start with one task that takes too long. Partners can vote and discuss. The room owner sets the plan.</p>'+button('Share the first idea','new')+'</div>';return;}
  if(tab==='Roadmap'){
   out.innerHTML=stages.map(stage=>{
    const list=filtered(ideas,uid,'',stage,'Priority');
    return '<section><h3>'+stage+' · '+list.length+'</h3>'+list.map(card).join('')+'</section>';
   }).join('');return;
  }
  const list=filtered(ideas,uid,search,filter,sort);
  out.innerHTML=list.map(card).join('')||'<p>No matching ideas.</p>'+button('Clear filters','clear');
 }
 function people(){
  const out=get('.hub-results');
  out.innerHTML=(owner()?'<h3>Requests</h3><p>Approve only verified addresses you recognize. Partners can see all ideas and screenshots in this room.</p>'+
   (requests.map(r=>'<div class="hub-person"><div><b>'+safe(r.name)+'</b><br>'+safe(r.email)+'</div>'+button('Approve','approve',r.id,true)+button('Decline','decline',r.id)+'</div>').join('')||'<p>No pending requests.</p>'):'')+
   '<h3>Room members</h3>'+room.members.map(id=>'<div class="hub-person"><div>'+safe(name(id))+' · '+(id===room.owner?'Owner':'Partner')+'</div>'+(owner()&&id!==uid?button('Remove','remove',id):'')+'</div>').join('')+
   '<p>Hub access applies only to this sport room. It grants no school program access.</p>';
 }
 function compose(){
  show(back()+'<h3>Share an idea · '+safe(room.sport)+'</h3><p>'+warning+'</p>'+
   form('post','<label>What are you sharing?<select name="kind">'+options(['Feature','Problem','Question'])+'</select></label>'+
   '<label>Title<input name="title" required maxlength="100" placeholder="Find two-way starters faster"></label>'+
   '<label>What happens today? What would help?<textarea rows="5" name="description" required maxlength="2500"></textarea></label>'+
   '<label>Optional screenshot<input name="image" type="file" accept="image/jpeg,image/png,image/webp"></label><div class="hub-preview"></div>','Post to room'));
  panel='compose';
 }
 function summary(){
  const i=item();
  get('.hub-summary').innerHTML=`<small>${safe(i.stage)} · ${safe(i.priority)} priority · ${safe(i.kind)}</small><h2>${safe(i.title)}</h2>
   <div>${safe(name(i.author))} · ${when(i)}</div><p>${safe(i.description)}</p>
   ${i.assigned?'<b>Assigned to '+safe(name(i.assigned))+'</b>':''}${i.note?'<p>Owner update · '+safe(i.note)+'</p>':''}
   <div class="hub-row">${button((i.votes.includes(uid)?'Undo vote':'Vote')+' · '+i.votes.length,'vote')}${owner()?button('Set plan','plan','',true)+button('Copy brief','brief'):''}</div>`;
 }
 function detail(){
  const i=item();if(!i)return board();
  show(back()+'<div class="hub-summary"></div><div class="hub-image">'+(i.image?button('View screenshot','image'):'')+'</div><h3>Discussion</h3><div class="hub-thread"></div>'+
   form('comment','<label>Add a comment<textarea required maxlength="1500" name="body" rows="2" placeholder="What would you change or test?"></textarea></label>','Post comment'));
  panel='detail';summary();
  thread=onSnapshot(collection(root,room.id,'ideas',i.id,'comments'),{includeMetadataChanges:true},s=>{
   if(panel!=='detail'||opened!==i.id||s.metadata.fromCache||s.metadata.hasPendingWrites)return;
   get('.hub-thread').innerHTML=rows(s).reverse().map(c=>'<div><b>'+safe(name(c.author))+'</b> · '+when(c)+'<p>'+safe(c.body)+'</p>'+((owner()||uid===c.author)?button('Delete comment','delete-comment',c.id):'')+'</div>').join('')||'<p>No comments yet.</p>';
  },failed);
 }
 function plan(){
  const i=item();revision=i.revision;
  show(back()+'<h3>'+safe(i.title)+'</h3><p>Only the owner can change the plan. Everyone in this room can see the update.</p>'+
   form('plan','<label>Status<select name="stage">'+options(stages,i.stage)+'</select></label><label>Priority<select name="priority">'+options(priorities,i.priority)+'</select></label>'+
    '<label>Assigned to<select name="assigned"><option value="">Unassigned</option>'+room.members.map(id=>'<option value="'+safe(id)+'" '+(id===i.assigned?'selected':'')+'>'+safe(name(id))+'</option>').join('')+'</select></label>'+
    '<label>Decision or next step<textarea name="note" rows="3" maxlength="1000">'+safe(i.note)+'</textarea></label>','Save plan'));
  panel='plan';
 }
 async function copy(text){
  try{await navigator.clipboard.writeText(text);notify('Copied. Share privately.');}
  catch{prompt('Copy and share privately',text);}
 }
 async function access(act,id){
  const ref=doc(root,room.id),request=doc(ref,'requests',id);
  const expected=requests.find(r=>r.id===id);
  if(act==='remove'&&!confirm('Remove '+name(id)+' from this room? Their contributions will remain.'))return;
  await runTransaction(db,async tx=>{
   const saved=(await tx.get(ref)).data();
   if(act==='remove'){
    const names={...saved.names};delete names[id];
    tx.update(ref,{names,members:arrayRemove(id)});return;
   }
   const r=(await tx.get(request)).data();
   if(!r||!expected||r.email!==expected.email||!r.at.isEqual(expected.at))throw Error('Request changed. Review the latest list.');
   if(act==='approve'){
    if(saved.members.length>=40)throw Error('This room is full.');
    if(Object.values(saved.names).some(x=>x.toLowerCase()===r.name.toLowerCase()))throw Error('Display name taken. Decline and ask for a different name.');
    tx.update(ref,{members:arrayUnion(id),names:{...saved.names,[id]:r.name}});
   }
   tx.delete(request);
  });
 }
 async function handle(act,key,data){
  if(act==='close')return close();
  if(act==='rooms'){waiting?.();target=null;forgetLink();return rooms.length?choose(rooms[0]):create();}
  if(act==='create'){
   const sport=required(data.sport);
   if(rooms.some(r=>r.owner===uid&&r.sport.toLowerCase()===sport.toLowerCase()))throw Error('You already have this sport. Choose its room.');
   const ref=doc(root);
   target=ref.id;
   try{await writeBatch(db).set(ref,{owner:uid,members:[uid],names:{[uid]:required(data.nickname)},sport}).commit();}
   catch(e){target=null;throw e;}
   return;
  }
  if(act==='join'||act==='withdraw'){
   const ref=doc(root,target,'requests',uid);
   if(act==='withdraw')return deleteDoc(ref);
   return writeBatch(db).set(ref,{name:required(data.nickname),email:user.email,at:serverTimestamp()}).commit();
  }
  if(act==='back')return panel==='plan'?detail():board();
  if(act==='new-room')return create();
  if(act==='tab'){tab=key;return board();}
  if(act==='clear'){search='';filter='All';return board();}
  if(act==='invite'){
   const url=location.origin+location.pathname+'#hub='+room.id;
   show(back()+'<h3>Invite to '+safe(room.sport)+'</h3><p>Send this link privately. Your partner signs in with a verified account and requests access. Return to Partners to approve their email.</p><input aria-label="Invitation link" readonly value="'+safe(url)+'">'+button('Copy private link','copy',url,true));
   panel='invite';return;
  }
  if(act==='copy')return copy(key);
  if(['approve','decline','remove'].includes(act))return access(act,key);
  if(act==='new')return compose();
  if(act==='open'){opened=key;return detail();}
  const list=collection(root,room.id,'ideas');
  if(act==='post'){
   const ref=doc(list),batch=writeBatch(db),jpeg=await screenshot(data.image);
   if(!alive||panel!=='compose')return;
   batch.set(ref,{author:uid,title:required(data.title),description:required(data.description),kind:data.kind,stage:'New',priority:'Normal',assigned:'',note:'',votes:[],at:serverTimestamp(),revision:1,image:!!jpeg});
   if(jpeg)batch.set(doc(ref,'attachments','screen'),{jpeg});
   await batch.commit();
   if(alive&&panel==='compose'){filter='All';sort='Newest';search='';tab='Ideas';board();notify('Idea posted.');}
   return;
  }
  const i=item(),ref=doc(list,i.id);
  if(act==='vote')return updateDoc(ref,{votes:i.votes.includes(uid)?arrayRemove(uid):arrayUnion(uid)});
  if(act==='brief')return copy(brief(room.sport,i));
  if(act==='image'){
   const box=get('.hub-image'),snap=await getDocFromServer(doc(ref,'attachments','screen'));
   if(!box.isConnected)return;
   if(!snap.exists()){box.textContent='Screenshot removed.';return;}
   box.innerHTML='<img alt="Partner screenshot">'+(owner()||i.author===uid?button('Remove screenshot','delete-image'):'');
   box.querySelector('img').src=snap.data().jpeg;return;
  }
  if(act==='delete-image'&&confirm('Permanently remove this screenshot?')){
   const box=get('.hub-image');
   await deleteDoc(doc(ref,'attachments','screen'));box.textContent='Screenshot removed.';
  }
  if(act==='plan'){
   if(!data)return plan();
   await runTransaction(db,async tx=>{
    const current=(await tx.get(ref)).data();
    if(current.revision!==revision)throw Error('The plan changed on another device. Go back and check it.');
    tx.update(ref,{...data,note:data.note.trim(),revision:revision+1});
   });
   if(alive&&panel==='plan')detail();
  }
  if(act==='comment'){
   const form=get('form');
   await addDoc(collection(ref,'comments'),{author:uid,body:required(data.body),at:serverTimestamp()});
   if(form.isConnected){form.reset();dirty=false;notify('Comment posted.');}
  }
  if(act==='delete-comment'&&confirm('Delete this comment?'))await deleteDoc(doc(ref,'comments',key));
 }
 async function run(act,key,data){
  if(busy||(!data&&['close','back','rooms','plan'].includes(act)&&!canLeave()))return;
  busy=true;notify('');dlg.setAttribute('aria-busy','true');
  try{await handle(act,key,data);}
  catch(e){notify(e.code?'Could not save or open this item. Check your access and connection.':e.message);}
  finally{busy=false;dlg.removeAttribute('aria-busy');}
 }
 dlg.onclick=e=>{const b=e.target.closest('[data-h]');if(b)run(b.dataset.h,b.dataset.key);};
 dlg.onsubmit=e=>{e.preventDefault();run(e.target.dataset.form,'',Object.fromEntries(new FormData(e.target)));};
 dlg.oninput=e=>{
  if(e.target.form)dirty=true;
  if(e.target.type==='search'){search=e.target.value;results();}
 };
 dlg.onchange=async e=>{
  const el=e.target;
  if(el.matches('.hub-room'))return choose(rooms.find(r=>r.id===el.value));
  if(el.matches('.hub-filters select')){
   const selects=dlg.querySelectorAll('.hub-filters select');filter=selects[0].value;sort=selects[1].value;results();
  }
  if(el.name==='image'){
   const token=previewToken=code(),box=get('.hub-preview');box.replaceChildren();
   try{
    const src=await screenshot(el.files[0]);
    if(src&&token===previewToken){const img=new Image();img.src=src;img.alt='Review before posting';box.append(img);}
   }catch(err){el.value='';notify(err.message);}
  }
 };
 if(!navigator.onLine){disconnect();return {close};}
 unrooms=onSnapshot(query(root,where('members','array-contains',uid)),{includeMetadataChanges:true},s=>{
  if(!alive||s.metadata.fromCache||s.metadata.hasPendingWrites)return;
  rooms=s.docs.map(d=>({...d.data(),id:d.id})).sort((a,b)=>a.sport.localeCompare(b.sport));
  const selected=rooms.find(r=>r.id===(target||room?.id));
  if(selected){
   if(room?.id!==selected.id)return choose(selected);
   room=selected;switcher();
   if(!panel){if(tab==='Partners')people();else results();}
   if(panel==='detail')summary();
  }else if(room){release();show('<h3>Access ended</h3>'+button('My rooms','rooms'));}
  else if(target){if(!waiting)join();}
  else if(!panel){if(rooms.length)choose(rooms[0]);else create();}
 },failed);
 return {close};
}
