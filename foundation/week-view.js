import {units,ranks,check,changes} from './depth-data.js';
import {availability} from './football.js';
import {weekRoster,unitSummary,workloads,rotationWarning,validateWeek,situations} from './week-data.js';

const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const btn=(t,a,k='',primary=false)=>`<button type="button" data-w="${a}" data-key="${esc(k)}" class="${primary?'primary':''}">${esc(t)}</button>`;
const opt=(id,t,sel)=>`<option value="${esc(id)}" ${id===sel?'selected':''}>${esc(t)}</option>`;
const field=(title,name,t,max)=>`<label>${title}<input name="${name}" maxlength="${max}" value="${esc(t)}"></label>`;
const person=p=>p?(p.number?'#'+p.number+' ':'')+p.name:'Removed player';
const face=id=>'<img alt="" hidden class="fb-face" data-face="'+esc(id)+'">';
const tabs=['Readiness','Calls','Substitutions','Players'];
const matchup=g=>g.day+' · '+g.opponent+' · '+g.site;
export function weekView({school,team,games,editable,openGame,save}){
 let root,game,week,version,rosterVersion,chartVersion,players,packages,byId,info,modal,closed=false,saving=false;
 let unit=0,tab=0,query='',group='',notice='';
 const name=id=>person(byId.get(id));
 const active=()=>week.units[unit];
 const canEdit=()=>editable&&game.us==null;
 function dismiss(){modal?.close();modal?.remove();modal=null;}
 function close(){closed=true;dismiss();}
 function refresh(el,chart,roster,record,selected){
  if(closed)return;
  root=el;
  if(game&&(version!==record.version||chartVersion!==chart.version||rosterVersion!==roster.version||game.id!==selected.id)){
   dismiss();
   notice=saving?'Saved for this game.':game.id===selected.id?'Updated by staff. Review the latest plan.':'';
  }
  game=selected;week=record.week;version=record.version;rosterVersion=roster.version;chartVersion=chart.version;
  players=weekRoster(roster.players,week);packages=chart.packages;byId=new Map(players.map(p=>[p.id,p]));
  draw();
 }
 function dialog(title,html,submit){
  dismiss();const d=modal=document.createElement('dialog');d.className='dp-dialog';
  d.setAttribute('aria-label',title);
  d.innerHTML='<div class="dp-top"><h2>'+esc(title)+'</h2>'+btn('Close','close')+'</div><div class="dp-message" role="alert"></div>'+(submit?'<form>'+html+'<button class="primary">Save for this game</button></form>':html);
  d.onclick=e=>{
   const r=d.getBoundingClientRect();
   if(e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)){if(!saving)dismiss();return;}
   click(e);
  };
  d.oncancel=e=>{e.preventDefault();if(!saving)dismiss();};
  if(submit)d.querySelector('form').onsubmit=e=>{
   e.preventDefault();
   const values=Object.fromEntries(new FormData(e.target));
   for(const key of Object.keys(values))values[key]=values[key].trim();
   change(next=>submit(next,values));
  };
  document.body.append(d);d.showModal();return d;
 }
 async function change(edit){
  if(!canEdit()||closed||saving)return;
  const next=structuredClone(week);
  try{
   edit(next);validateWeek(next);
   saving=true;if(modal)modal.inert=true;
   await save(next,version,rosterVersion,chartVersion,game);
   if(!closed){dismiss();notice='Saved for this game.';draw();}
  }catch(e){
   notice=e.code?'Could not save. Check your connection and access.':e.message;
   if(modal)modal.querySelector('.dp-message').textContent=notice;else draw();
  }finally{saving=false;if(modal)modal.inert=false;}
 }
 const picker=(id,title='Personnel package')=>'<label>'+title+'<select name="pkg">'+info.library.map(p=>opt(p.id,p.name,id)).join('')+'</select></label>';
 function readiness(){
  const {ready,covered,selected,audit,library,missing}=info;
  const warnings=active().subs.filter(row=>rotationWarning(row,library,players)).length;
  const duplicates=audit.some(a=>a.flags.includes('Shared starter number'));
  return '<div class="wk-hero"><small>'+esc(units[unit])+' · '+esc(selected.name)+'</small><h2>'+ready+' of 11 starters available</h2><p>'+covered+' positions with an available reserve</p><p>'+esc(active().focus||(canEdit()?'Choose your first package and add a coaching point for this game.':'No coaching point added.'))+'</p>'+
   (canEdit()?btn('Set game plan','focus'):'')+'</div>'+
   (duplicates?'<p class="fb-warning">Two starters share a jersey number. Check the lineup before kickoff.</p>':'')+
   (warnings?btn('Review substitutions · '+warnings+' need attention','tab',2):'')+
   (missing?'<p class="fb-warning">Your saved package was removed. Showing the first package. Choose a new one.</p>':'')+
   '<div class="dp-tools">'+btn('Game availability','availability')+btn('Depth chart','depth')+'</div>'+
   '<details class="wk-library"><summary>Personnel library · '+library.length+(library.length===1?' package':' packages')+'</summary>'+library.map(p=>{
    const delta=changes(selected,p);
    return '<div><b>'+esc(p.name)+'</b><p>'+check(p,players).filter(x=>x.starter?.status==='Available').length+' available starters</p>'+
      (p!==selected?'<p>In · '+esc(delta.enter.map(name).join(', ')||'None')+'</p><p>Out · '+esc(delta.leave.map(name).join(', ')||'None')+'</p>':'First package')+'</div>';
   }).join('')+'</details><h3>Position check</h3>'+
   audit.map((a,i)=>'<div class="wk-row"><b>'+esc(a.label)+'</b><div>'+(a.starter?face(a.starter.id)+esc(person(a.starter)):'Open')+
    '<p>'+esc(a.flags.join(' · ')||'Available')+'</p>'+(a.next?'<p>Next · '+esc(person(a.next))+'</p>':'')+'</div>'+
    (canEdit()&&a.starter?btn('Plan sub','relief',i):'')+'</div>').join('');
 }
 function entries(kind,print=false){
  const calls=kind==='calls',list=active()[kind];
  return list.map((row,i)=>{
   const pkg=info.library.find(p=>p.id===row.pkg);
   const alert=calls?(pkg?'':'Package removed'):rotationWarning(row,info.library,players);
   return '<div class="wk-entry"><small>'+esc(row.situation)+'</small><h3>'+esc(calls?row.call:name(row.out)+' → '+name(row.in))+'</h3>'+
    '<p>'+esc([pkg?.name,row.formation,row.note].filter(Boolean).join(' · '))+'</p>'+
    (alert?'<b class="wk-alert">'+esc(alert)+'</b>':'')+
    (!print&&canEdit()?'<div class="dp-tools">'+btn('Edit','edit',i)+(i?btn('Move up','up',i):'')+btn('Remove','remove',i)+'</div>':'')+'</div>';
  }).join('')||'<p>No '+(calls?'calls':'substitutions')+' planned yet.</p>';
 }
 function draw(){
  if(!root||closed)return;
  info=unitSummary(packages,players,active().base,units[unit]);
  const edit=canEdit();
  root.innerHTML='<div class="wk-match"><label>Game<select aria-label="Choose game">'+games.map(g=>opt(g.id,matchup(g),game.id)).join('')+'</select></label>'+btn('Print call sheet','print')+'</div>'+
   '<div class="dp-controls">'+units.map((u,i)=>btn(u,'unit',i,i===unit)).join('')+'</div>'+
   '<div class="dp-controls">'+tabs.map((t,i)=>btn(t,'tab',i,i===tab)).join('')+'</div>'+
   '<div class="dp-status" role="status">'+esc(notice||(!edit?(game.us!=null?'Final · plan is locked. Personnel reflects the current depth chart.':'View only · ask your head coach for editing access.'):'Changes apply only to this game.'))+'</div>'+
   (tab===0?readiness():tab===3?'<p>Assignments across all packages. Workload reflects planned roles, not live snaps.</p><div class="dp-tools"><input type="search" placeholder="Name or number" aria-label="Find by name or number"><select aria-label="Position group"></select></div><div class="wk-players"></div>':
    (edit?'<div class="dp-tools">'+btn(tab===1?'+ Add call':'+ Plan substitution','add','',true)+'</div>':'')+entries(tab===1?'calls':'subs'));
  root.onclick=click;
  root.querySelector('.wk-match select').onchange=e=>{if(saving){e.target.value=game.id;return;}dismiss();openGame(e.target.value);};
  if(tab===3)playerList();
 }
 function playerList(){
  const jobs=workloads(packages,players),input=root.querySelector('input[type=search]'),select=root.querySelector('[aria-label="Position group"]');
  input.value=query;
  select.innerHTML=[['','All positions'],['two','Two-way starters'],['multi','Starts in multiple units'],['review','Check availability'],['none','No assignments'],...[...new Set(jobs.flatMap(x=>x.codes))].sort().map(c=>['pos:'+c,c])].map(([id,n])=>opt(id,n,group)).join('');
  function filter(){
   query=input.value;group=select.value;
   root.querySelector('.wk-players').innerHTML=jobs.filter(({p,roles,starts,twoWay,codes})=>person(p).toLowerCase().includes(query.trim().toLowerCase())&&
    (!group||group==='two'&&twoWay||group==='multi'&&starts.length>1||group==='review'&&p.status!=='Available'||group==='none'&&!roles.length||group.startsWith('pos:')&&codes.includes(group.slice(4))))
    .map(({p,roles,twoWay,starts})=>'<div class="wk-row">'+face(p.id)+'<div><b>'+esc(person(p))+'</b><p>'+esc(p.status)+' · '+roles.length+(roles.length===1?' role':' roles')+(twoWay?' · Two-way starter':'')+'</p>'+
     (starts.length?'<p>Starts · '+esc(starts.join(', '))+'</p>':'')+
     (roles.length?'<details><summary>See assignments</summary>'+roles.map(a=>'<p>'+esc([a.unit,a.name,a.label,ranks[a.rank]].join(' · '))+'</p>').join('')+'</details>':'')+'</div>'+
     (canEdit()?btn('Availability','status',p.id):'')+'</div>').join('')||'<p>No matching players.</p>';
  }
  input.oninput=select.onchange=filter;filter();
 }
 function entry(kind,i,spot){
  const calls=kind==='calls',saved=active()[kind][i];
  const pkg=info.library.find(p=>p.id===saved?.pkg)||info.selected;
  const row=saved||{situation:'',note:'',out:spot?.starter.id,in:spot?.next?.id};
  const forms=[...new Set(active().calls.map(c=>c.formation).filter(Boolean))];
  const d=dialog(calls?'Plan a call':'Plan a substitution',picker(pkg.id)+
   '<label>Situation<input name="situation" required list="wk-situations" maxlength="56" value="'+esc(row.situation)+'"></label><datalist id="wk-situations">'+situations[unit].map(s=>opt(s,s)).join('')+'</datalist>'+
   (calls?'<label>Formation or front<input list="wk-forms" name="formation" maxlength="64" value="'+esc(row.formation)+'"></label><datalist id="wk-forms">'+forms.map(f=>opt(f,f)).join('')+'</datalist>'+field('Call','call',row.call,100):'<div class="wk-pair"></div>')+
   field('Coaching point (optional)','note',row.note,180),(next,data)=>{
    if(!calls&&rotationWarning(data,info.library,players))throw Error(rotationWarning(data,info.library,players));
    const list=next.units[unit][kind];if(saved)list[i]=data;else list.push(data);
    tab=calls?1:2;
   });
  if(!calls){
   const team=d.querySelector('[name=pkg]');
   function pairs(){
    const selection=info.library.find(p=>p.id===team.value),ids=selection.slots.map(s=>s.ids[0]);
    const starters=selection.slots.filter(s=>byId.has(s.ids[0]));
    const pool=players.filter(p=>!ids.includes(p.id)&&p.status==='Available');
    d.querySelector('.wk-pair').innerHTML='<label>Out<select required name="out">'+opt('','Choose starter')+starters.map(s=>opt(s.ids[0],s.label+' · '+name(s.ids[0]),row.out)).join('')+'</select></label>'+
     '<label>In<select required name="in">'+opt('','Choose available reserve')+pool.map(p=>opt(p.id,person(p),row.in)).join('')+'</select></label>'+
     (!pool.length||!starters.length?'<p>Set starters on Depth chart and confirm available reserves under Players.</p>':'');
   }
   team.onchange=pairs;pairs();
  }
 }
 function print(){
  const d=dialog('Call sheet','<div class="dp-paper"><small>'+esc(school+' · '+team+' · '+units[unit])+'</small><h2>'+esc(matchup(game))+'</h2><p>'+esc(active().focus)+'</p><h3>'+esc(info.selected.name)+'</h3>'+
   '<table><thead><tr><th>Position</th><th>Starter</th><th>Status</th><th>Next available</th></tr></thead><tbody>'+info.audit.map(a=>'<tr><th>'+esc(a.label)+'</th><td>'+esc(a.starter?person(a.starter):'Open')+'</td><td>'+esc(a.starter?.status||'—')+'</td><td>'+esc(a.next?person(a.next):'—')+'</td></tr>').join('')+'</tbody></table><h2>Calls</h2>'+entries('calls',true)+'<h2>Substitutions</h2>'+entries('subs',true)+'</div>'+btn('Print or save PDF','print-now','','primary'));
  d.classList.add('dp-print');
 }
 function click(e){
  const b=e.target.closest('[data-w]');if(!b||saving)return;
  const {w,key}=b.dataset,k=+key,kind=tab===1?'calls':'subs';
  if(w==='close')return dismiss();
  if(w==='unit'){unit=k;tab=0;notice='';return draw();}
  if(w==='tab'||w==='availability'){tab=w==='availability'?3:k;query=group='';return draw();}
  if(w==='depth')return document.querySelector('.fb-tabs [data-id="Depth chart"]')?.click();
  if(w==='print')return print();
  if(w==='print-now')return window.print();
  if(!canEdit())return;
  if(w==='focus')return dialog('First package and coaching point',picker(info.selected.id)+'<label>Coaching point<textarea name="focus" maxlength="500">'+esc(active().focus)+'</textarea></label>',(n,d)=>Object.assign(n.units[unit],{base:d.pkg,focus:d.focus}));
  if(w==='status'){
   const p=byId.get(key);
   return dialog(person(p),'<p>'+esc(matchup(game))+' · All three units. Season roster stays unchanged.</p><label>Game status<select name="status">'+opt('','Use roster · '+p.seasonStatus)+availability.map(s=>opt(s,s,week.health[key])).join('')+'</select></label>',(n,d)=>{if(d.status)n.health[key]=d.status;else delete n.health[key];});
  }
  if(w==='add'||w==='edit')return entry(kind,w==='add'?-1:k);
  if(w==='relief')return entry('subs',-1,info.audit[k]);
  if(w==='remove'&&confirm('Remove this entry from the game plan?'))return change(n=>n.units[unit][kind].splice(k,1));
  if(w==='up')return change(n=>{const rows=n.units[unit][kind];[rows[k],rows[k-1]]=[rows[k-1],rows[k]];});
 }
 return {refresh,close};
}
