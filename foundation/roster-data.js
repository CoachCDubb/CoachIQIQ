import {doc,getDocFromServer,runTransaction} from 'firebase/firestore';
import {aggregate} from '../offline-app/dist/season.js';
import {shootingSplits} from '../offline-app/dist/court.js';

export const statuses=['Active','Inactive','Graduated'];
export const positions=['Unspecified','Guard','Wing','Forward','Center','Guard / Forward','Forward / Center'];
export const assignments=p=>[{team:p.team,jersey:p.jersey},...(p.extra||[])];
const ref=(db,program)=>doc(db,'programs',program,'directory','players');
export const validId=id=>typeof id==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id);

export function validateDirectory(data,teams){
 if(!Number.isSafeInteger(data.version)||data.version<0||!Array.isArray(data.players)||data.players.length>500)
  throw Error('Check the roster version and 500-player program limit.');
 const ids=new Set(),shirts=new Set(),counts=new Map();
 for(const p of data.players){
  if(!validId(p.id)||ids.has(p.id))throw Error('Invalid or duplicate player ID.');
  ids.add(p.id);
  if(typeof p.name!=='string'||!p.name.trim()||p.name.length>80||/[\r\n\t]/.test(p.name))throw Error('Enter a name on one line.');
  if(!teams.includes(p.team)||!statuses.includes(p.status)||!positions.includes(p.position))throw Error('Check team, position and status.');
  if(typeof p.year!=='string'||(p.year&&!/^20\d{2}$/.test(p.year)))throw Error('Use a four-digit graduation year.');
  if(p.extra!==undefined&&!Array.isArray(p.extra))throw Error('Invalid additional teams.');
  const assigned=new Set();
  for(const {team,jersey} of assignments(p)){
   if(!teams.includes(team)||assigned.has(team))throw Error('Choose each team only once for '+p.name+'.');
   assigned.add(team);
   if(typeof jersey!=='string'||!/^\d{1,3}$/.test(jersey))throw Error('Enter a jersey with 1–3 digits for '+p.name+'.');
   if(p.status!=='Active')continue;
   const key=JSON.stringify([team,jersey]);
   if(shirts.has(key))throw Error('Jersey #'+jersey+' is already active on '+team+'.');
   shirts.add(key);
   counts.set(team,(counts.get(team)||0)+1);
   if(counts.get(team)>20)throw Error('GameDay supports 20 active players per team. Move a player to Inactive first.');
  }
 }
 return data;
}
export async function readDirectory(db,program,teams){
 const snap=await getDocFromServer(ref(db,program));
 return validateDirectory(snap.data()??{version:0,players:[]},teams);
}
export async function saveDirectory(db,program,teams,version,players){
 const next=validateDirectory({version:version+1,players},teams);
 await runTransaction(db,async tx=>{
  const path=ref(db,program);
  const current=(await tx.get(path)).data();
  if((current?.version??0)!==version)throw Error('Roster changed on another device. Close and reopen Players before editing.');
  tx.set(path,next);
 });
 return next;
}
export function lineup(players,team){
 return players.filter(p=>p.status==='Active')
  .flatMap(p=>assignments(p).filter(a=>a.team===team).map(a=>({...p,jersey:a.jersey})))
  .sort((a,b)=>Number(a.jersey)-Number(b.jersey)||a.jersey.localeCompare(b.jersey))
  .map(({id,jersey,name})=>({playerId:id,jersey,name}));
}

// Bind only once, before the first local save. A manual substitution must
// never inherit another athlete's career just by wearing the same number.
export function linkPlayers(game,match,players){
 if(game.team!==match.team||game.gameDate!==match.day||game.opponent!==match.opponent||game.practice)return;
 game.rosterProgram=match.program;
 for(const row of game.ourRoster){
  const found=players.find(p=>p.jersey===row.jersey&&p.name===row.name);
  if(found)row.playerId=found.playerId;
 }
}

// Resolve credits within one frozen roster at a time, then combine by ID.
// Ambiguous rows from imported files cannot be assigned safely.
export function linkedPlayers(games,program){
 const players=new Map();
 for(const g of games){
  if(!program||g.rosterProgram!==program)continue;
  let stats;
  for(const {playerId:id,jersey,name} of g.ourRoster){
   if(!validId(id)||typeof name!=='string'||g.ourRoster.filter(p=>p.playerId===id).length!==1)continue;
   if(g.ourRoster.filter(p=>String(p.jersey)===String(jersey)).length!==1)continue;
   stats??=aggregate([g]);
   const label='#'+jersey+' · '+name.trim();
   if(!players.has(id))players.set(id,[]);
   players.get(id).push({day:g.gameDate,season:g.season,team:g.team,opponent:g.opponent,jersey,name,
    gaps:g.trackingGaps?.some(x=>!x.resolved),totals:stats.players.get(label),
    shots:stats.scorers.get(label)||[],line:g.program.line});
  }
 }
 return players;
}

export function career(games,program,id){
 return linkedPlayers(games,program).get(id)||[];
}

export function summary(rows){
 const credits=rows.filter(r=>r.totals);
 const sum=k=>credits.reduce((n,r)=>n+r.totals[k],0);
 const shots=rows.flatMap(r=>r.shots);
 const splits=shootingSplits(shots).map(s=>s.total?s.made+'/'+s.total+' · '+s.pct:'—');
 return [rows.length,credits.length,...(credits.length?[sum('points'),...splits,sum('oreb'),sum('dreb'),sum('to'),sum('fouls')]:Array(9).fill('—'))];
}
