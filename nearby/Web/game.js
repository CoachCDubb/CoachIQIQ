import {checkBench} from './bench.js';
import {attach,checkNotes} from './notes.js';
import {owner,seats,checkCrew,jobs,effort,available} from './crew.js';
import {verifySettings,validSpot,shotTimer} from './gameday.js';
import {corrected} from '../../foundation/correction.js';
import {summarize} from '../../foundation/shared-data.js';

export const duties={fg:'Field goals',ft:'Free throws',oreb:'Offensive rebounds',dreb:'Defensive rebounds',foul:'Personal fouls',ast:'Assists',to:'Turnovers',stl:'Steals',blk:'Blocks',...effort};
const number=n=>typeof n==='string'&&/^\d{1,3}$/.test(n);
const unique=f=>Array.isArray(f)&&f.length===5&&new Set(f).size===5&&f.every(number);
const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9-]{1,64}$/.test(id);
export const board=g=>summarize(g.events);
export function create(id,team,opponent,roster,manager){
 if(!validId(id)||![team,opponent].every(n=>typeof n==='string'&&n.trim()&&n.length<=80))throw Error('Enter both teams.');
 if(!Array.isArray(roster)||roster.length>20||!roster.every(number)||new Set(roster).size!==roster.length)throw Error('Use up to 20 different jersey numbers.');
 if(!Array.isArray(manager)||manager.some(k=>!Object.hasOwn(duties,k)))throw Error('Check assignments.');
 return {id,team,opponent,roster,manager,rev:0,period:1,plan:1,line:0,events:[],final:false};
}
export function validate(g){
 create(g.id,g.team,g.opponent,g.roster,g.manager);
 if(!Array.isArray(g.events)||g.events.length>8000||!Number.isSafeInteger(g.rev)||g.rev<0||
    !Number.isInteger(g.period)||g.period<1||g.period>30||!Number.isSafeInteger(g.plan)||!Number.isSafeInteger(g.line)||
    typeof g.final!=='boolean'||g.events.some((e,i)=>!validId(e.id)||e.time!==i+1||![0,1].includes(e.side)||
     !(Object.hasOwn(duties,e.kind)||['period','sub'].includes(e.kind))||
     (e.kind==='sub'&&!unique(e.five))||typeof e.player!=='string'||e.player&&!number(e.player)||
     ![0,1,2,3].includes(e.value)||typeof e.made!=='boolean'))throw Error('Invalid game file.');
 if(g.crew!==undefined){
  checkCrew(g.crew);
  if(g.solo!==!g.crew.seats.length)throw Error('Check iPad count.');
 }
 if(g.effort!==undefined&&g.effort!==true||g.events.some(e=>!available(g,e.kind))||Object.keys(g.crew?.owners||{}).some(k=>!available(g,k)))throw Error('Check game version.');
 checkBench(g);
 checkNotes(g);
 verifySettings(g);
 let period=1;
 const seen=new Set();
 for(const e of g.events){
  if(e.kind==='period')period++;
  if(seen.has(e.id)||e.period!==period||!['lead','manager'].includes(e.by)||typeof e.void!=='boolean'||
     (e.kind==='period'&&e.void)||e.edits!==undefined&&!Array.isArray(e.edits))throw Error('Invalid play history.');
  seen.add(e.id);
  for(const row of [e,...(e.edits||[])]){
   if(![0,1].includes(row.side)||row.player!==''&&!number(row.player)||typeof row.made!=='boolean'||
      (e.kind==='fg'?![2,3].includes(row.value):e.kind==='ft'?row.value!==1:row.value!==0||row.made))throw Error('Check the shot value and player.');
  }
 }
 if(period!==g.period)throw Error('Check the period log.');
 return g;
}
export function repair(g,original,patch){
 const event=g.events.find(e=>e.id===original.id);
 if(g.final||!event||event!==original)throw Error('Play changed. Reopen the log.');
 const updated=corrected(event,patch,'lead');
 if(!updated)throw Error('Select a different team, jersey or result.');
 // Published tactical tags are immutable. Retire a stale value permanently
 // so a second edit cannot revive a voided school record.
 const stale=updated.side!==event.side||(updated.made?updated.value:0)!==(event.made?event.value:0);
 return {...g,rev:g.rev+1,events:g.events.map(e=>e===event?updated:e),
  ...(stale&&g.notes?{notes:g.notes.map(n=>n.play===event.id?{...n,void:true}:n)}:{})};
}
export function request(g,id,play){
 return {game:g.id,id,plan:g.plan,period:g.period,line:g.line,play};
}
export function eventFor(g,req,manager){
 const seat=manager===true?2:manager||1;
 if(!req||req.game!==g.id||!validId(req.id))throw Error('Different game. Rejoin the original host.');
 if(g.final)throw Error('Game is final.');
 if(req.period!==g.period||req.line!==g.line||req.plan!==g.plan)throw Error('Period, five or duties changed. Check with the lead before recording this play.');
 const {technical,kind,side=0,player='',made=false,value=0,five,spot}=req.play||{};
 if(technical!==undefined&&(technical!==true||kind!=='ft'))throw Error('Check technical free throw.');
 if(!available(g,kind))throw Error('This stat needs a new GameDay game.');
 if(spot!==undefined&&(!['fg','spot'].includes(kind)||!validSpot(spot)))throw Error('Choose a spot on the court.');
 if(![0,1].includes(side)||player!==''&&!number(player))throw Error('Check team and jersey.');
 if(seat!==1&&!seats(g).includes(seat)||kind!=='period'&&owner(g,kind)!==seat)throw Error('This stat belongs to the other iPad.');
 if(kind==='spot'){
  if(!validSpot(spot)||!validId(req.play.shot))throw Error('Choose a shot and location.');
  return {kind,shot:req.play.shot,spot:{x:spot.x,y:spot.y}};
 }
 if(kind==='fg'&&spot&&g.crew&&owner(g,'spot')!==seat)throw Error('Another iPad maps shots.');
 if(kind==='sub'){
  if(side||!unique(five))throw Error('Select exactly five players.');
 }else if(kind==='period'&&!manager){
  if(g.period>=30)throw Error('Period limit reached.');
 }else if(!Object.hasOwn(duties,kind))throw Error('This stat belongs to the other iPad.');
 if(typeof made!=='boolean'||(kind==='fg'?![2,3].includes(value):kind==='ft'?value!==1:made||value!==0))throw Error('Invalid stat.');
 return {id:req.id,...(technical?{technical:true}:{}),by:manager?'manager':'lead',...(g.crew?{seat}:{}),kind,side,player,made,value,period:g.period+(kind==='period'?1:0),time:g.events.length+1,void:false,...(spot?{spot:{x:spot.x,y:spot.y}}:{}),...(kind==='sub'?{five:[...five]}:{})};
}
// Only the lead assigns order. The original play ID survives retransmission,
// including when the acknowledgment was lost just before a lineup change.
export function apply(g,req,manager=false){
 if(!req||req.game!==g.id||!validId(req.id))throw Error('Different game.');
 const seat=manager===true?2:manager||1;
 const mapped=g.events.find(e=>e.mapId===req.id);
 if(mapped){
  if(mapped.mapSeat!==seat||mapped.id!==req.play?.shot)throw Error('ID conflict.');
  return g;
 }
 const old=g.events.find(e=>e.id===req.id);
 if(old){
  if(old.seat&&old.seat!==seat||old.by!==(manager?'manager':'lead'))throw Error('ID conflict.');
  return g;
 }
 if(g.events.length>=8000)throw Error('Game full. Export the game.');
 const e=eventFor(g,req,manager);
 // Two different rebound assignments can answer the same prompt before
 // either tablet gets the new board. Only the first answer can resolve it.
 if(req.play.miss!==undefined){
  const last=g.events.findLast(x=>!x.void&&['fg','ft','oreb','dreb','period','to','stl'].includes(x.kind));
  if(!last||last.technical||last.id!==req.play.miss||!['fg','ft'].includes(last.kind)||last.made||
     e.kind!==(last.side===e.side?'oreb':'dreb'))throw Error('This miss is no longer waiting for a rebound. Check the play log.');
 }
 if(e.kind==='spot'){
  const target=g.events.find(x=>x.id===e.shot&&x.kind==='fg'&&!x.void&&!x.spot);
  if(!target)throw Error('Shot already mapped or removed. Check the play log.');
  return {...g,rev:g.rev+1,events:g.events.map(x=>x===target?{...x,spot:e.spot,mapId:req.id,mapSeat:seat}:x)};
 }
 return attach({...g,rev:g.rev+1,period:e.period,...(e.kind==='period'&&g.clock?{clock:shotTimer(g.clock.length)}:{}),line:e.kind==='sub'?g.line+1:g.line,events:[...g.events,e]},e);
}
export function undo(g,id){
 if(g.final)throw Error('Game is final.');
 const target=g.events.find(e=>e.id===id&&!e.void);
 if(!target||target.kind==='period'||target.kind==='sub'&&g.events.filter(e=>!e.void).at(-1)!==target)throw Error('Use Set five to correct the current lineup.');
 return {...g,rev:g.rev+1,line:g.line+(target.kind==='sub'?1:0),events:g.events.map(e=>e===target?{...e,void:true}:e)};
}
export function receiveBoard(local,game){
 validate(game);
 if(local.game&&local.game.id!==game.id)throw Error('Different game. Keep this game open and rejoin the right host.');
 if(local.game?.rev>game.rev)throw Error('Lead has an older save. Compare the two game logs.');
 if(local.game?.rev===game.rev&&JSON.stringify(local.game)!==JSON.stringify(game))throw Error('Same revision, different game logs. Compare both iPads before continuing.');
 // Corrections and undo keep each original ID and position. A restored
 // lead must never silently erase a newer manager log by scoring ahead.
 if(local.game?.events.some((e,i)=>game.events[i]?.id!==e.id||game.events[i].by!==e.by))throw Error('Different play history. Keep both copies and compare the play logs.');
 const known=new Set(game.events.filter(e=>e.by==='manager').map(e=>e.id));
 for(const e of game.events)if(e.mapId)known.add(e.mapId);
 const pending=local.pending.filter(req=>!known.has(req.id));
 return {...local,game,pending,ready:local.ready===game.rev&&!pending.length?game.rev:null};
}
export function canFinish(g,online,ack){
 return !g.final&&(g.solo===true&&g.manager.length===0||online&&ack?.game===g.id&&ack.rev===g.rev&&ack.pending===0&&ack.ready===true);
}
export function ownerChange(g,manager){
 create(g.id,g.team,g.opponent,g.roster,manager);
 if(g.final)throw Error('Game is final.');
 return {...g,solo:false,manager,plan:g.plan+1,rev:g.rev+1};
}

// Validate the entire device record before enabling scoring or school sync.
// Pending requests may legitimately belong to an older lineup or period.
export function readStation(text){
 const s=JSON.parse(text);
 if(!['lead','manager'].includes(s?.role)||!Array.isArray(s.pending))throw Error('Invalid iPad save.');
 if(s.role==='lead'&&(!s.game||s.pending.length)||s.role==='manager'&&s.binding)throw Error('Check this device role.');
 if(s.paused!==undefined){
  if(s.role!=='lead'||!Array.isArray(s.paused))throw Error('Check saved games.');
  const games=new Set([s.game.id]);
  for(const snapshot of s.paused){
   if(snapshot?.role!=='lead'||snapshot.paused!==undefined||games.has(snapshot.game?.id))throw Error('Check saved games.');
   games.add(readStation(JSON.stringify(snapshot)).game.id);
  }
 }
 if(!s.game){
  if(s.game!==null||s.pending.length||s.ready!=null)throw Error('Missing game.');
  return s;
 }
 const g=validate(s.game);
 if(s.binding&&(!['uid','program','fixture'].every(k=>typeof s.binding[k]==='string'&&s.binding[k])||!Array.isArray(s.binding.roster)))throw Error('Missing school details.');
 if(s.published!=null&&(!Number.isSafeInteger(s.published)||s.published>g.rev))throw Error('Check the school revision.');
 if(s.ready!=null&&(s.role!=='manager'||s.ready!==g.rev||s.pending.length))throw Error('Check final status.');
 const seen=new Set(g.events.map(e=>e.id));
 for(const r of s.pending){
  if(!r?.play||r.game!==g.id||!validId(r.id)||seen.has(r.id)||!Object.hasOwn(jobs,r.play.kind)||
   ![r.plan,r.line,r.period].every(Number.isSafeInteger))throw Error('Invalid waiting play.');
  eventFor({...g,crew:{seats:[2],owners:{[r.play.kind]:2}},solo:false,manager:[r.play.kind],period:r.period,plan:r.plan,line:r.line,final:false},r,true);
  seen.add(r.id);
 }
 return s;
}
