export const labels=['Transition','Cut','Drive & kick','Set play','ATO','Putback','Pick & roll','Post-up','Isolation','Right-hand drive'];
export const outcome=e=>!e.technical&&['fg','ft','to'].includes(e.kind);
const validLabel=v=>typeof v==='string'&&!!v.trim()&&v.length<=40&&!/[\x00-\x1f]/.test(v);
export function checkNotes(g){
 const ids=new Set(),index=new Map(g.events.map(e=>[e.id,e]));
 if(g.pendingTags&&(!Array.isArray(g.pendingTags)||g.pendingTags.length>6||g.pendingTags.some(t=>!validLabel(t.label)||![0,1].includes(t.side)||!/^[a-f0-9]{32}$/.test(t.id))))throw Error('Check pending tags.');
 if(g.notes===undefined)return;
 if(!Array.isArray(g.notes)||g.notes.length>4000)throw Error('Check coaching log.');
 for(const n of g.notes){
  const e=index.get(n.play);
  if(!/^[a-f0-9]{32}$/.test(n.id)||ids.has(n.id)||!Number.isInteger(n.at)||n.at<0||n.at>g.events.length||!Number.isInteger(n.period)||n.period<1||n.period>g.period||
    (n.kind==='tag'?(!e||n.at!==e.time||n.period!==e.period||!outcome(e)||!validLabel(n.label)||![0,1].includes(n.side)||!Number.isInteger(n.points)||n.points<0||n.points>3):
     n.kind==='grade'?(!Number.isInteger(n.index)||n.index<0||n.index>11||!['Yes','No','N/A'].includes(n.answer)):n.kind!=='timeout'))throw Error('Check coaching log.');
  ids.add(n.id);
 }
}
export function tag(e,label,id){
 return {kind:'tag',play:e.id,id,label,period:e.period,at:e.time,side:e.side,points:e.made?e.value:0};
}
export function activeTag(n,e){
 return !n.void&&e&&!e.void&&n.side===e.side&&n.points===(e.made?e.value:0);
}
export function attach(g,event){
 if(event.technical||!g.pendingTags?.length)return g;
 if(event.kind==='period')return {...g,pendingTags:[]};
 if(!outcome(event))return g;
 const notes=g.pendingTags.filter(t=>t.side===event.side).map(t=>tag(event,t.label,t.id));
 return {...g,pendingTags:[],notes:[...g.notes||[],...notes]};
}
