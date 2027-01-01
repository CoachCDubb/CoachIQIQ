import {parseNumbers,segments} from './bench.js';
import {ball} from './gameday.js';
import {tracker} from './possessions.js';

export function courtsideTools({add,row,button,field,sheet,change,go,enter}){
 function controls(root,g){
  const bar=row(root);
  button(bar,'Opponent jerseys',()=>{
   const d=sheet(g.opponent+' · Opponent jerseys');
   add(d,'p','Separate numbers with spaces. Keep 0 and 00 separate. These numbers appear on all connected iPads. Players with stats stay available.');
   const input=field(d,'Up to 20 jerseys',(g.visitors||[]).join(' '));
   const error=add(d,'p');error.setAttribute('role','alert');
   button(row(d),'Save jerseys',async()=>{
    let visitors;
    try{visitors=parseNumbers(input.value);}catch(e){error.textContent=e.message;return;}
    d.close();await change(g,{visitors});
   },'primary');
   button(row(d),'Cancel',()=>d.close());
  });
  const side=ball(g).side;
  const toggle=button(bar,'Auto-switch sides · '+(g.manualSide==null?'On':'Off'),async()=>{
   root.close();
   await change(g,{manualSide:g.manualSide==null?side:null,ball:{key:ball(g).key,side}});
  });
  toggle.disabled=side==null;
  add(root,'small',side==null?'Choose Offense or Defense before changing automatic switching.':'Turn off automatic switching to use Switch sides after each change of possession.');
 }
 function mark(g,kind){
  const gap=kind==='gap',d=sheet(gap?'Mark a tracking gap':'Mark coaching adjustment');
  add(d,'p',gap?'Flag missing action without guessing the score. Review the official book before finishing.':'Compare points before and after a change. The next adjustment ends this comparison.');
  add(d,'small','Visible to this iPad crew and in shared game reports. Keep names and private notes out.');
  const note=field(d,gap?'What do you need to check?':'What changed?');note.maxLength=60;
  button(row(d),'Save marker',async()=>{
   d.close();
   const marks=g.marks||[];
   if(marks.length>=200)throw Error('Marker limit reached.');
   if(!gap&&marks.some(m=>m.kind===kind&&m.at===g.events.length))throw Error('An adjustment is already marked here.');
   await change(g,{marks:[...marks,{kind,at:g.events.length,period:g.period,label:note.value.trim()}]});
  },'primary');
  button(row(d),'Cancel',()=>d.close());
 }
 function catchUp(root,g){
  button(root,'Missed something?',()=>{
   const d=sheet('Check the scorebook');
   add(d,'p','If the play is already counted, correct it in the log. Adding it again changes the totals.');
   button(row(d),'Add a missed stat · Current period',()=>{d.close();return enter();});
   for(const [label,key] of [['Assign missing jerseys','No jersey'],['Map missing shots','Unmapped'],['Correct a play','All plays']])
    button(row(d),label,()=>{d.close();go(key);});
   button(row(d),'Mark a tracking gap',()=>mark(g,'gap'));
   button(row(d),'Back to entry',()=>d.close());
  });
 }
 function review(root,g,lead){
  const box=add(root,'details',null,'splits35');
  add(box,'summary','Possessions & adjustments');
  if(lead&&!g.final)button(row(box),'Mark coaching adjustment',()=>mark(g,'adjustment'));
  add(box,'small','Points shown in team order, '+g.team+' then '+g.opponent+'. Comparisons run between adjustments.');
  for(const m of g.marks||[]){
   const item=add(box,'div',null,'record38');
   add(item,'strong','P'+m.period+' · '+(m.kind==='gap'?'Tracking gap':'Adjustment')+(m.label?' · '+m.label:''));
   if(m.kind==='adjustment')add(item,'p',segments(g,m));
   if(lead&&!g.final)button(row(item),m.kind==='gap'?'Resolve gap':'Remove marker',()=>change(g,{marks:g.marks.filter(x=>x!==m)}));
  }
  const trips=tracker(g).possessions;
  add(box,'p','Estimated from recorded plays. Offensive rebounds continue the same possession. Technical free throws are separate.');
  for(const [i,name] of [g.team,g.opponent].entries()){
   const group=trips.filter(p=>p.side===i);
   const pts=group.reduce((s,p)=>s+p.points,0);
   add(box,'strong',name+' · '+group.length+' possessions'+(group.length?' · '+(pts/group.length).toFixed(2)+' points per possession':''));
   const tags=new Set(group.flatMap(p=>p.situations));
   for(const label of tags){
    const sample=group.filter(p=>p.situations.includes(label));
    add(box,'p',label+' · Scored on '+sample.filter(p=>p.points).length+' of '+sample.length+' · '+sample.reduce((sum,p)=>sum+p.points,0)+' points');
   }
  }
  const history=add(box,'details');
  add(history,'summary','Possession history');
  history.ontoggle=()=>{
   if(!history.open||history.childElementCount>1)return;
   for(const p of trips.reverse())add(history,'p',['P'+p.period,p.side?g.opponent:g.team,p.turnover||p.forcedTurnover?'Turnover':p.points+' pts',...p.situations].join(' · '));
  };
 }
 return {controls,catchUp,review};
}
