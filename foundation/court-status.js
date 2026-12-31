import {overtime} from './correction.js';
import {canUndoPeriod} from './bench.js';
import {rotation} from './rotation.js';

// Compare against the revision the coach actually saw in the confirmation.
export function periodAllowed(state,entry,undo,expected,current,plan,match){
 if(!match||match.us!=null||match.crew?.version!==plan||expected!==current||
    rotation(state.log).running)return false;
 if(!undo)return entry.period===state.period+1&&entry.period<=30&&(!entry.action||entry.action==='overtime'&&overtime(state,entry.seconds));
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

// Test the exact local mechanism used to persist plays, without touching a game.
export function probeQueue(storage,key){
 try{
  storage.setItem(key,'ok');
  return storage.getItem(key)==='ok';
 }catch{return false;}
 finally{try{storage.removeItem(key);}catch{}}
}

// Intentionally omit matchup, scores, roster, game identifiers and operator details.
export function stationReport({release,plan,revision,pending,status,local,online,tags,checkedAt}){
 return ['CoachSense · Device check',new Date(checkedAt??Date.now()).toISOString(),release,
  'Plan '+plan+' · Revision '+(revision??'unknown'),'Pending entries · '+pending,
  'Network · '+(online?'Online':'Offline'),'Local saving · '+(local?'Passed':'Check storage'),
  'Server · '+status,...(tags?['Board · '+tags.board,'Browser · '+tags.browser,'Display · '+tags.display]:[]),
  'This check covers only one browser. Compare all devices before posting.'].join('\n');
}

// Scope the browser marker to a single matchup. Never export the underlying
// seed, Firestore path, player data, period or points.
export async function comparisonTags(storage,program,game,state,origin=location.origin){
 if(!program||!game||!state||!Number.isInteger(state.period)||state.teams?.length!==2||
    !state.teams.every(t=>Number.isInteger(t.total.pts)))throw Error('Board unavailable');
 const key='coachiq-check-browser';
 if(!storage.getItem(key))storage.setItem(key,crypto.randomUUID());
 const seed=storage.getItem(key);
 if(!seed)throw Error('Storage unavailable');
 async function tag(parts){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(parts)));
  return Array.from(new Uint8Array(bytes,0,16),x=>x.toString(16).padStart(2,'0')).join('');
 }
 const board=await tag([origin,program,game]);
 const browser=await tag([board,seed]);
 const display=await tag([board,state.period,...state.teams.map(t=>t.total.pts)]);
 return {board,browser,display};
}
