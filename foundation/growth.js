import {trackerShots,boardShots} from './shot-data.js';
import {summarize,counters} from './shared-data.js';
import {validId} from './roster-data.js';
import {reboundRows,playerImpact,creditPlays} from '../offline-app/dist/basketball.js';
import {courtFouls,shootingAttempts,shootingSplits} from '../offline-app/dist/court.js';

const keys=Object.keys(counters());
export const sum=(rows,key)=>rows.reduce((n,r)=>n+r[key],0);
export const divide=(n,d)=>d?n/d:null;
export const totals=rows=>Object.fromEntries(keys.map(k=>[k,sum(rows,k)]));
export function rates(r){
 return {fg:divide(r.fg,r.fga),two:divide(r.fg-r.three,r.fga-r.threes),three:divide(r.three,r.threes),
  ft:divide(r.ft,r.fta),efg:divide(r.fg+.5*r.three,r.fga),ts:divide(r.pts,2*(r.fga+.44*r.fta)),
  mix:divide(r.threes,r.fga),ratio:divide(r.ast,r.to)};
}
function shots([fg,,three,ft]){
 return {...counters(),pts:2*fg.made+three.made+ft.made,fg:fg.made,fga:fg.total,three:three.made,threes:three.total,ft:ft.made,fta:ft.total};
}
function named(roster,j){
 const name=roster?.find(p=>String(p.jersey)===j)?.name?.trim()||'';
 return {key:JSON.stringify([j,name]),label:'#'+j+(name?' '+name:''),linked:false};
}
function single(g,program){
 const log=g.possessions.filter(p=>!p.voided);
 const attempts=['offense','defense'].map(side=>shootingAttempts(log,side,g.technicalFreeThrows));
 const teams=attempts.map(list=>shots(shootingSplits(list)));
 // Team counts include plays recorded without a player. A steal or
 // block belongs to the defending team only when explicitly credited.
 for(const p of log){
  const side=p.teamSide==='offense'?0:1;
  if(p.turnover||p.forcedTurnover)teams[side].to++;
  teams[side].oreb+=p.offensiveRebounds??(p.playEvents||[]).filter(e=>e.type==='offensiveRebound').length;
  for(const e of p.playEvents||[])if(e.rebound==='defensive')teams[1-side].dreb++;
  for(const c of creditPlays(p)){
   const field={assist:'ast',steal:'stl',block:'blk'}[c.kind];
   if(field&&/^\d{1,3}$/.test(c.value))teams[c.side==='offense'?0:1][field]++;
  }
 }
 teams[0].foul=courtFouls(log,'offense').total;
 teams[1].foul=courtFouls(log,'defense').total;
 const people=new Map();
 function ensure(j){
  if(!people.has(j)){
   const roster=g.ourRoster||[],matches=roster.filter(p=>String(p.jersey)===j);
   const person=named(roster,j),id=matches[0]?.playerId;
   if(program&&g.rosterProgram===program&&matches.length===1&&validId(id)&&roster.filter(p=>p.playerId===id).length===1)
    Object.assign(person,{key:'id:'+id,linked:true});
   people.set(j,{...person,jersey:j,...counters()});
  }
  return people.get(j);
 }
 for(const r of playerImpact(log,'offense',g.technicalFreeThrows)){
  Object.assign(ensure(r.jersey),{...shots(shootingSplits(attempts[0].filter(e=>String(e.jersey)===r.jersey))),ast:r.assist,to:r.to,stl:r.steal,blk:r.block});
 }
 for(const {jersey,oreb,dreb} of reboundRows(log))Object.assign(ensure(jersey),{oreb,dreb});
 for(const [j,foul] of courtFouls(log,'offense').rows)if(j)ensure(j).foul=foul;
 return {shots:trackerShots(log),teams,people:[...people.values()],source:'Single tracker',gap:g.trackingGaps?.some(x=>!x.resolved)};
}
export function sharedFinal(match,board){
 if(!board?.events||!Number.isSafeInteger(board.revision)||match.revision!==board.revision)throw Error('Final log unavailable');
 const state=summarize(board.events);
 const people=[...state.teams[0].players].map(([jersey,p])=>({...named(match.crew.roster,jersey),jersey,...p}));
 return {shots:boardShots(state),teams:state.teams.map(t=>t.total),people,source:'Shared iPads'};
}

// Newest first. The schedule owns the result. A board and backup are never added together.
export function combine(rows,games,boards,program){
 const saved=new Map(games.map(g=>[g.matchId,g]));
 return rows.map(m=>{
  const g=saved.get(m.id);
  let detail=m.crew?boards.get(m.id):null;
  if(g&&!m.crew){
   try{detail=single(g,program);}catch{detail=null;}
  }
  const complete=detail&&!detail.gap&&detail.teams[0].pts===m.us&&detail.teams[1].pts===m.them;
  return {day:m.day,opponent:m.opponent,site:m.site,us:m.us,them:m.them,margin:m.us-m.them,
   shots:complete?detail.shots:[],source:detail?.source||'Score only',people:detail?.people||[],teams:complete?detail.teams:null,partial:!!detail&&!complete};
 });
}

export function profiles(rows){
 const players=new Map();
 for(const game of rows)for(const p of game.people){
  if(!keys.some(k=>p[k]>0))continue;
  if(!players.has(p.key))players.set(p.key,{key:p.key,label:p.label,linked:p.linked,rows:[]});
  players.get(p.key).rows.push({...p,margin:game.margin,day:game.day,opponent:game.opponent,partial:game.partial,source:game.source});
 }
 return [...players.values()].sort((a,b)=>a.label.localeCompare(b.label,'en',{numeric:true}));
}
export function snapshot(rows){
 const wins=rows.filter(r=>r.margin>0).length,losses=rows.filter(r=>r.margin<0).length;
 const ties=rows.length-wins-losses;
 const record=wins+'–'+losses+(ties?'–'+ties:'');
 const covered=rows.filter(r=>r.teams);
 const [our,their]=[0,1].map(i=>totals(covered.map(g=>g.teams[i])));
 return {record,scored:divide(sum(rows,'us'),rows.length),allowed:divide(sum(rows,'them'),rows.length),
  margin:divide(sum(rows,'margin'),rows.length),covered:covered.length,our,their};
}
export function runs(rows){
 let n=0,best=0;
 for(const r of rows){n=r.margin>0?n+1:0;best=Math.max(best,n);}
 const result=Math.sign(rows[0].margin);
 const end=rows.findIndex(g=>Math.sign(g.margin)!==result);
 return {best,current:(result>0?'W':result<0?'L':'T')+(end<0?rows.length:end)};
}
export function comparison(rows,n,player){
 const usable=player?rows.filter(r=>!r.partial):rows;
 const groups=[usable.slice(0,n),usable.slice(n,n*2)];
 const samples=groups.map(group=>player?totals(group):snapshot(group));
 const changes=[];
 if(groups[1].length===n){
  const [a,b]=samples;
  // Require credits in both samples before describing a non-shooting change.
  if(player){
   for(const [label,metric] of [['Rebounds',t=>t.oreb+t.dreb],['Assists',t=>t.ast],['Steals + blocks',t=>t.stl+t.blk]]){
    const [recent,prior]=[metric(a),metric(b)];
    if(Math.min(recent,prior)>=n&&Math.abs(recent-prior)>=n)
     changes.push([label,(recent-prior)/n,'per game',prior/n,recent/n]);
   }
  }
  for(const side of player?['player']:['our','their']){
   const [x,y]=samples.map(s=>player?s:s[side]);
   const before=rates(y),after=rates(x);
   for(const [key,attempts,label] of [['two','inside','Two-point shooting'],['three','threes','Three-point shooting'],['ft','fta','Free throws']]){
    const count=r=>attempts==='inside'?r.fga-r.threes:r[attempts];
    if(Math.min(count(x),count(y))<10||(!player&&(a.covered<n||b.covered<n)))continue;
    changes.push([(side==='their'?'Opponent ':'')+label,100*(after[key]-before[key])*(side==='their'?-1:1),'pp',before[key],after[key]]);
   }
  }
 }
 return {groups,samples,changes};
}

// Positive milestones count documented credits. Never infer success from a missing turnover or foul.
export const focuses={pts:'Points',reb:'Rebounds',oreb:'Offensive rebounds',dreb:'Defensive rebounds',
 ast:'Assists',stl:'Steals',blk:'Blocks',three:'Made threes',ft:'Made free throws'};
export function milestone(rows,key,target,n){
 if(!Object.hasOwn(focuses,key)||!Number.isInteger(target)||target<1||target>99)return null;
 const values=rows.filter(r=>!r.partial).map(r=>key==='reb'?r.oreb+r.dreb:r[key]);
 function segment(list){
  return {hits:list.filter(v=>v>=target).length,count:list.length,average:divide(list.reduce((a,b)=>a+b,0),list.length)};
 }
 const end=values.findIndex(v=>v<target);
 return {values,all:segment(values),latest:segment(values.slice(0,n)),prior:segment(values.slice(n,n*2)),streak:end<0?values.length:end};
}

// Point margins in the three mutually exclusive scoring categories add back to the final margin.
export function scoringPatterns(rows){
 const covered=rows.filter(r=>r.teams);
 const categories=[['Two-pointers',r=>2*(r.fg-r.three)],['Three-pointers',r=>3*r.three],['Free throws',r=>r.ft]];
 return categories.map(([label,points])=>{
  const gaps=covered.map(r=>({value:points(r.teams[0])-points(r.teams[1]),margin:r.margin}));
  const avg=list=>divide(sum(list,'value'),list.length);
  return {label,n:gaps.length,average:avg(gaps),wins:avg(gaps.filter(g=>g.margin>0)),losses:avg(gaps.filter(g=>g.margin<0)),
   ahead:gaps.filter(g=>g.value>0).length,behind:gaps.filter(g=>g.value<0).length};
 });
}
