import {escape as esc} from './play-field.js';
import {callName,callValid,resolveCall} from './grid-analysis.js';
import {snaps,roles} from './gridiron.js';
import {formations,fronts} from './play-design.js';

export function callForm(type,side,library,calls,e={},log=[]){
 if(![...snaps,'Fumble lost','Interception'].includes(type)||!library)return '';
 const prior=resolveCall(e,side,calls);
 const options=library.filter(c=>callValid(c,side)).sort((a,b)=>callName(a).localeCompare(callName(b),'en',{numeric:true}));
 const recent=[];
 if(options.length>8){
  const byID=new Map(options.map(c=>[c.id,c]));
  for(let i=log.length-1;i>=0&&recent.length<3;i--){
   const item=byID.get(resolveCall(log[i],side,calls)?.id);
   if(item&&!recent.includes(item))recent.push(item);
  }
 }
 const option=c=>'<option value="'+esc(c.id)+'">'+esc(callName(c))+'</option>';
 const list=recent.length?'<optgroup label="Recent calls">'+recent.map(option).join('')+'</optgroup>'+
  '<optgroup label="Other calls">'+options.filter(c=>!recent.includes(c)).map(option).join('')+'</optgroup>':options.map(option).join('');
 const suggestions=(list,id)=>'<datalist id="'+id+'">'+[...new Set(list.filter(Boolean))].map(t=>'<option value="'+esc(t)+'"></option>').join('')+'</datalist>';
 const names=side?['Base','Nickel','Dime','Goal line']:['10','11','12','21','22','23'];
 return `<div class="ga-call">
 <label>${roles[side]} · Playbook (optional)<select name="gaPlay">
 ${e.call?'<option value="keep">Keep · '+esc(callName(prior)||'Existing link')+'</option>':''}
 <option value="">${e.call?'Remove link':'No play selected'}</option>
 ${list}</select></label>
 <details><summary>${side?'Front':'Formation'} &amp; personnel</summary>
 <label>${side?'Our front':'Our formation'}<input maxlength="40" name="gaSet" autocomplete="off" list="ga-sets"></label>
 <label>Our personnel<input maxlength="32" name="gaGroup" autocomplete="off" list="ga-groups"></label>
 ${suggestions([...options.map(c=>c.set),...Object.keys(side?fronts:formations)],'ga-sets')}
 ${suggestions([...options.map(c=>c.personnel),...names],'ga-groups')}
 <small>Adjust for this snap only. You can also enter these without selecting a play.</small></details></div>`;
}
export function bindCall(d,side,library,calls,e={}){
 const form=d.querySelector('form').elements;
 if(!form.gaPlay)return ()=>({link:e.call});
 const prior=resolveCall(e,side,calls);
 // Freeze these choices while the sheet is open, even if a coach edits the play.
 const initial=library.slice();
 const choice=()=>form.gaPlay.value==='keep'?prior:initial.find(c=>c.id===form.gaPlay.value);
 function fill(){
  const c=choice();
  form.gaSet.value=c?.set||'';form.gaGroup.value=c?.personnel||'';
  form.gaSet.disabled=form.gaGroup.disabled=form.gaPlay.value==='keep'&&!prior;
 }
 form.gaPlay.onchange=fill;fill();
 return ()=>{
  const c=choice(),set=form.gaSet.value.trim(),personnel=form.gaGroup.value.trim();
  if(form.gaPlay.value==='keep'&&(!c||c.set===set&&c.personnel===personnel))return {link:e.call};
  if(!c?.id&&!set&&!personnel)return {};
  const value={id:'',version:0,name:'',concept:'',folder:'',code:'',unit:roles[side],...c,set,personnel};
  if(!callValid(value,side))throw Error('Choose the play again.');
  return {link:crypto.randomUUID(),value};
 };
}
