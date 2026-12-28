import {sharedFinal} from './growth.js';
import {applyLinks} from './continuity.js';
import {aggregate,recurringEdges,selectGames} from '../offline-app/dist/season.js';
import {shootingSplits} from '../offline-app/dist/court.js';
import {clean} from '../offline-app/dist/program.js';
import {lockedGame} from './report.js';

export function scheduleKey(games){
 return JSON.stringify(games.filter(g=>g.us!=null).map(g=>[g.id,g.team,g.day,g.opponent,g.site,g.us,g.them,g.revision,g.crew?.version]));
}

export function candidates(games,team,from='',until=''){
 return games.filter(g=>g.team===team&&g.us!=null&&(!from||g.day>=from)&&(!until||g.day<=until))
  .sort((a,b)=>b.day.localeCompare(a.day)||a.id.localeCompare(b.id));
}

// Keep only fields used in the season view. Use schedule corrections for
// results and recorded plays for rates. Never modify a saved game.
export function seasonGame(saved,m){
 const g=lockedGame(saved,m);
 if(typeof g.season!=='string'&&g.season!=null)throw Error('Invalid season label');
 if(g.possessions.some(p=>p.lineup!=null&&!Array.isArray(p.lineup)))throw Error('Invalid lineup');
 const game={
  period:g.period,gameFormat:g.gameFormat,matchId:m.id,revision:saved.revision,linkVersion:saved.links?.version??0,changes:saved.links?.changes??{},
  rosterProgram:g.rosterProgram,id:g.id,team:m.team,opponent:m.opponent,gameDate:m.day,createdAt:String(g.createdAt||''),
  season:(g.season||'').trim(),venue:m.site,league:g.league,status:'completed',
  finalScore:{our:m.us,opponent:m.them},corrected:m.us!==g.finalScore.our||m.them!==g.finalScore.opponent,
  program:clean(g.program),tracking:g.tracking,possessions:g.possessions,technicalFreeThrows:g.technicalFreeThrows,
  trackingGaps:g.trackingGaps,ourRoster:g.ourRoster,opponentRoster:g.opponentRoster
 };
 // Isolate unusable copies before combining them with other games.
 aggregate([game]);
 if(!saved.links)return game;
 return {...applyLinks(game,saved.scope,game.changes),original:game};
}

export async function loadFinals(rows,read,active,progress,readBoard){
 const results=[];
 let done=0;
 for(let i=0;i<rows.length&&active();i+=4){
  const batch=await Promise.all(rows.slice(i,i+4).map(async m=>{
   let saved;
   try{saved=await (m.crew&&readBoard?readBoard:read)(m);}
   catch(error){
    if(error.code==='permission-denied')throw error;
    return {m,reason:'Unavailable · retry online'};
   }
   if(m.crew&&readBoard){
    try{return {m,board:sharedFinal(m,saved)};}
    catch{return {m,reason:'Shared log missing or stale · score only'};}
   }
   if(!saved)return {m,reason:'Score only'};
   try{return {m,game:seasonGame(saved,m)};}
   catch{return {m,reason:'Invalid or unfinished backup'};}
  }));
  if(!active())return;
  results.push(...batch);
  done+=batch.length;
  progress(done);
 }
 if(!active())return;
 const seen=new Set(),games=[],issues=[],boards=new Map();
 for(const {m,game,reason,board} of results){
  if(board){boards.set(m.id,board);continue;}
  if(!game||seen.has(game.id))issues.push([m.day,m.opponent,reason||'Duplicate game']);
  else{
   seen.add(game.id);
   games.push(game);
   if(game.corrected)issues.push([m.day,m.opponent,'Posted score changed · included']);
  }
 }
 games.sort((a,b)=>b.gameDate.localeCompare(a.gameDate)||b.createdAt.localeCompare(a.createdAt));
 return {games,issues,boards};
}

export function selection(all,state){
 const pool=all.filter(g=>g.team===state.team&&g.season===state.season);
 const chosen=selectGames(pool,state);
 const filtered=selectGames(pool,{...state,limit:''}).games;
 return {...chosen,pool,recent:filtered.slice(0,5),prior:filtered.slice(5,10)};
}

const drills={
 'Off turnovers':'Rehearse pressure releases and sprint back on a change of possession.',
 'Second chance':'Run a box-out drill. Finish each stop with a secured rebound.',
 'Free throws':'Review shooting fouls and practice vertical contests without reaching.',
 'Three-pointers':'Review help rotations and closeouts on the perimeter.',
 'Paint · located':'Check rim protection and the first help rotation on drives.',
 'Transition · tagged':'Assign a safety and rehearse getting the ball stopped early.'
};
export function practiceNotes(games){
 return recurringEdges(games).map(edge=>({
  ...edge,action:edge.key==='ahead'?'Identify two successful possessions to repeat in practice.':drills[edge.label]
 }));
}

export function playerWindow(games,player){
 const data=aggregate(games);
 const row=data.players.get(player);
 const [fg,,three,ft]=shootingSplits(data.scorers.get(player)||[]);
 const split=s=>s.total?s.made+'/'+s.total+' · '+s.pct:'—';
 return [row?.points??'—',split(fg),split(three),split(ft),row?row.oreb+row.dreb:'—',row?.to??'—',row?.fouls??'—'];
}
