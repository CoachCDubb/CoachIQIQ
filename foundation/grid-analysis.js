// All rollups consume the replay ledger. Only scrimmage snaps are counted.
import {rowsFor,summarize} from './grid-intel.js';
import {replay,roles} from './gridiron.js';
import {identity,jersey} from './grid-players.js';

const fields={id:100,name:72,code:10,personnel:32,set:40,concept:40,folder:36};
export function callValid(c,side){
 return !!c&&c.unit===roles[side]&&Number.isSafeInteger(c.version)&&c.version>=0&&
  Object.entries(fields).every(([k,n])=>typeof c[k]==='string'&&c[k].length<=n)&&
  (c.id?c.version>0&&!!c.name.trim():c.version===0&&!c.name&&(!!c.set||!!c.personnel));
}
export function snapshot(id,version,p){
 const defense=p.unit==='Defense';
 const concept=defense?p.scheme:p.concept;
 return {id,version,name:p.name,code:p.code||'',unit:defense?'Defense':'Offense',
  set:defense?p.front:p.formation,personnel:(p.personnel||'').trim(),folder:p.folder||'',
  concept:concept==='Blank'?'':concept};
}
export const callName=c=>c?[c.code,c.name,c.set,c.personnel].filter(Boolean).join(' · '):'';
export function resolveCall(entry,side,calls){
 const c=entry?.call&&calls?.[entry.call];
 return callValid(c,side)?c:null;
}
export function ledger(game,log,calls={},state=replay(log)){
 return rowsFor(log,state).map(r=>{
  const e=log[r.i],call=resolveCall(e,r.side,calls);
  return {...r,game,call,linked:!!e.call,td:r.ball+r.gain===100&&!r.turnover,
   late:r.down>=3,red:r.ball>=80,win:r.side?!r.success:r.success};
 });
}
export function metrics(rows){
 const base=summarize(rows);
 const count=f=>rows.filter(f).length;
 const late=count(r=>r.late),lateWon=count(r=>r.late&&r.win);
 const att=base.passes-base.sacks;
 return {...base,won:count(r=>r.win),td:count(r=>r.td),late,lateWon,att,
  passYards:rows.reduce((n,r)=>n+(r.h.type==='Complete'?r.gain:0),0),
  picks:count(r=>r.h.type==='Interception'),pressures:count(r=>r.pressure),
  linked:count(r=>!!r.call?.id),looks:count(r=>!!r.call),stuffs:count(r=>r.run&&r.gain<=0)};
}
export const dimensions=side=>({
 call:'Play',personnel:'Personnel',set:side?'Front':'Formation',combo:side?'Front + personnel':'Formation + personnel',
 concept:side?'Coverage template':'Concept template',folder:'Folder',down:'Down & distance',area:'Field position',
 type:side?'Opponent result':'Result',backfield:side?'Opponent backfield':'Backfield',direction:'Run direction',
 rush:'Blitz',period:'Quarter',opponent:'Game',
 ...(side?{defender:'Defender'}:{qb:'Quarterback',runner:'Runner',target:'Receiver'})
});
const clean=value=>String(value||'').trim().replace(/\s+/g,' ');
export function personnelName(raw){
 const t=clean(raw);
 return /^\d\d( personnel)?$/i.test(t)?t.slice(0,2)+' personnel':t;
}
export const area=r=>r.ball>=80?'Red zone':r.ball>=50?'Midfield to their 21':r.ball<=10?'Own 1–10':'Own 11–49';
export function gameName(g){return g.day+' · '+g.opponent;}
export function values(r,key,roster){
 const c=r.call||{},s=clean(c.set),p=personnelName(c.personnel);
 const single=(label,id=clean(label).toLowerCase())=>label?[[id,label]]:[];
 if(['runner','qb','target','defender'].includes(key)){
  const keys=key==='defender'?['tackle','assist','sack','split','pick','breakup','hurry','forced','recovery']:[key];
  const players=new Map();
  for(const k of keys){
   const v=r.credit[k];if(!v)continue;
   const id=identity(v),person=roster.get(id);
   players.set(id,'#'+jersey(v)+(person?' '+person:v.includes('@')?' · '+id.slice(-4):' · number only'));
  }
  return [...players];
 }
 switch(key){
  case 'call':return single([c.code,c.name].filter(Boolean).join(' · '),c.id);
  case 'personnel':return single(p);
  case 'set':return single(s);
  case 'combo':return single(p&&s?s+' · '+p:'');
  case 'folder':case 'concept':return single(clean(c[key]));
  case 'type':return single(r.h.type);
  case 'period':return single(r.q<5?'Q'+r.q:'OT'+(r.q-4));
  case 'down':return single(['','1st','2nd','3rd','4th'][r.down]+' & '+r.band);
  case 'area':return single(area(r));
  case 'backfield':return single(r.tags.formation);
  case 'direction':return single(r.run?r.tags.direction:'');
  case 'rush':return single(r.tags.rush);
  case 'opponent':return single(gameName(r.game),r.game.id);
  default:return [];
 }
}
export function breakdown(rows,key,roster=new Map()){
 const groups=new Map();
 let covered=0;
 for(const r of rows){
  const pairs=values(r,key,roster);
  if(pairs.length)covered++;
  for(const [id,label] of pairs){
   if(!groups.has(id))groups.set(id,{id,label,rows:[]});
   groups.get(id).rows.push(r);
  }
 }
 const items=Array.from(groups.values(),g=>({...g,m:metrics(g.rows)}));
 return {covered,items};
}
export function subset(rows,filters,roster){
 return rows.filter(r=>filters.every(({key,id})=>values(r,key,roster).some(([v])=>id===v)));
}
export function trackedFinal(game,board,calls){
 if(!board)return null;
 const state=replay(board.plays);
 if(!board.final||state.scores[0]!==game.us||state.scores[1]!==game.them||board.us!==game.us||board.them!==game.them)
  throw Error('Check the final score');
 return ledger(game,board.plays,calls,state);
}

// Match the same game, situation and other filters. Never include unknown
// calls in the comparison pool or compare a defender to their teammate.
export function comparison(base,filters,roster){
 const pivot=filters.find(f=>f.key==='call')||filters.at(-1);
 if(!pivot||!['call','set','personnel','combo','concept','folder'].includes(pivot.key))return null;
 const peers=subset(base,filters.filter(f=>f!==pivot),roster).filter(r=>{
  const pairs=values(r,pivot.key,roster);
  return pairs.length&&!pairs.some(([id])=>id===pivot.id);
 });
 return peers.length?{key:pivot.key,m:metrics(peers)}:null;
}
