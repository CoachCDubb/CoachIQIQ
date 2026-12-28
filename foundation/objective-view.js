import {manual,seasonRows} from './objectives.js';

function add(parent,tag,text,cls){
 const el=document.createElement(tag);
 if(text!=null)el.textContent=text;
 if(cls)el.className=cls;
 parent.append(el);return el;
}
const unit=g=>g.metric.endsWith('%')?'%':'';
const target=g=>g.direction+' '+g.target+unit(g);
export function cards(parent,grades,record,final=false){
 const grid=add(parent,'div',null,'objective-grid');
 for(const g of grades){
  const card=add(grid,'div',null,'objective-card');
  card.dataset.mark=g.met==null?'missing':g.met?'met':'miss';
  add(card,'strong',g.label);
  add(card,'div',g.metric+' · '+target(g));
  const status=g.met==null?'No grade':final?(g.met?'Met':'Missed'):(g.met?'At target':'Off target');
  add(card,'b',(g.value==null?'—':g.value+unit(g))+' · '+status);
  if(g.detail)add(card,'small',g.detail);
  if(record&&manual(g)){
   const tools=add(card,'div',null,'device-tools');
   for(const answer of ['Yes','No','N/A'])add(tools,'button',answer).onclick=()=>record(g.key,answer);
  }
 }
}
export function huddle(parent,grades,final,half=false){
 const known=grades.filter(g=>g.met!=null),met=known.filter(g=>g.met);
 add(parent,'h2',(final?'Final execution':half?'Halftime':'Timeout · Game plan')+(known.length?' · '+met.length+' of '+known.length+' graded targets '+(final?'met':'on target'):' · Waiting for data'));
 if(!final)add(parent,'p','Compared with full-game targets. A running count can change before the final.');
 for(const [value,label] of [[false,final?'Review':'Needs attention'],[true,final?'Met':'Keep doing'],[null,'Waiting for data']]){
  const list=grades.filter(g=>g.met===value);
  if(list.length){add(parent,'h3',label);cards(parent,list,null,final);}
 }
}
export function trends(games,p,filter){
 const dialog=add(document.body,'dialog',null,'watch objective-trends');
 const bar=add(dialog,'div',null,'bar');
 add(bar,'button','Close').onclick=()=>dialog.close();
 add(dialog,'h2','Game plan trends');
 const team=add(dialog,'select');team.setAttribute('aria-label','Team');
 for(const name of p.teams)team.add(new Option(name,name));
 if(filter)team.value=filter;
 const season=add(dialog,'select');season.setAttribute('aria-label','Season');
 for(const name of new Set([p.season||'',...games.map(g=>g.crew?.season).filter(s=>typeof s==='string')]))
  season.add(new Option(name||'No season label',name));
 const content=add(dialog,'div');
 function draw(){
  content.replaceChildren();
  const rows=seasonRows(games,team.value,season.value);
  add(content,'p',rows.length?'Shared finals · Most recent first. Matching targets are grouped. Ungraded games are excluded.':'No graded shared games for this team and season.');
  for(const g of rows){
   const panel=add(content,'details'),met=g.results.filter(r=>r.met).length;
   add(panel,'summary',g.label+' · '+met+'/'+g.results.length+' met · '+Math.round(100*met/g.results.length)+'%');
   add(panel,'p',g.metric+' · '+target(g));
   for(const r of g.results)add(panel,'div',r.day+' vs '+r.opponent+' · '+r.value+unit(g)+' · '+(r.met?'Met':'Missed'),'stat-line');
  }
 }
 season.onchange=team.onchange=draw;draw();dialog.onclose=()=>dialog.remove();dialog.showModal();
}
