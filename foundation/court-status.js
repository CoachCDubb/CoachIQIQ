import {canUndoPeriod} from './bench.js';
import {rotation} from './rotation.js';

// Compare against the revision the coach actually saw in the confirmation.
export function periodAllowed(state,entry,undo,expected,current,plan,match){
 if(!match||match.us!=null||match.crew?.version!==plan||expected!==current||
    rotation(state.log).running)return false;
 if(!undo)return entry.period===state.period+1&&entry.period<=30;
 const saved=state.log.find(e=>e.id===entry.id);
 return !!saved&&!saved.void&&saved.kind==='period'&&saved.period===state.period&&canUndoPeriod(state,saved);
}

export function creditLine(team,number){
 const c=number?team.players.get(number):team.total;
 return [
  ['PTS',c?.pts||0],['REB',(c?.oreb||0)+(c?.dreb||0)],['AST',c?.ast||0],
  [number?'PF':'FLS',(c?.foul||0)+(number?0:c?.teamFoul||0)],['TO',c?.to||0]
 ];
}

export function checkVersion(local,hosted,waiting){
 const pattern=/\b(?:LIVE|PILOT) [0-9]+[A-Z]*\b/;
 const installed=local.match(pattern)?.[0],remote=hosted.match(pattern)?.[0];
 if(!installed||!remote)return null;
 return {installed,remote,current:installed===remote&&!waiting};
}
