import {slots} from './grid-players.js';

// Corrections can change both teams in a single entry. Keep the signed delta
// on its actual period instead of attributing it to a scoring drive.
export function footballCheck(state,box){
 const changes=[];
 for(const h of state.history){
  const prior=state.history[h.index-1]?.scores||[0,0];
  const delta=h.scores.map((n,i)=>n-prior[i]);
  if(delta.some(Boolean))changes.push({index:h.index,q:h.before.q,type:h.type,delta,scores:h.scores});
 }
 const missing=box.missing.filter(({roles,index})=>{
  const h=state.history[index],ours=slots(h.type,h.before.side)[0];
  return roles.some(role=>ours.includes(role));
 });
 const totals=state.quarters.reduce(([a,b],[x,y])=>[a+x,b+y],[0,0]);
 return {changes,missing,balanced:totals.every((n,i)=>n===state.scores[i]),adjusted:changes.some(c=>c.type==='Correction')};
}
