// An edit stays on the original event. The ID anchors the shot location and
// the timestamp anchors lineup, run and period calculations.
export function editable(e){
 return !e.void&&['fg','ft','foul','oreb','dreb','stl','blk','ast','to','deflection','charge','loose','paint'].includes(e.kind);
}
export function corrected(e,patch,editor){
 const {player,side}=patch;
 if(!editable(e)||![0,1].includes(side)||typeof player!=='string'||!/^\d{0,3}$/.test(player))return null;
 const next={...e,side,player};
 if(e.kind==='fg'||e.kind==='ft'){
  if(typeof patch.made!=='boolean'||!(e.kind==='fg'?[2,3]:[1]).includes(patch.value))return null;
  next.value=patch.value;next.made=patch.made;
 }
 if(['side','player','made','value'].every(k=>next[k]===e[k]))return null;
 const before={editor,side:e.side,player:e.player,value:e.value??0,made:e.made??false};
 next.edits=[...(e.edits||[]),before];
 return next;
}
export function overtime(state,seconds){
 return state.period>=2&&state.period<30&&state.teams[0].total.pts===state.teams[1].total.pts&&[240,300].includes(seconds);
}
export function periodName(state){
 const periods=state.log.filter(e=>!e.void&&e.kind==='period'&&e.action==='overtime');
 return periods.some(e=>e.period===state.period)?'OT '+periods.length:'PERIOD '+state.period;
}
