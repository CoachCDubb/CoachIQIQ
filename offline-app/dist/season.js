import {study,rotation,reboundRows,scoringEdges} from './basketball.js';
import {standards,metrics} from './program.js';
import {court,courtFouls,plottedShots,shootingAttempts,shootingSplits} from './court.js';

export const venues=['Home','Away','Neutral'],leagues=['Conference','Nonconference'];
export const result=g=>g.finalScore.our===g.finalScore.opponent?'Tie':g.finalScore.our>g.finalScore.opponent?'Win':'Loss';
const pct=(n,d)=>d?Math.round(100*n/d)+'%':'—';
const ratio=(n,d)=>d?(n/d).toFixed(2):'—';
const active=g=>g.possessions.filter(p=>!p.voided);
const label=(g,j)=>{
 if(!j)return 'Unassigned';
 const name=g.ourRoster?.find(p=>String(p.jersey)===j)?.name?.trim();
 return '#'+j+(name?' · '+name:'');
};
export function library(games,labels={}){
 const finals=games.filter(g=>g.status==='completed'&&g.finalScore);
 const replaced=new Set(finals.map(g=>g.teamLinkCorrection?.sourceGameId).filter(Boolean));
 return finals.filter(g=>!replaced.has(g.id)).map(g=>{
  const x=labels[g.id]||{};
  return {...g,season:String(x.season??g.season??'').trim(),venue:x.venue??g.venue,league:x.league??g.league,excluded:!!x.excluded};
 }).sort((a,b)=>String(b.gameDate).localeCompare(String(a.gameDate))||String(b.createdAt).localeCompare(String(a.createdAt)));
}
export function selectGames(list,f){
 const matches=list.filter(g=>!g.excluded&&g.team===f.team&&g.season===f.season&&
  (!f.venue||g.venue===f.venue)&&(!f.league||g.league===f.league)&&(!f.opponent||g.opponent===f.opponent)&&(!f.result||result(g)===f.result));
 const n=Number(f.limit)||matches.length;
 return {games:matches.slice(0,n),previous:matches.slice(n,n*2)};
}
export function aggregate(games){
 let off=0,def=0,us=0,them=0,to=0,won=0,lost=0,unknown=0,wins=0,losses=0,gaps=0;
 const goals=new Map(),shots=[],against=[],scorers=new Map(),charts=new Map(),players=new Map();
 for(const g of games){
  const trips=active(g),a=study(trips,'offense'),d=study(trips,'defense');
  off+=a.trips;def+=d.trips;us+=a.points;them+=d.points;to+=a.turnovers;
  won+=d.defensive;lost+=d.rebounds;unknown+=d.unknown;
  if(result(g)==='Win')wins++;
  if(result(g)==='Loss')losses++;
  if(g.trackingGaps?.some(x=>!x.resolved))gaps++;
  for(const r of standards(g)){
   const goal=goals.get(r.k)||{name:metrics[r.k],met:0,missed:0,pending:0};
   goal[r.status==='Pending'?'pending':r.status==='On target'?'met':'missed']++;
   goals.set(r.k,goal);
  }
  function player(who){
   if(!players.has(who))players.set(who,{points:0,oreb:0,dreb:0,fouls:0,to:0});
   if(!scorers.has(who))scorers.set(who,[]);
   return players.get(who);
  }
  for(const row of reboundRows(trips)){
   const x=player(label(g,row.jersey));
   x.oreb+=row.oreb;x.dreb+=row.dreb;
  }
  for(const [j,n] of courtFouls(trips,'offense').rows)player(label(g,j)).fouls+=n;
  for(const p of trips)if(p.teamSide==='offense'){
   const events=p.playEvents||[];
   if(p.turnover)player(label(g,events.find(e=>e.type==='turnoverCommitted')?.jersey)).to++;
   let credited=0;
   for(const e of events){
    const n=e.type==='ftMade'?1:/^made[123]$/.test(e.type)?Number(e.type.at(-1)):0;
    if(n){player(label(g,e.jersey)).points+=n;credited+=n;}
   }
   if(credited<p.points)player('Unassigned').points+=p.points-credited;
  }
  for(const ft of g.technicalFreeThrows||[])if(ft.side==='our'&&ft.made&&!ft.voided)player(label(g,ft.jersey)).points++;
  const line=g.program?.line||'High school';
  if(!charts.has(line))charts.set(line,[]);
  const bucket=charts.get(line);
  for(const side of ['offense','defense']){
   for(const e of shootingAttempts(trips,side,g.technicalFreeThrows)){
    const who=side==='offense'?label(g,String(e.jersey??'')):'';
    const shot={...e,who,side};
    bucket.push(shot);
    if(!who){against.push(shot);continue;}
    shots.push(shot);
    player(who);
    scorers.get(who).push(shot);
   }
  }

 }
 const ties=games.length-wins-losses;
 return {off,def,record:wins+'–'+losses+(ties?'–'+ties:''),attack:ratio(us,off),defense:ratio(them,def),lossRate:pct(to,off),
  boards:unknown?'—':pct(won,won+lost),unknown,gaps,goals:[...goals.values()],shots,against,scorers,charts,players};
}
// Count each category once per game. Require comparable evidence on both sides.
export function recurringEdges(games){
 const totals=new Map();
 for(const g of games){
  const log=active(g);
  if(g.trackingGaps?.some(x=>!x.resolved)||!['offense','defense'].every(side=>log.some(p=>p.teamSide===side)))continue;
  for(const edge of scoringEdges(log,g.technicalFreeThrows)){
   if(!edge.us||!edge.them)continue;
   const row=totals.get(edge.label)||{label:edge.label,ahead:0,behind:0,n:0};
   row.n++;
   if(edge.diff>0)row.ahead++;
   if(edge.diff<0)row.behind++;
   totals.set(edge.label,row);
  }
 }
 return ['ahead','behind'].flatMap(key=>{
  const best=[...totals.values()].filter(x=>x.n>=3&&x[key]*3>=x.n*2).sort((a,b)=>b[key]-a[key])[0];
  return best?[{label:best.label,key,count:best[key],total:best.n}]:[];
 });
}
export function seasonUnits(games){
 // Jersey numbers can be reassigned between games. Group by number and roster name.
 const ids=new Map(),names=[],log=[];
 for(const g of games)for(const p of active(g)){
  const lineup=p.lineup?.map(j=>{
   const name=label(g,String(j));
   if(!ids.has(name)){ids.set(name,String(names.length));names.push(name);}
   return ids.get(name);
  });
  log.push({...p,lineup,gapBefore:true});
 }
 const {units,covered,total}=rotation(log);
 return {covered,total,units:units.map(u=>({...u,name:u.players.map(j=>names[j]).join(' / ')}))};
}

const splitText=s=>s.total?s.pct+' ('+s.made+'/'+s.total+')':'—';
const shooting=shots=>shootingSplits(shots).map(splitText);
export function dashboard(games,previous,state,{esc,table,select}){
 const a=aggregate(games),b=aggregate(previous);
 if(!games.length)return '<section class="surface"><h2>No matching finals</h2><p>Clear filters or check game labels.</p></section>';
 const cards=[['Record',a.record,b.record],['Points scored per possession',a.attack,b.attack],['Points allowed per possession',a.defense,b.defense],['Turnovers',a.lossRate,b.lossRate],['DREB',a.boards,b.boards]];
 const hero='<div class="season-kpis">'+cards.map(([label,value,prior])=>'<article><small>'+label+'</small><strong>'+value+'</strong>'+(previous.length?'<small>Previous '+previous.length+' · '+prior+'</small>':'')+'</article>').join('')+'</div>';
 const note='<p class="field-note">'+games.length+' finals · '+a.off+' offensive and '+a.def+' defensive possessions · '+a.gaps+' games with missing plays. Wins and losses use final scores. Averages use only recorded possessions and shots.'+(a.unknown?' DREB% hidden for '+a.unknown+' missing outcomes.':'')+'</p>';
 const perGame=games.map(g=>({g,data:aggregate([g])}));
 const tabs=['Trends','Shooting','Players','Lineups','Matchups'];
 const nav='<div class="stat-nav">'+tabs.map(t=>'<button data-view="'+t+'" aria-pressed="'+(state.tab===t)+'" class="'+(state.tab===t?'active':'')+'">'+t+'</button>').join('')+'</div>';
 function body(){
  if(state.tab==='Lineups'){
   const r=seasonUnits(games);
   return '<h2>Five-player groups</h2><p>'+r.covered+' of '+r.total+' possessions with all five players recorded. A few plays can change these numbers quickly.</p>'+table(['Lineup','Off / Def trips','+/−','Off PPP','Def PPP','TO%','OREB','DREB'],r.units.map(u=>[u.name,u.off+' / '+u.def,u.margin,ratio(u.scored,u.off),ratio(u.allowed,u.def),pct(u.losses,u.off),u.oreb,u.dreb]));
  }
  if(state.tab==='Shooting'||state.tab==='Players'){
   const players=state.tab==='Players',options=[...a.scorers.keys()].sort((x,y)=>x.localeCompare(y,undefined,{numeric:true}));
   const who=players&&options.includes(state.player)?state.player:'';
   const playerStats=(data,k)=>{
    const x=data.players.get(k);
    return [x?.points??'—',...shooting(data.scorers.get(k)||[]),x?.oreb??'—',x?.dreb??'—',x?.to??'—',x?.fouls??'—'];
   };
   const columns=['Pts','FG','2FG','3FG','FT','OREB','DREB','TO','PF'];
   const rows=players?options.map(k=>[k,...playerStats(a,k),splitText(shootingSplits(b.scorers.get(k)||[])[0])]):
    [['Us',...shooting(a.shots)],['Opponents',...shooting(a.against)]];
   let html='<h2>'+(players?'Player development':'Shot profile')+'</h2>';
   if(players)html+=select('Player','player',options,who,'All players')+ '<p>Tap a player for game-by-game results. Only stats assigned to that player count here. Previous FG compares shooting in the earlier group of games.</p>';
   html+=table(players?['Player',...columns,'Previous FG']:['Team','FG','2FG','3FG','FT'],rows);
   if(who)html+=table(['Date','Opponent',...columns],perGame.map(({g,data})=>[g.gameDate,g.opponent,...playerStats(data,who)]));
   for(const [line,events] of a.charts){
    html+='<h3>'+esc(line)+' arc</h3><div class="season-charts">';
    for(const side of players?['offense']:['offense','defense']){
     const attempts=events.filter(e=>e.side===side&&(!who||who===e.who)&&/^(made|miss)[23]$/.test(e.type)),located=plottedShots(attempts);
     html+='<figure><figcaption>'+esc(side==='offense'?who||state.team:'Opponents')+' · '+located.length+'/'+attempts.length+' located</figcaption>'+court(located,line)+'</figure>';
    }
    html+='</div>';
   }
   return html+'<p>● Made · × Missed. Shooting rates include unlocated attempts. Free throws are separate.</p>';
  }
  const row=(label,list)=>{
   const x=aggregate(list);
   return [label,list.length,x.record,x.attack,x.defense,x.lossRate,x.boards];
  };
  const header=['Group','Games','Record','Points scored per possession','Points allowed per possession','Turnover %','Defensive rebound %'];
  if(state.tab==='Matchups'){
   return '<h2>Opponent history</h2><p>Use the opponent filter above to review previous meetings across all tabs.</p>'+table(header,[...new Set(games.map(g=>g.opponent))].map(name=>row(name,games.filter(g=>g.opponent===name))))+
    table(header,[...venues,...leagues,'Win','Loss','Tie'].map(v=>[v,games.filter(g=>g.venue===v||g.league===v||result(g)===v)]).filter(([,list])=>list.length).map(([v,list])=>row(v,list)));
  }
  const recent=perGame.slice(0,10).reverse();
  const bars=recent.map(({g,data})=>'<div><span>'+esc(g.opponent)+'</span>'+[data.attack,data.defense].map((n,i)=>'<div><i style="width:'+Math.min(100,(Number(n)||0)*40)+'%"></i><b>'+(i?'D ':'O ')+n+'</b></div>').join('')+'</div>');
  const patterns=a.goals.filter(x=>x.met+x.missed>=3&&Math.max(x.met,x.missed)/(x.met+x.missed)>=2/3)
   .map(x=>'<p><strong>'+esc(x.name)+'</strong> · '+(x.met>x.missed?'met':'missed')+' the game target in '+Math.max(x.met,x.missed)+' of '+(x.met+x.missed)+' assessed games.</p>').join('');
  const signals=recurringEdges(games).map(r=>'<p>'+esc(r.label)+' · '+(r.key==='ahead'?'outscored opponents':'trailed opponents')+' in '+r.count+' of '+r.total+' games with points recorded for both sides in this category.</p>').join('');
  return (signals||patterns?'<div class="season-signal"><strong>Recurring patterns</strong>'+signals+patterns+'</div>':'')+'<h2>Efficiency by game</h2><p>Oldest to newest · up to ten games · offense and defense in points per possession</p><div class="ppp-bars">'+bars.join('')+'</div>'+
   '<h3>Program standards</h3>'+(a.goals.length?table(['Goal','Met','Missed','Pending'],a.goals.map(x=>[x.name,x.met,x.missed,x.pending])):'<p>Set targets in Program setup for future games.</p>')+
   '<h3>Game log</h3>'+table(['Date','Opponent','Final','Off PPP','Def PPP','TO%','DREB%'],perGame.map(({g,data})=>[g.gameDate,g.opponent,g.finalScore.our+'–'+g.finalScore.opponent,data.attack,data.defense,data.lossRate,data.boards]));
 }
 const intel=tabs.includes(state.tab)&&state.tab!=='Shooting'?'<div class="si" data-intelligence="'+state.tab+'"></div>':'';
 return hero+note+nav+intel+'<section class="surface season-body">'+body()+'<p class="field-note">Players match by jersey and roster name. Without a name, the jersey alone identifies a player.</p></section>';
}

// Scout only the selected program, team and season. Never combine unidentified
// shooters into a fictitious player or treat a missing location as a miss.
export function meetings(list,target){
 const key=s=>String(s||'').trim().toLowerCase();
 if(!target.season||!key(target.opponent))return [];
 return list.filter(g=>g.id!==target.id&&!g.excluded&&g.status==='completed'&&
  g.season===target.season&&g.team===target.team&&g.trackingProgram===target.trackingProgram&&
  !!g.practice===!!target.practice&&key(g.opponent)===key(target.opponent)&&
  (!target.gameDate||g.gameDate<=target.gameDate));
}
export function scout(games){
 const players=new Map(),spots=[],actions=new Map();
 let unassigned=0,attempts=0;
 for(const g of games){
  const log=active(g);
  for(const e of shootingAttempts(log,'defense',g.technicalFreeThrows)){
   const fg=/^(made|miss)[23]$/.test(e.type);
   if(fg){attempts++;if(e.spot)spots.push(e);}
   const points=e.type==='ftMade'?1:e.type.startsWith('made')?Number(e.type.at(-1)):0;
   if(!e.jersey){unassigned+=points;continue;}
   const name=g.opponentRoster?.find(p=>p.jersey===e.jersey)?.name?.trim();
   const id='#'+e.jersey+(name?' · '+name:'');
   const row=players.get(id)||{id,points:0,shots:[],games:new Set()};
   row.games.add(g.id);row.points+=points;row.shots.push(e);players.set(id,row);
  }
  for(const p of log.filter(x=>x.teamSide==='defense')){
   const tags=new Set();
   if(p.transition)tags.add('Transition');
   if(p.paintTouch)tags.add('Paint touch');
   for(const e of p.playEvents||[]){
    const name=e.type==='customTag'?e.label:({pickRoll:'Pick & roll',postUp:'Post-up',isolation:'Isolation',cut:'Cut',ato:'After timeout',driveKick:'Drive & kick',setPlay:'Set play',putback:'Putback'})[e.type];
    if(name)tags.add(name);
   }
   for(const name of tags){
    const row=actions.get(name)||{name,n:0,points:0};
    row.n++;row.points+=p.points;actions.set(name,row);
   }
  }
 }
 return {attempts,spots,unassigned,players:[...players.values()].sort((a,b)=>b.points-a.points).map(p=>{
  const [all,,three]=shootingSplits(p.shots);
  return [p.id,p.games.size,p.points,all.made+'/'+all.total,three.made+'/'+three.total];
 }),actions:[...actions.values()].sort((a,b)=>b.n-a.n).map(r=>[r.name,r.n,r.points,ratio(r.points,r.n)])};
}

export function formChange(list){
 const clean=list.filter(g=>!g.trackingGaps?.some(x=>!x.resolved)&&['offense','defense'].every(s=>active(g).some(p=>p.teamSide===s)));
 if(clean.length<6)return [];
 const recent=aggregate(clean.slice(0,3)),prior=aggregate(clean.slice(3,6));
 return [['Points scored per possession','attack'],['Points allowed per possession','defense'],['Turnover rate','lossRate'],['Defensive rebound rate','boards']]
  .filter(([,k])=>![recent[k],prior[k]].includes('—')).map(([title,k])=>[title,prior[k],recent[k]]);
}
