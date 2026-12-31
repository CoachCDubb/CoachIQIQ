import {escape as esc,field} from './play-field.js';
import {responsibility,positionName} from './play-timing.js';

const join=items=>items.filter(Boolean).map(esc).join(' · ');
const number=i=>String(i+1).padStart(2,'0');
export function orderPlays(plays,order){
 const key=p=>order==='Situation'?[p.situation||'Unsorted',p.code,p.name]:
  order==='Call number'?[p.code||'~',p.name]:[p.name];
 return [...plays].sort((a,b)=>key(a).join(' ').localeCompare(key(b).join(' '),'en',{numeric:true}));
}
function callSheet(plays,group){
 return plays.map((p,i)=>{
  const situation=p.situation||'Unsorted';
  const moves=p.units.flatMap((unit,s)=>unit.filter(v=>v.motion?.length).map(v=>(s?'D · ':'')+positionName(unit,v)));
  return `<div class="pp-entry">
   ${group&&(!i||(plays[i-1].situation||'Unsorted')!==situation)?'<h3>'+esc(situation)+'</h3>':''}
   <div class="pp-call"><b>${esc(p.code||number(i))}</b>
   <div><strong>${esc(p.name)}</strong><div>${join([p.unit||'Offense',p.personnel,!group&&p.situation])}</div></div>
   <div>${join([p.formation,p.front])}<div>${moves.length?'Motion · '+join(moves):''}</div></div>
   <div>${esc(p.cue||'')}</div></div></div>`;
 }).join('');
}
function diagram(p,s,i){
 const svg=field(p,s,-1,'Alignment',false)
  .replaceAll('pb-turf','pb-print-'+i+'-'+s).replaceAll('tabindex="0"','');
 return `<div class="pp-unit"><small>${s?'DEFENSE':'OFFENSE'} · ${esc(s?p.front:p.formation)}</small>
 <svg viewBox="0 0 1000 620" aria-label="${s?'Defense':'Offense'} diagram">${svg}</svg>
 ${p.units[s].map(v=>`<div class="pp-task"><b>${esc(positionName(p.units[s],v))}</b><div>${join([responsibility(v),v.note])}</div></div>`).join('')}</div>`;
}
export function paper(plays,format,group,position){
 if(format==='Call sheet')return callSheet(plays,group);
 if(format==='Player card'){
  return plays.map(p=>{
   const jobs=p.units.flatMap((unit,s)=>unit.filter(v=>v.athlete===position).map(v=>
    '<div class="pp-task"><b>'+esc(positionName(unit,v))+'</b><div>'+join([s?'Defense':'Offense',responsibility(v),v.note])+'</div></div>'));
   return jobs.length?'<div class="pp-entry"><h3>'+join([p.code,p.name,p.formation,p.front])+'</h3>'+jobs.join('')+'</div>':'';
  }).join('');
 }
 if(format==='Position card'){
  const [s,...label]=position.split('|');
  return plays.map(p=>{
   const jobs=p.units[+s].filter(v=>positionName(p.units[+s],v)===label.join('|'));
   return jobs.length?`<div class="pp-entry"><h3>${join([p.code,p.name,p.formation,p.front])}</h3>${jobs.map(v=>'<div class="pp-task"><b>'+esc(positionName(p.units[+s],v))+'</b><div>'+join([responsibility(v),v.note])+'</div></div>').join('')}</div>`:'';
  }).join('')||'No matching positions in these plays.';
 }
 return plays.map((p,i)=>`<div class="pp-install"><h2>${join([p.code,p.name])}</h2>
  <p>${join([p.situation,p.personnel,p.cue])}</p><div class="pp-halves">${diagram(p,0,i)}${diagram(p,1,i)}</div>
  <p>${esc(p.notes)}</p></div>`).join('');
}
export function printBook(team,plays,roster=new Map()){
 const assigned=[...new Set(plays.flatMap(p=>p.units.flat().map(v=>v.athlete).filter(id=>id&&roster.has(id))))];
 const panel=document.createElement('dialog');
 panel.className='pb-studio pb-print';panel.setAttribute('aria-label','Print playbook');
 const positions=[...new Set(plays.flatMap(p=>p.units.flatMap((unit,s)=>unit.map(v=>s+'|'+positionName(unit,v)))))];
 panel.innerHTML=`<div class="pb-bar"><div><small>COACHSENSE / ${esc(team)}</small><strong>Print preview</strong></div><button data-print class="pb-on">Print / PDF</button><button data-exit>Close</button></div>
 <div class="pp-options">
 <label>Format<select name="format"><option>Call sheet</option><option>Install diagrams</option><option>Position card</option>${assigned.length?'<option>Player card</option>':''}</select></label>
 <label>Order<select name="order"><option>Situation</option><option>Call number</option><option>Play name</option></select></label>
 <label hidden>Position<select name="position">${positions.map(k=>`<option value="${esc(k)}">${k[0]==='0'?'Offense':'Defense'} · ${esc(k.slice(2))}</option>`).join('')}</select></label>
 <label hidden>Assigned player<select name="athlete">${assigned.map(id=>'<option value="'+esc(id)+'">'+esc(roster.get(id))+'</option>').join('')}</select></label>
 <label>Heading<input maxlength="65" placeholder="Opponent or week"></label></div>
 <div class="pp-page"></div>`;
 const find=q=>panel.querySelector(q);
 const update=()=>{
  const order=find('[name=order]').value,format=find('[name=format]').value,pos=find('[name=position]');
  const athlete=find('[name=athlete]');
  athlete.parentElement.hidden=format!=='Player card';
  pos.parentElement.hidden=format!=='Position card';
  const sorted=orderPlays(plays,order);
  const title=join(['CoachSense',team,format,format==='Player card'&&athlete.selectedOptions[0]?.textContent,format==='Position card'&&pos.selectedOptions[0].textContent]);
  find('.pp-page').innerHTML='<div class="pp-head"><strong>'+title+'</strong>'+esc(find('input').value)+'</div>'+paper(sorted,format,order==='Situation',format==='Player card'?athlete.value:pos.value);
 };
 const close=()=>{panel.close();panel.remove();};
 panel.oncancel=e=>{e.preventDefault();close();};
 find('[data-exit]').onclick=close;
 find('[data-print]').onclick=()=>window.print();
 panel.onchange=update;find('input').oninput=update;
 document.body.append(panel);update();panel.showModal();return close;
}
