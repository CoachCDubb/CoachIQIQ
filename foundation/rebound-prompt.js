// The shared scorebook is newest first. Ignore location and player credits,
// but never resurrect a miss after another shot or change of possession.
export function reboundRequest(state,can,ignored){
 if(!state)return null;
 const shot=state.log.find(e=>!e.void&&['fg','ft','oreb','dreb','period','to','stl'].includes(e.kind));
 if(!shot||shot.made||shot.period!==state.period||shot.id===ignored||!['fg','ft'].includes(shot.kind))return null;
 const choices=[0,1].map(side=>({side,kind:side===shot.side?'oreb':'dreb'})).filter(x=>can(x.kind));
 return choices.length?{shot,choices}:null;
}
export function reboundPanel({root,request,names,five,button,add,record,skip}){
 const {shot,choices}=request;
 const box=add(root,'div',null,'rebound-panel');
 box.setAttribute('aria-label','Rebound after a miss');
 add(box,'strong',shot.kind==='ft'?'Last free throw? Who rebounded?':'Who got the rebound?');
 add(box,'span',names[shot.side]+(shot.player?' #'+shot.player:'')+' missed'+(shot.kind==='ft'?' · Ignore if another free throw follows.':' a '+shot.value+'-pointer.'));
 const actions=add(box,'div');
 for(const c of choices){
  button(actions,names[c.side]+' · '+(c.kind==='oreb'?'Offensive':'Defensive'),()=>record(c,''));
 }
 button(actions,'Skip',skip);
 const ours=choices.find(c=>!c.side);
 if(ours&&five.size===5){
  const jerseys=add(box,'div');
  for(const player of five)button(jerseys,'Rebound #'+player,()=>record(ours,player));
 }
 return box;
}
