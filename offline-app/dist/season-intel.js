// Inputs are the visible, newest-first finals for one team, season and program.
import {rotation,playerImpact,zones} from './basketball.js';
import {shootingAttempts,shootingSplits,plottedShots} from './court.js';
import {mountAnalytics} from './analytics.js';
import {scout} from './season.js';
import {seasonDesign} from './season-design.js';

const gamesText=n=>n+(n===1?' game':' games');
const ratio=(n,d)=>d?n/d:null;
const sum=(list,f)=>list.reduce((n,r)=>n+f(r),0);
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const signed=n=>n>0?'+'+n:String(n);
const clean=g=>!g.trackingGaps?.some(x=>!x.resolved);
const active=g=>g.possessions.filter(p=>!p.voided);
const margin=g=>g.finalScore.our-g.finalScore.opponent;
const dec=v=>v==null?'—':v.toFixed(2);
const pct=v=>v==null?'—':Math.round(100*v)+'%';
const net=v=>v==null?'—':signed(Math.round(v*100));
const metrics={
 net:['Net / 100',net],attack:['Offense PPP',dec],defense:['Defense PPP',dec],
 rate:['Turnover rate',pct],efg:['Effective FG',pct],oppEfg:['Opponent eFG',pct],
 margin:['Final margin',signed]
};
const shotStats=events=>{
 const [fg,two,three,ft]=shootingSplits(events);
 return {fg,three,ft,efg:ratio(fg.made+.5*three.made,fg.total),points:two.made*2+three.made*3+ft.made};
};
export function performance(games){
 const trips=games.flatMap(active);
 function team(side){
  const log=trips.filter(p=>p.teamSide===side);
  const shots=shootingAttempts(log,side);
  return {...shotStats(shots),n:log.length,ppp:ratio(sum(log,p=>p.points),log.length),
   rate:ratio(log.filter(p=>p.turnover||p.forcedTurnover).length,log.length)};
 }
 const a=team('offense'),b=team('defense');
 return {n:games.length,off:a.n,def:b.n,attack:a.ppp,defense:b.ppp,rate:a.rate,efg:a.efg,oppEfg:b.efg,
  net:a.n&&b.n?a.ppp-b.ppp:null,margin:sum(games,margin)};
}

export function formWindows(games){
 const valid=games.filter(g=>{
  if(!clean(g))return false;
  const log=active(g);
  return ['offense','defense'].every(side=>log.some(p=>p.teamSide===side));
 });
 return {recent:performance(valid.slice(0,3)),prior:performance(valid.slice(3,6)),skipped:games.length-valid.length};
}

function coachRead({recent:a,prior:b}){
 if(a.n<3)return ['Building a baseline',a.n+' of 3 games with trips on both sides and no open gaps. Track each possession to compare form.'];
 if(b.n<3)return ['Last three complete games',a.off+' offensive trips at '+dec(a.attack)+' PPP. Allowed '+dec(a.defense)+' PPP on '+a.def+' trips. '+(3-b.n)+' more complete game'+(b.n===2?'':'s')+' for a comparison.'];
 const attack=a.attack-b.attack,defense=b.defense-a.defense;
 if(a.rate-b.rate>=.04)return ['Pressure release','Turnovers rose from '+pct(b.rate)+' to '+pct(a.rate)+'. Rehearse the first outlet and middle flash against pressure.'];
 if(defense<=-.08&&defense<attack)return ['Finish defensive trips','Allowed '+dec(a.defense)+' PPP, up from '+dec(b.defense)+'. Review opponent shot zones and rehearse the help rotation.'];
 if(attack<=-.08)return ['Review shot creation','Offense fell from '+dec(b.attack)+' to '+dec(a.attack)+' PPP. Compare paint touches and shot selection in the game reports.'];
 return ['Compare the last six','Net rating moved from '+net(b.net)+' to '+net(a.net)+' per 100 trips. Review the groups that played in both stretches.'];
}

// A verified directory link survives jersey changes. Never merge an unlinked
// player with a linked one just because the number or display name matches.
function identity(game,j,program){
 const roster=game.ourRoster||[];
 const matches=roster.filter(r=>String(r.jersey)===j);
 const row=matches.length===1?matches[0]:null;
 const name=row?.name?.trim()||'',id=row?.playerId;
 const linked=program&&game.rosterProgram===program&&typeof id==='string'&&
  /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id)&&roster.filter(r=>r.playerId===id).length===1;
 return {key:linked?'id:'+id:JSON.stringify([j,name]),label:'#'+j+(name?' '+name:''),linked:!!linked};
}
export function development(games,program){
 const people=new Map();
 games.forEach((g,index)=>{
  const log=active(g),shots=shootingAttempts(log,'offense',g.technicalFreeThrows);
  for(const row of playerImpact(log,'offense',g.technicalFreeThrows)){
   const j=row.jersey,person=identity(g,j,program);
   if(!people.has(person.key))people.set(person.key,{...person,rows:[]});
   const attempts=shots.filter(e=>e.jersey===j);
   people.get(person.key).rows.push({index,game:g,jersey:j,attempts,...shotStats(attempts),...row});
  }
 });
 return [...people.values()].map(p=>{
  const sample=rows=>({...shotStats(rows.flatMap(r=>r.attempts)),credits:rows.length,
   assists:sum(rows,r=>r.assist),losses:sum(rows,r=>r.to)});
  return {...p,all:sample(p.rows),recent:sample(p.rows.filter(r=>r.index<3)),prior:sample(p.rows.filter(r=>r.index>=3&&r.index<6))};
 }).sort((a,b)=>b.all.points-a.all.points||a.label.localeCompare(b.label));
}

export function rotations(games,program,group='units'){
 const ids=new Map(),names=[],log=[];
 games.forEach((g,i)=>{
  const players=new Map();
  for(const p of active(g)){
   const lineup=p.lineup?.map(j=>{
    if(!players.has(j))players.set(j,identity(g,String(j),program));
    const who=players.get(j);
    if(!ids.has(who.key)){ids.set(who.key,String(names.length));names.push(who.label);}
    return ids.get(who.key);
   });
   log.push({...p,lineup,gameIndex:i,gapBefore:true});
  }
 });
 const data=rotation(log);
 const rows=data[group].map(r=>({...r,names:r.players.map(id=>names[id])}));
 return {covered:data.covered,total:data.total,rows,log};
}

export function opponentRead(games){
 const log=games.flatMap(active);
 const events=shootingAttempts(log,'defense'),mapped=plottedShots(events);
 const threes=shotStats(events);
 const loc=zones(mapped).sort((a,b)=>b.n-a.n);
 return {games:games.length,...threes,located:mapped.length,zones:loc,
  wins:games.filter(g=>margin(g)>0).length,losses:games.filter(g=>margin(g)<0).length,
  attempts:ratio(threes.three.total,threes.fg.total)};
}

const choose=(key,label,items,value)=>`<label>${label}<select data-intel="${key}">${items.map(([v,name])=>`<option value="${esc(v)}" ${String(v)===String(value)?'selected':''}>${esc(name)}</option>`).join('')}</select></label>`;
const tile=(label,amount,note)=>`<div><small>${label}</small><b>${amount}</b><small>${note}</small></div>`;
const score=g=>esc(g.finalScore.our)+'–'+esc(g.finalScore.opponent);
const title=g=>esc(g.gameDate)+' · '+esc(g.opponent);
const table=(headers,rows)=>'<div class="si-scroll" tabindex="0"><table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const line=s=>s.total?s.made+'/'+s.total:'—';

function trend(games,state){
 const rows=games.slice(0,12).reverse(),key=state.metric;
 const [label,fmt]=metrics[key],series=rows.map(g=>performance([g])[key]);
 const values=series.filter(v=>v!=null);
 const ceiling=Math.max(.01,...values.map(Math.abs));
 const bars=series.map((v,i)=>{
  const split=['net','margin'].includes(key);
  const height=Math.abs(v)/ceiling*(split?46:84);
  const text=v==null?'—':fmt(v);
  return `<button type="button" data-pick="${i}" aria-label="${title(rows[i])} · ${label} ${text}" aria-pressed="${i===state.game}">
  <span class="si-axis ${split?'si-signed':''}"><i style="height:${height}px" class="${v<0?'si-loss':''}"></i></span><b>${text}</b><small>${esc(rows[i].gameDate.slice(5).replace('-','/'))}</small></button>`;
 }).join('');
 const g=rows[state.game],one=performance([g]);
 const form=formWindows(games),[focus,note]=coachRead(form);
 const pairs=['attack','defense','rate','efg'].map(k=>{
  const [name,format]=metrics[k];
  return tile(name,format(form.recent[k]),form.prior.n===3&&form.recent.n===3?'Prior 3 · '+format(form.prior[k]):'Latest '+form.recent.n);
 }).join('');
 return `<div class="si-trend"><div class="si-head"><div><small>FORM · LAST ${rows.length}</small><h3>${esc(g.team)}</h3></div>
 ${choose('metric','Measure',Object.entries(metrics).map(([k,m])=>[k,m[0]]),key)}</div>
 <div class="si-bars">${bars}</div>
 <div class="si-result"><div><small>${title(g)}${clean(g)?'':' · OPEN GAP'}</small><b>${score(g)} · ${dec(one.attack)} scored / ${dec(one.defense)} allowed per trip</b></div>
 <button type="button" data-inspect>Game analytics ›</button></div></div>
 <p>Choose a game to review. Orange bars show negative values. Final margins use posted scores. Rates use recorded trips.</p>
 <div class="si-panel"><small>COACHING FOCUS</small><h3>${focus}</h3>${note}</div>
 <div class="si-tiles">${pairs}</div><p>Latest three vs. preceding three within these filters. Rates combine attempts or trips. ${form.skipped?gamesText(form.skipped)+' skipped for incomplete tracking.':''}</p>`;
}

function progress(games,state,program){
 const people=development(games,program);
 if(!people.length)return '<p>Assign shots or record a lineup to build player comparisons.</p>';
 const p=people[state.person];
 const mapped=plottedShots(p.rows.flatMap(r=>r.attempts));
 const areas=zones(mapped).sort((a,b)=>b.n-a.n);
 const profile=areas.length?'<details class="si-zones"><summary>Shot locations · '+mapped.length+' of '+p.all.fg.total+' mapped</summary>'+
  table(['Zone','FG','Share','Pts / shot'],areas.map(z=>[z.label,z.made+'/'+z.n,z.share,z.pps]))+'</details>':'';
 const recent=p.rows.slice(0,10).reverse();
 const max=Math.max(1,...recent.map(r=>r.points));
 const bars=recent.map(r=>`<div title="${title(r.game)}"><b>${r.points}</b><i style="height:${48*r.points/max}px"></i><small>${esc(r.game.gameDate.slice(5))}</small></div>`).join('');
 return `<div class="si-panel"><small>DEVELOPMENT · LAST SIX TEAM GAMES</small>
 ${choose('person','Player profile',people.map((x,i)=>[i,x.label+(x.linked?' · linked':'')]),state.person)}
 <div class="si-tiles">${[p.recent,p.prior].map((r,i)=>tile(i?'Previous three':'Latest three',pct(r.efg)+' eFG',line(r.fg)+' FG · '+r.points+' pts · '+gamesText(r.credits)+' with data')).join('')}
 ${tile('All selected',p.all.points+' pts',line(p.all.three)+' 3FG · '+line(p.all.ft)+' FT')}${tile('Playmaking',p.all.assists+' AST',p.all.losses+' credited TO')}</div>
 <strong>Credited points · latest ${recent.length}</strong><div class="si-player-bars">${bars}</div>${profile}
 <p>Recorded shots and credits only. A missing game does not imply zero minutes. ${p.linked?'Linked profile follows jersey changes.':'Matched by jersey and roster name when available.'}</p>
 </div>${table(['Opponent','Date','#','PTS','FG','eFG','AST','TO','+/−'],p.rows.map(r=>[esc(r.game.opponent),esc(r.game.gameDate),esc(r.jersey),r.points,line(r.fg),pct(r.efg),r.assist,r.to,r.trips? signed(r.margin):'—']))}`;
}

function combinations(games,state,program){
 const data=rotations(games,program,state.group);
 const eligible=data.rows.filter(r=>r.off>=Number(state.minimum)&&r.def>=Number(state.minimum));
 if(state.order==='net')eligible.sort((a,b)=>(b.net??-Infinity)-(a.net??-Infinity));
 const row=eligible[state.row];
 const controls=choose('group','Compare',[['units','Fives'],['pairs','Pairs'],['individuals','On / off']],state.group)+
  choose('minimum','Each side',[[0,'All samples'],[5,'5+ trips'],[15,'15+ trips'],[30,'30+ trips']],state.minimum)+
  choose('order','Rank by',[['volume','Most trips'],['net','Net rating']],state.order);
 const head=`<div class="si-head">${controls}</div><p>${data.covered} of ${data.total} trips have five players. Net compares scoring and allowed per 100 trips. Small samples can swing quickly.</p>`;
 if(!row)return head+'<p>No group meets this minimum on both sides.</p>';
 const sample=data.log.filter(p=>p.lineup?.length===5&&new Set(p.lineup).size===5&&row.players.every(j=>p.lineup.includes(j)));
 const byGame=games.map((g,i)=>({...g,possessions:sample.filter(p=>p.gameIndex===i)})).filter(g=>g.possessions.length);
 return head+choose('row','Group',eligible.map((r,i)=>[i,r.names.join(' / ')+' · '+net(r.net)]),state.row)+
 `<div class="si-panel"><small>${gamesText(byGame.length).toUpperCase()} · ${row.off} OFF / ${row.def} DEF</small><h3>${row.names.map(esc).join(' · ')}</h3>
 <div class="si-tiles">${tile('Net / 100',net(row.net),'On court')}${tile('Offense',dec(row.offense),'PPP')}${tile('Defense',dec(row.defense),'PPP')}
 ${row.bench?tile('Off court',net(row.bench.net),row.bench.off+' off / '+row.bench.def+' def'):tile('Margin',signed(row.margin),'Points')}</div></div>`+
 table(['Opponent','Date','Off / Def','Off PPP','Def PPP','Net'],byGame.map(g=>{
  const a=performance([g]);return [esc(g.opponent),esc(g.gameDate),a.off+' / '+a.def,dec(a.attack),dec(a.defense),net(a.net)];
 }));
}

function matchups(games,state){
 const names=[...new Set(games.map(g=>g.opponent))];
 const list=games.filter(g=>g.opponent===names[state.rival]);
 const r=opponentRead(list),report=scout(list);
 const scorer=report.players[0],action=report.actions[0];
 const ties=list.length-r.wins-r.losses;
 const record=[r.wins,r.losses,...(ties?[ties]:[])].join('–');
 const watch=scorer?.[2]>0?`<p><strong>Top credited scorer</strong> · ${esc(scorer[0])} · ${scorer[2]} points in ${gamesText(scorer[1])} with credits. Confirm the current jersey before assigning a matchup.</p>`:'';
 const coverage=action?`<p><strong>Most frequent tag</strong> · ${esc(action[0])} · ${action[1]} trips at ${action[3]} PPP.</p>`:'';
 const plan=r.fg.total<15?'Chart more attempts before adjusting coverage.':
  r.attempts>=.4?'Rehearse long closeouts and identify shooters in transition.':
  'Review two-point attempts and check help positioning before changing coverage.';
 return choose('rival','Scout opponent',names.map((name,i)=>[i,name]),state.rival)+
 `<div class="si-panel"><small>LAST MEETING · ${esc(list[0].gameDate)} · ${score(list[0])}</small><h3>${esc(names[state.rival])}</h3>
 <div class="si-tiles">${tile('Our record',record,gamesText(list.length))}${tile('Their eFG',pct(r.efg),line(r.fg)+' FG')}${tile('Three share',pct(r.attempts),line(r.three)+' 3FG')}${tile('Mapped shots',r.located,'of '+r.fg.total+' attempts')}</div>
 <strong>Practice cue</strong> · ${r.three.total} of ${r.fg.total} attempts were threes. ${plan}${watch}${coverage}
 ${r.zones.length?table(['Shot zone','FG','Share','Pts / shot'],r.zones.map(z=>[z.label,z.made+'/'+z.n,z.share,z.pps])):'<p>No located field goals in these meetings.</p>'}
 <p>Zone shares use only located shots. Choose the main opponent filter to narrow every tab.</p></div>`;
}

export function bindSeason(root,games,program){
 if(!root||!games.length)return;
 const state={metric:'net',game:Math.min(12,games.length)-1,person:0,group:'units',minimum:'0',order:'volume',row:0,rival:0};
 const view=root.dataset.intelligence;
 function render(){
  const body={Trends:trend,Players:progress,Lineups:combinations,Matchups:matchups}[view];
  root.innerHTML='<style>'+seasonDesign+'</style>'+body(games,state,program);
  const bar=root.querySelector('[data-pick][aria-pressed=true]');
  if(bar)bar.parentNode.scrollLeft=bar.offsetLeft-bar.parentNode.offsetLeft-(bar.parentNode.clientWidth-bar.clientWidth)/2;
 }
 root.onchange=e=>{
  e.stopPropagation();
  const k=e.target.dataset.intel;
  if(!k)return;
  state[k]=e.target.value;
  if(['group','minimum','order'].includes(k))state.row=0;
  render();
  root.querySelector('[data-intel="'+k+'"]').focus({preventScroll:true});
 };
 root.onclick=e=>{
  const b=e.target.closest('button');
  if(!b)return;
  if(b.hasAttribute('data-pick')){
   state.game=Number(b.dataset.pick);
   render();
   root.querySelector('[data-pick][aria-pressed=true]').focus({preventScroll:true});
  }else if(b.hasAttribute('data-inspect')){
   const g=games.slice(0,12).reverse()[state.game];
   root.innerHTML='<button type="button" data-return>← Season trends</button><div class="si-detail"></div>';
   root.lastElementChild.insertAdjacentHTML('beforebegin','<h3>'+title(g)+' · '+score(g)+'</h3>');
   mountAnalytics(root.lastElementChild,g);
   root.querySelector('[data-return]').focus();
  }else if(b.hasAttribute('data-return')){
   render();
   root.querySelector('[data-inspect]').focus();
  }
 };
 render();
}
