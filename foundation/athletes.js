import {brand,applyBrand} from './branding.js';

export function athleteRoute(hash){
 return /^#athletes=([A-Za-z0-9]{20})\.([a-f0-9-]{36})$/.exec(hash)?.slice(1);
}
export function athleteCard(p,team,motto,message,reminder,game){
 const {name,mark,primary}=brand(p);
 return {name,monogram:mark,color:primary,team,motto,message,reminder,
  opponent:game?.opponent||'',day:game?.day||'',site:game?.site||''};
}
function add(root,tag,text=''){
 const node=document.createElement(tag);node.textContent=text;root.append(node);return node;
}
export function renderAthlete(root,data){
 const card=document.createElement('div');card.className='athlete-card';
 applyBrand(card,data);
 const hero=add(card,'div');hero.className='athlete-hero';
 add(hero,'b',data.monogram);
 add(hero,'small',data.team+'  /  Basketball');
 add(hero,'h2',data.name);
 if(data.motto)add(hero,'em',data.motto);
 function row(title,text,detail){
  if(!text)return;
  const tile=add(card,'div');add(tile,'small',title);add(tile,'strong',text);
  if(detail)add(tile,'p',detail);
 }
 row('From your coach',data.message);
 row('Game day',data.opponent?'vs '+data.opponent:'',data.day&&new Date(data.day+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',timeZone:'UTC'})+' · '+data.site);
 row('Team reminder',data.reminder);
 if(data.at)add(card,'p','Posted '+data.at.toDate().toLocaleString()+' · Refresh for updates');
 root.replaceChildren(card);
}

export async function athleteEditor({teams,p,motto,games,today,store}){
 const panel=add(document.body,'dialog');panel.className='athlete-editor identity-panel';
 panel.setAttribute('aria-label','Athlete page');
 panel.onclose=()=>panel.remove();panel.showModal();
 const box=add(panel,'div');
 const close=add(box,'button','Close');close.onclick=()=>panel.close();
 add(box,'h2','Athlete page');
 add(box,'p','Anyone with the link can read and forward this page without signing in. Use school-approved information only. Leave out player names, private locations and strategy.');
 const status=add(box,'p');status.setAttribute('role','status');status.textContent='Checking links…';
 let records;
 try{records=await store.list();}catch{status.textContent='Unable to load links. Reconnect and reopen.';return;}
 if(!panel.open)return;
 status.textContent='';
 const select=add(add(box,'label','Team'),'select');
 for(const team of new Set([...teams,...records.map(r=>r.team)]))select.add(new Option(team,team));
 if(!select.value){status.textContent='Add a team first.';return;}
 const body=add(box,'div');
 function draw(){
  body.replaceChildren();
  const team=select.value;
  const current=records.filter(r=>r.team===team);
  function share(record){
   const wrap=add(body,'div');
   const expires=new Date(record.at.toMillis()+7*86400000);
   if(expires>Date.now()){
    add(wrap,'p','Link expires '+expires.toLocaleString()+'. Changes to your schedule require a new preview and update.');
    const url=store.link(record.id);
    const link=add(wrap,'input');link.readOnly=true;link.value=url;link.setAttribute('aria-label','Athlete link');
    const copy=add(wrap,'button','Copy link');
    copy.onclick=async()=>{try{await navigator.clipboard.writeText(url);copy.textContent='Copied';}catch{link.select();copy.textContent='Select and copy the link above';}};
    if(navigator.share)add(wrap,'button','Share link').onclick=async()=>{
     try{await navigator.share({title:team+' basketball',url});}catch(e){if(e.name!=='AbortError')status.textContent='Use Copy link instead.';}
    };
   }else add(wrap,'p','Link expired. Create a new one below.');
   add(wrap,'button','Revoke link').onclick=async()=>{
    if(!confirm('Stop access to this link? Previously saved copies cannot be recalled.'))return;
    await change(()=>store.remove(record));
   };
  }
  async function change(fn){
   if(!panel.open||select.disabled)return;
   select.disabled=close.disabled=true;body.inert=true;
   status.textContent='Saving…';
   try{await fn();records=await store.list();draw();status.textContent='Saved.';}
   catch{status.textContent='Could not confirm the change. Reopen and check your links.';}
   finally{select.disabled=close.disabled=false;body.inert=false;box.scrollTop=0;panel.scrollTop=0;}
  }
  current.forEach(share);
  if(!teams.includes(team))return;
  const prior=current.find(r=>r.at.toMillis()+7*86400000>Date.now());
  const form=add(body,'form');
  function field(label,key,max){
   const input=add(add(form,'label',label),'textarea');input.maxLength=max;input.name=key;input.value=prior?.[key]||'';return input;
  }
  const message=field('Message from coach','message',320);
  const reminder=field('Team reminder','reminder',180);
  const game=add(add(form,'label','Include a game'),'select');
  game.add(new Option('No game',''));
  const options=games.filter(g=>g.team===team&&g.day>=today&&g.us==null).sort((a,b)=>a.day.localeCompare(b.day));
  for(const g of options)game.add(new Option([g.day,g.opponent,g.site].join(' · '),g.id,false,prior?.day===g.day&&prior.opponent===g.opponent));
  add(form,'h3','What athletes will see');
  const preview=add(form,'div');
  const publish=add(form,'button',prior?'Update same link for 7 days':'Create 7-day link');
  let draft;
  function update(){
   draft=athleteCard(p,team,motto,message.value.trim(),reminder.value.trim(),options.find(g=>g.id===game.value));
   renderAthlete(preview,draft);
   publish.disabled=!(draft.message||draft.reminder||draft.opponent);
  }
  form.oninput=update;update();
  form.onsubmit=e=>{
   e.preventDefault();update();
   if(!publish.disabled&&confirm('Publish this preview to anyone with the link for seven days?'))change(()=>store.publish(draft,prior));
  };
 }
 select.onchange=draw;draw();
}
