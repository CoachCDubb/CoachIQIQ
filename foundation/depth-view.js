import {units,formations,ranks,validate,makePackage,matchScore,suggestions,check,changes,assign,trade,assignments} from './depth-data.js';

const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const btn=(text,action,id='',cls='')=>`<button type="button" data-d="${action}" data-key="${esc(id)}" class="${cls}">${esc(text)}</button>`;
const face=id=>id?'<img class="fb-face" alt="" hidden data-face="'+esc(id)+'">':'';
const option=(id,label,selected)=>`<option value="${esc(id)}" ${selected?'selected':''}>${esc(label)}</option>`;
const label=p=>(p.number?'#'+p.number+' · ':'')+p.name;
const withStatus=p=>label(p)+(p.status==='Available'?'':' · '+p.status);
const selectable=(p,players)=>p.slots.map(s=>s.ids.map(id=>id?(players.has(id)?withStatus(players.get(id)):'Removed from roster'):'Open'));

export function depthBoard({team,school,editable,save}){
 let root,packages,players,map,version,rv,selected,unit=units[0],mode='Field',undo,notice='',pending=false,closed=false,dialog;
 const current=()=>packages.find(p=>p.id===selected);
 const list=()=>packages.filter(p=>p.unit===unit);
 const who=id=>id?(map.has(id)?withStatus(map.get(id)):'Removed from roster'):'Open';
 const dismiss=()=>{dialog?.close();dialog?.remove();dialog=null;};
 function close(){closed=true;dismiss();}
 function refresh(el,plan,roster){
  if(closed)return;
  root=el;
  if(version!==plan.version||rv!==roster.version){
   if(version!==undefined&&!pending){
    undo=null;dismiss();notice='Updated on another device. Review the latest lineup.';
   }
   packages=plan.packages;version=plan.version;rv=roster.version;
   players=roster.players;map=new Map(players.map(p=>[p.id,p]));
  }
  draw();
 }
 function draw(){
  if(closed||!root)return;
  if(!current()||current().unit!==unit)selected=list()[0].id;
  const p=current(),audit=check(p,players);
  const count=audit.filter(x=>x.starter?.status==='Available').length;
  let index=0;
  const lines=formations[p.template].lines.map(line=>'<div class="dp-line">'+line.map(()=>{
   const i=index++,s=p.slots[i],a=audit[i],player=a.starter;
   const title=s.label+' · '+who(s.ids[0]);
   return `<button type="button" data-d="spot" data-key="${i}" aria-label="${esc(title)}" class="dp-tile ${!player?'open':player.status!=='Available'?'check':''}"><b>${esc(s.label)}</b>${face(player?.id)}<strong>${player?esc(player.number||'—'):s.ids[0]?'!':editable?'+':'—'}</strong><span>${esc(player?player.name:who(s.ids[0]))}</span>${player&&player.status!=='Available'?'<small>'+esc(player.status)+'</small>':''}</button>`;
  }).join('')+'</div>').join('');
  const columns=selectable(p,map);
  const rows=p.slots.map((s,i)=>'<div class="dp-lineup"><b>'+esc(s.label)+'</b>'+columns[i].map((name,r)=>btn(name,'spot',i+':'+r,s.ids[r]&&map.get(s.ids[r])?.status!=='Available'?'dp-flag':'').replace('>',()=>'>'+face(s.ids[r]))).join('')+'</div>').join('');
  const issues=audit.filter(a=>a.flags.length);
  const checks=issues.map(a=>'<div class="dp-review">'+btn(a.label,'spot',audit.indexOf(a))+'<div><b>'+esc(a.flags.join(' · '))+'</b>'+(a.next?'<p>Next available · '+esc(label(a.next))+'</p>':'')+'</div></div>').join('');
  root.innerHTML=`<div class="dp-controls">${units.map(u=>btn(u,'unit',u,u===unit?'primary':'')).join('')}</div>
   <div class="dp-tools"><select aria-label="Personnel package" data-package>${list().map(t=>option(t.id,t.name,t.id===selected)).join('')}</select>
    ${editable?btn('+ Package','new')+btn('Edit package','edit'):''}</div>
   <div class="dp-summary"><b>${count} of 11 starters available</b> · ${audit.filter(a=>a.next).length} positions with an available reserve</div>
   <div class="dp-controls">${['Field','Depth list','Check lineup'].map(m=>btn(m+(m==='Check lineup'?' ('+issues.length+')':''),'mode',m,m===mode?'primary':'')).join('')}</div>
   <div class="dp-status" role="status">${esc(pending?'Saving…':notice||(!editable?'View only · Ask the head coach for editing access.':version?'Changes save automatically.':'Tap a position to start. Changes save automatically.'))}</div>
   ${!players.length?'<p>Add players to '+esc(team)+' before assigning positions.</p><button data-act="fb-tab" data-id="Roster">Open roster</button>':''}
   ${mode==='Field'?'<div class="dp-field">'+lines+'</div>':mode==='Depth list'?'<div class="dp-list"><div class="dp-lineup"><b>Pos.</b><b>Starter</b><b>1st backup</b><b>2nd backup</b></div>'+rows+'</div>':checks||'<p>All starters are available and each position has a backup.</p>'}
   <div class="dp-tools">${editable&&players.length?btn('Suggest players','suggest')+btn('Next up','next'):''}${list().length>1?btn('Compare packages','compare'):''}${editable&&undo?btn('Undo last change','undo'):''}${btn('Player roles','jobs')}${btn('Print chart','print')}</div>`;
  root.querySelector('[data-package]').onchange=e=>{selected=e.target.value;notice='';draw();};
  root.onclick=events;
  root.querySelectorAll('[data-d],select').forEach(b=>b.disabled=pending);
 }
 function popup(title,html){
  dismiss();
  const d=dialog=document.createElement('dialog');d.className='dp-dialog';d.setAttribute('aria-label',title);
  d.innerHTML='<div class="dp-top"><h2>'+esc(title)+'</h2>'+btn('Close','close')+'</div><div class="dp-message" role="alert"></div>'+html;
  d.onclick=e=>{
   const r=d.getBoundingClientRect();
   if(e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)){if(!pending)dismiss();return;}
   events(e);
  };
  d.oncancel=e=>{e.preventDefault();if(!pending)dismiss();};
  document.body.append(d);d.showModal();return d;
 }
 function report(message){
  if(dialog)dialog.querySelector('.dp-message').textContent=message;
  else{notice=message;draw();}
 }
 async function commit(next,id=selected,revert=false){
  if(pending||closed)return;
  const before={packages,id:selected},old=version;
  try{
   validate(next);
   if(JSON.stringify(next)===JSON.stringify(packages)){dismiss();return;}
   pending=true;draw();if(dialog)dialog.inert=true;
   await save(next,version,rv);
   if(closed)return;
   if(version<=old+1){
    undo=revert?null:before;packages=next;version=old+1;selected=id;unit=current().unit;
    notice=revert?'Change undone.':'Saved · '+current().name;
   }else{undo=null;notice='Another coach updated the chart. Review the new lineup.';}
   dismiss();
  }catch(e){
   report(e.code?'Could not save. Check connection and permissions.':e.message);
  }finally{
   pending=false;if(dialog)dialog.inert=false;draw();
  }
 }
 const replace=p=>commit(packages.map(x=>x.id===p.id?p:x));
 function spot(i,r){
  const p=current(),s=p.slots[i],rank=r??Math.max(0,s.ids.indexOf(''));
  const d=popup(s.label+' · '+p.name,'<div class="dp-roles">'+s.ids.map((id,n)=>btn(ranks[n]+' · '+who(id),'spot',i+':'+n,n===rank?'primary':'')).join('')+
   (editable?'<div class="dp-tools">'+(s.ids[rank]?btn('Clear '+ranks[rank].toLowerCase(),'clear',i+':'+rank):'')+(rank&&map.has(s.ids[rank])&&map.get(s.ids[rank]).status!=='Out'?btn('Make starter','pick',i+':0:'+players.findIndex(x=>x.id===s.ids[rank])):'')+'</div>'+
   '<label>Choose '+ranks[rank].toLowerCase()+'<input type="search" placeholder="Name, number or position"></label><div class="dp-candidates"></div>':'<p>View only</p>'));
  if(!editable)return;
  const input=d.querySelector('input');
  const ranked=players.map((x,n)=>({x,n,score:matchScore(x,p,s.label)})).sort((a,b)=>b.score-a.score||a.x.name.localeCompare(b.x.name));
  function fill(){
   const q=input.value.trim().toLowerCase().replace(/^#/,'');
   d.querySelector('.dp-candidates').innerHTML=ranked.filter(({x})=>[x.name,x.number,x.offense,x.defense,x.special].join(' ').toLowerCase().includes(q)).map(({x,n,score})=>{
    const other=p.slots.find(row=>row!==s&&row.ids[0]===x.id);
    const duplicate=other&&rank===0;
    const here=s.ids.indexOf(x.id);
    if(duplicate&&x.status!=='Out'&&map.get(s.ids[0])?.status!=='Out'&&(!s.ids[0]||map.has(s.ids[0]))){
     return btn(withStatus(x)+' · '+(s.ids[0]?'Swap with starter at ':'Move from ')+other.label,'trade',i+':'+p.slots.indexOf(other));
    }
    const extra=[here===rank?'Selected':here>=0?'Swap with '+ranks[here].toLowerCase():'',other?'Starts at '+other.label:'',score?'Position match':'',x.offense,x.defense,x.special].filter(Boolean).join(' · ');
    return `<button type="button" data-d="pick" data-key="${i}:${rank}:${n}" ${duplicate||x.status==='Out'||here===rank?'disabled':''}>${face(x.id)}<b>${esc(withStatus(x))}</b><br>${esc(extra)}</button>`;
   }).join('')||'<p>No matching players.</p>';
  }
  input.oninput=fill;fill();
 }
 function editPackage(isNew){
  const p=current(),start=p.template;
  const presets=formations.map((t,i)=>t.unit===unit?option(i,t.name,i===start):'').join('');
  const d=popup(isNew?'New package · '+unit:'Edit package','<form>'+
   (isNew?'<label>Starting layout<select name="template">'+presets+'</select></label><label><input name="copy" type="checkbox" checked> Copy matching positions from '+esc(p.name)+'</label>':'')+
   '<label>Package name<input name="title" maxlength="54" required value="'+esc(isNew?(p.name.slice(0,45)+' copy'):p.name)+'"></label>'+
   '<p>Position labels · use a unique name for each spot</p><div class="dp-labels"></div><button class="primary">Save package</button></form>'+
   (!isNew&&list().length>1?btn('Delete package','delete'):''));
  const form=d.querySelector('form');
  const fields=rows=>{d.querySelector('.dp-labels').innerHTML=rows.map((label,n)=>'<label>Spot '+(n+1)+'<input name="label" required maxlength="12" value="'+esc(label)+'"></label>').join('');};
  fields(p.slots.map(s=>s.label));
  if(isNew)form.elements.template.onchange=e=>{
   const t=formations[+e.target.value];form.elements.title.value=t.name;fields(t.lines.flat());
  };
  form.onsubmit=e=>{
   e.preventDefault();
   const data=new FormData(form);
   const index=Number(data.get('template'));
   const next=!isNew?structuredClone(p):index===start&&data.has('copy')?{...structuredClone(p),id:crypto.randomUUID()}:makePackage(index,crypto.randomUUID(),data.has('copy')?p:null);
   next.name=data.get('title').trim();
   data.getAll('label').forEach((v,i)=>next.slots[i].label=v.trim());
   if(isNew)commit([...packages,next],next.id);else replace(next);
  };
 }
 function preview(promote){
  const p=current(),next=promote?structuredClone(p):suggestions(p,players);
  if(promote)check(p,players).forEach((a,i)=>{
   if(a.needs&&a.next)assign(next,i,0,a.next.id);
  });
  const details=next.slots.flatMap((s,i)=>s.ids.map((id,n)=>id!==p.slots[i].ids[n]&&(!promote||!n)?'<p><b>'+esc(s.label)+' · '+ranks[n]+'</b><br>'+esc(who(p.slots[i].ids[n]))+' → '+esc(who(id))+'</p>':'')).join('');
  const d=popup(promote?'Review replacements':'Review suggested players','<p>'+(promote?'Swap an out, missing or empty starter with an available backup. Each replacement is used once.':'Fill open spots using available players with matching positions. Confirm the choices before saving.')+'</p>'+ (details||'<p>No changes available. Check positions and availability in Roster.</p>'));
  if(details){
   const apply=document.createElement('button');apply.className='primary';apply.textContent='Apply changes';apply.onclick=()=>replace(next);d.append(apply);
  }
 }
 function compare(){
  const p=current(),d=popup('Switch from '+p.name,'<label>Compare with<select>'+list().filter(t=>t!==p).map(t=>option(t.id,t.name)).join('')+'</select></label><div class="dp-diff"></div>');
  const picker=d.querySelector('select');
  function diff(){
   const other=packages.find(t=>t.id===picker.value),{enter,leave,move}=changes(p,other);
   d.querySelector('.dp-diff').innerHTML='<p>Based on assigned starters. Open spots are excluded.</p>'+
    [['Coming in',enter.map(who)],['Going out',leave.map(who)],['Changing position',move.map(x=>who(x.id)+' · '+x.from+' → '+x.to)]].map(([key,rows])=>'<h3>'+key+'</h3>'+rows.map(x=>'<p>'+esc(x)+'</p>').join('')+(rows.length?'':'None')).join('')+btn('View this package','switch',other.id,'primary');
  }
  picker.onchange=diff;diff();
 }
 function jobs(){
  const work=assignments(packages);
  const d=popup('Player roles · '+team,'<label>Find a player<input type="search" placeholder="Name, number or position"></label><label>Show<select><option>Full roster</option><option>Two-way starters</option><option>Special teams</option><option>No assignments</option></select></label><div class="dp-candidates"></div>');
  const input=d.querySelector('input'),select=d.querySelector('select'),results=d.querySelector('.dp-candidates');
  function filter(){
   const q=input.value.trim().toLowerCase().replace(/^#/,'');
   results.innerHTML=players.map((p,n)=>{
    const roles=work.get(p.id)||[],starts=new Set(roles.filter(x=>!x.rank).map(x=>x.unit));
    if(![true,starts.has('Offense')&&starts.has('Defense'),roles.some(x=>x.unit==='Special teams'),!roles.length][select.selectedIndex])return '';
    if(![p.name,p.number,p.offense,p.defense,p.special].join(' ').toLowerCase().includes(q))return '';
    return btn(withStatus(p)+' · '+roles.length+(roles.length===1?' assignment':' assignments'),'player',n);
   }).join('')||'<p>No matching players.</p>';
  }
  input.oninput=select.onchange=filter;filter();
 }
 function playerCard(player){
  const roles=assignments(packages).get(player.id)||[];
  popup(withStatus(player),btn('← Player roles','jobs')+'<p>Tap a role to open the position in its package.</p><div class="dp-candidates">'+
   (roles.map(job=>btn(job.unit+' · '+job.name+' · '+job.label+' · '+ranks[job.rank],'role',job.packageId+':'+job.spot+':'+job.rank)).join('')||'No assignments in saved packages.')+'</div>');
 }
 function swap(a,b){
  const p=current(),next=trade(p,a,b);
  const rows=[a,b].map(n=>'<p><b>'+esc(p.slots[n].label)+'</b><br>'+esc(who(p.slots[n].ids[0]))+' → '+esc(who(next.slots[n].ids[0]))+'</p>').join('');
  const d=popup('Review starter change',rows+'<p>Backups stay at their positions. A player moved up to starter leaves that position’s backup list.</p>');
  const apply=document.createElement('button');apply.className='primary';apply.textContent='Confirm change';apply.onclick=()=>replace(next);d.append(apply);
 }
 function print(){
  const p=current(),rows=selectable(p,map);
  const d=popup('Print preview','<div class="dp-paper"><small>'+esc(school)+' · '+esc(team)+' · '+esc(unit)+'</small><h2>'+esc(p.name)+'</h2><table><thead><tr><th>Position</th>'+ranks.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map((names,i)=>'<tr><th>'+esc(p.slots[i].label)+'</th>'+names.map(n=>'<td>'+esc(n)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+btn('Print or save PDF','send-print','','primary'));
  d.classList.add('dp-print');
 }
 function events(e){
  const b=e.target.closest('[data-d]');if(!b||pending||closed)return;
  const {d,key}=b.dataset,[i,r,n]=key.split(':').map(Number);
  if(d==='close')return dismiss();
  if(d==='unit'){unit=key;selected=list()[0].id;notice='';return draw();}
  if(d==='mode'){mode=key;return draw();}
  if(d==='switch'){selected=key;notice='';dismiss();return draw();}
  if(d==='spot')return spot(i,r);
  if(d==='jobs')return jobs();
  if(d==='player')return playerCard(players[i]);
  if(d==='role'){
   const [id,slot,rank]=key.split(':');
   selected=id;unit=current().unit;notice='';draw();return spot(+slot,+rank);
  }
  if(d==='compare')return compare();
  if(d==='print')return print();
  if(d==='send-print')return window.print();
  if(!editable)return;
  if(d==='trade')return swap(i,r);
  if(d==='new'||d==='edit')return editPackage(d==='new');
  if(d==='delete'&&confirm('Delete '+current().name+' and its assignments?')){
   return commit(packages.filter(x=>x!==current()),list().find(x=>x!==current()).id);
  }
  if(d==='suggest'||d==='next')return preview(d==='next');
  if(d==='undo'&&undo)return commit(undo.packages,undo.id,true);
  if(d==='clear'||d==='pick'){
   const next=structuredClone(current()),p=players[n];
   if(d==='pick'&&(!p||p.status==='Out'))return report('Choose a player who is still on the roster and not marked Out.');
   assign(next,i,r,d==='clear'?'':p.id);return replace(next);
  }
 }
 return {refresh,close};
}
