// Read-only possession analysis, shared by courtside and the saved Firebase report.
import {rotation,playerImpact,zones} from './basketball.js';
import {shootingAttempts,shootingSplits,plottedShots,court} from './court.js';
import {activeLog} from './model.js';
import {analyticsStyle} from './analytics-style.js';

const sides=['offense','defense'];
const total=rows=>rows.reduce((n,p)=>n+p.points,0);
const lost=p=>p.turnover||p.forcedTurnover;
const sign=n=>n>0?'+'+n:String(n);
const rate=(n,d)=>d?n/d:null;
const decimal=n=>n==null?'—':n.toFixed(2);
const percent=n=>n==null?'—':Math.round(n*100)+'%';
const fgLine=s=>s.made+'/'+s.total;
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const period=(g,n)=>{
 const halves=g.gameFormat==='Halves',reg=halves?2:4;
 return n>reg?'OT'+(n-reg):(halves?'H':'Q')+n;
};
function shooting(events){
 const [fg,two,three,ft]=shootingSplits(events);
 const pts=two.made*2+three.made*3+ft.made;
 return {fg,two,three,ft,pts,fgCount:fg.total,efg:rate(fg.made+three.made*.5,fg.total),ts:rate(pts,2*(fg.total+.44*ft.total))};
}

function profile(log,side){
 const trips=log.filter(p=>p.teamSide===side);
 const events=shootingAttempts(trips,side);
 const shots=shooting(events);
 const decisions=events.filter(e=>/^miss[23]$/.test(e.type)&&['offensive','defensive'].includes(e.rebound));
 const recovered=decisions.filter(e=>e.rebound==='offensive').length;
 const points=total(trips),n=trips.length,losses=trips.filter(lost).length;

 // A score off a turnover requires the very next tracked trip, with no break.
 const after=log.filter((p,i)=>{
  const prev=log[i-1];
  return p.teamSide===side&&prev&&prev.teamSide!==side&&lost(prev)&&
   prev.period===p.period&&!prev.gapAfter&&!p.gapBefore;
 });
 return {...shots,n,points,losses,ppp:rate(points,n),to:rate(losses,n),
  empty:trips.filter(p=>!p.points).length,orb:rate(recovered,decisions.length),boards:decisions.length,
  ftr:rate(shots.ft.total,shots.fg.total),after:total(after),located:plottedShots(events).length};
}

export function analyze(game,scope='all',pending=false){
 const saved=pending?game.possessions.slice(0,-1):game.possessions;
 const all=activeLog({...game,possessions:saved});
 let log=all;
 if(scope==='last'){
  const start=all.reduce((i,p,k)=>p.gapBefore?k:i,0);
  log=all.at(-1)?.gapAfter?[]:all.slice(start).slice(-10);
 }else if(scope!=='all')log=all.filter(p=>p.period===Number(scope));
 const teams=sides.map(side=>profile(log,side));
 const margins=[0],windows=[];
 let start=0;
 log.forEach((p,i)=>{
  const prev=log[i-1];
  if(i&& (p.gapBefore||prev.gapAfter||p.period!==prev.period))start=i;
  margins.push(margins[i]+(p.teamSide==='offense'?p.points:-p.points));
  if(i-start>=5)windows.push({start:i-5,margin:margins[i+1]-margins[i-5]});
 });
 windows.sort((a,b)=>b.margin-a.margin);
 const swings=[windows[0]?.margin>0?windows[0]:null,windows.at(-1)?.margin<0?windows.at(-1):null].filter(Boolean);
 const gaps=game.trackingGaps?.filter(g=>!g.resolved).length||0;
 return {log,teams,margins,swings,gaps,rotation:rotation(log)};
}

export function players(log,side){
 const events=shootingAttempts(log,side);
 const rows=playerImpact(log,side);
 if(events.some(e=>!e.jersey))rows.push({jersey:''});
 return rows.map(r=>({...r,...shooting(events.filter(e=>(e.jersey||'')===r.jersey))}))
  .sort((a,b)=>b.pts-a.pts||b.fg.total-a.fg.total);
}

function chart({log,margins}){
 const ceiling=Math.max(3,...margins.map(Math.abs));
 const x=i=>12+616*i/log.length,y=m=>78-62*m/ceiling;
 const dots=margins.map((m,i)=>[x(i),y(m)]);
 const breaks=log.map((p,i)=>p.gapBefore?'<path d="M'+x(i)+' 8V148" stroke="#ffc486" stroke-dasharray="3 3"/>':
  i&&p.period!==log[i-1].period?'<path d="M'+x(i)+' 8V148" stroke="#ffffff30"/>':'').join('');
 return `<svg viewBox="0 0 640 156" role="img" aria-label="Recorded point differential from zero. Highest ${Math.max(...margins)}, lowest ${Math.min(...margins)}">
 <path d="M12 78H628" stroke="#fff6" stroke-dasharray="6 6"/>${breaks}
 <path d="M${dots.join(' L')} V78 H12 Z" fill="#74efc31a"/>
 <path d="M${dots.join(' L')}" stroke="#83f4c5" stroke-width="3" stroke-linejoin="round" fill="none"/>
 <circle cx="628" cy="${dots.at(-1)[1]}" r="6" stroke="#132a43" stroke-width="2" fill="#ffc486"/></svg>`;
}

const btn=(key,value,label,active=false)=>`<button type="button" data-gd="${key}" data-value="${escape(value)}" aria-pressed="${active}">${label}</button>`;
const select=(label,key,options,value)=>`<label>${label}<select data-gd="${key}">${options.map(([v,name])=>`<option value="${escape(v)}" ${v===value?'selected':''}>${escape(name)}</option>`).join('')}</select></label>`;
const card=(label,value,note='')=>`<div><small>${label}</small><b>${value}</b>${note}</div>`;
const nameFor=(roster,j)=>j?'#'+j+' '+(roster?.find(p=>p.jersey===j)?.name||''):'Unassigned';
const grid=(head,rows)=>`<div class="gd-table"><table><thead><tr>${head.map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;
function tape(game,log){
 return log.map(p=>{
  const plays=(p.playEvents||[]).filter(e=>/^(made[23]|miss[23]|ftMade|ftMiss)$/.test(e.type));
  const text=plays.map(e=>(e.jersey?'#'+escape(e.jersey)+' ':'')+({ftMade:'FT ✓',ftMiss:'FT ×'}[e.type]||((e.type.startsWith('made')?'Made ':'Missed ')+e.type.at(-1)))).join(' · ');
  return `<div class="gd-trip"><small>${period(game,p.period)} · ${escape(p.sequence)}</small><strong>${escape(p.teamSide==='offense'?game.team:game.opponent)}</strong><span>${text}${lost(p)?' Turnover':''}</span><b>${p.points} pts</b></div>`;
 }).join('');
}
function focus([a,b]){
 if(a.n<5||b.n<5)return ['Early sample','Record five trips per team to unlock a coaching focus.'];
 if(a.losses>=3&&a.to>=.2)return ['Protect the first pass',`${a.losses} turnovers in ${a.n} trips. Review the outlets and rehearse pressure releases. Opponents scored ${b.after} points on the next recorded trips in the same period.`];
 if(b.boards>=5&&b.orb>=.35)return ['Finish the stop',`They recovered ${percent(b.orb)} of ${b.boards} decided field-goal misses. Review box-outs and assign the weak-side rebounder.`];
 if(b.three.total>=6&&b.three.made/b.three.total>=.4)return ['Review the closeouts',`They made ${fgLine(b.three)} from three. Check the shot map for repeat looks and rehearse the help rotation.`];
 if(a.fg.total>=8&&a.efg<.45)return ['Review shot selection',`Effective FG was ${percent(a.efg)} on ${a.fg.total} attempts. Compare rim chances and perimeter looks in Shots.`];
 return ['Study the possession battle',`${a.empty} empty trips for us, ${b.empty} for them. Compare the first action on scoring and empty trips before changing the game plan.`];
}

function bindTimeline(root,g,data){
 const slider=root.querySelector('.gd-scrub input');
 if(!slider)return;
 const log=data.log,svg=root.querySelector('.gd-hero svg');
 const scores=[[0,0]];
 for(const p of log){
  const pair=scores.at(-1).slice();
  pair[p.teamSide==='offense'?0:1]+=p.points;
  scores.push(pair);
 }
 const dot=svg.querySelector('circle');
 const peak=Math.max(3,...data.margins.map(Math.abs));
 function show(index){
  slider.value=index;
  const p=log[index-1],margin=data.margins[index];
  dot.setAttribute('cx',12+616*index/log.length);
  dot.setAttribute('cy',78-62*margin/peak);
  const [our,their]=root.querySelectorAll('.gd-score b');
  our.textContent=scores[index][0];
  their.textContent=scores[index][1];
  root.querySelector('.gd-hero strong').textContent=sign(margin);
  root.querySelector('.gd-hero small').textContent='MARGIN · '+period(g,p.period)+' · '+index+' / '+log.length;
  root.querySelector('.gd-play').innerHTML=tape(g,[p]);
  slider.setAttribute('aria-valuetext','Trip '+index+' of '+log.length+', '+scores[index].join(' to '));
  root.querySelector('[data-step-play="-1"]').disabled=index===1;
  root.querySelector('[data-step-play="1"]').disabled=index===log.length;
 }
 for(const b of root.querySelectorAll('[data-step-play]'))b.onclick=()=>show(Number(slider.value)+Number(b.dataset.stepPlay));
 slider.oninput=()=>show(Number(slider.value));
 svg.onclick=e=>{
  const rect=svg.getBoundingClientRect();
  show(Math.max(1,Math.min(log.length,Math.round(((e.clientX-rect.left)/rect.width*640-12)*log.length/616))));
 };
 show(log.length);
}

export function situations(log){
 const groups=new Map();
 for(const p of log){
  const tags=new Set();
  for(const [key,label] of [['paintTouch','Paint touch'],['transition','Transition']]){
   if(p[key])tags.add(label);
   else if(p.trackedTags?.includes(key))tags.add(key==='transition'?'Half court':'No paint touch');
  }
  if(p.offensiveRebounds)tags.add('Trips with an offensive rebound');
  for(const tag of p.situations||[])tags.add(tag);
  for(const e of p.playEvents||[]){
   if(e.type==='ato')tags.add('ATO');
   if(e.type==='customTag'&&e.label)tags.add('Tag · '+e.label);
  }
  for(const name of tags){
   if(!groups.has(name))groups.set(name,[[],[]]);
   groups.get(name)[p.teamSide==='offense'?0:1].push(p);
  }
 }
 return [...groups].map(([name,samples])=>({name,samples:samples.map(trips=>({
  n:trips.length,points:total(trips),ppp:rate(total(trips),trips.length),losses:trips.filter(lost).length
 }))}));
}
function situationTable(log){
 const rows=situations(log);
 if(!rows.length)return '';
 return '<h3>Scoring by situation</h3><p>Tagged trips may belong to more than one group. Half court and no paint touch only count trips with that tag enabled.</p>'+
  grid(['Situation','Our trips','PPP','TO','Their trips','PPP','TO'],rows.map(r=>[
   escape(r.name),...r.samples.flatMap(s=>[s.n,decimal(s.ppp),s.n?s.losses:'—'])
  ]));
}

function story(g,data){
 const {teams,margins,log,swings}=data;
 const [a,b]=teams,[title,note]=focus(teams);
 const measures=[['Points / trip','ppp',decimal],['Effective FG','efg',percent],['Turnover rate','to',percent],['Offensive reb.','orb',percent],['FTA / FGA','ftr',decimal],['After turnovers','after',String],['Empty trips','empty',String]];
 const metrics=measures.map(([label,k,fmt])=>{
  const scale=Math.max(a[k]||0,b[k]||0,0.001);
  const bar=v=>'<i><em style="width:'+Math.round(100*v/scale)+'%"></em></i>';
  return `<div class="gd-metric"><b>${fmt(a[k])}</b>${bar(a[k])}<span>${label}</span>${bar(b[k])}<b>${fmt(b[k])}</b></div>`;
 }).join('');
 return `<div class="gd-hero"><div><small>SCORING MARGIN · ${log.length} TRIPS</small><strong>${sign(margins.at(-1))}</strong></div>
 ${chart(data)}<div class="gd-score"><span>${escape(g.team)} <b>${a.points}</b></span><span>${escape(g.opponent)} <b>${b.points}</b></span></div>
 <div class="gd-scrub"><button type="button" aria-label="Previous trip" data-step-play="-1">‹</button>
 <input type="range" aria-label="Review possession" min="1" max="${log.length}" value="${log.length}">
 <button type="button" aria-label="Next trip" data-step-play="1">›</button></div>
 <div class="gd-play" aria-live="polite"></div></div>
 <div class="gd-call"><small>COACHING FOCUS · FULL WINDOW</small><h3>${title}</h3>${note}</div>
 <h3>Head to head</h3><div class="gd-names"><b>${escape(g.team)}</b><b>${escape(g.opponent)}</b></div>${metrics}
 <p>Shot locations recorded · ${a.located}/${a.fg.total} for us · ${b.located}/${b.fg.total} for them</p><details><summary>How to read these numbers</summary>Bars compare the two recorded values on each row. Effective FG gives threes 1.5 makes. Turnover rate uses possessions. Offensive rebound rate uses only field-goal misses with a recorded offensive or defensive rebound (${a.boards} and ${b.boards}). Free throw rate uses attempts per field goal attempt. After turnovers counts points on the next opposing trip within a period, excluding tracking breaks.</details>
 ${situationTable(log)}<h3>Six-trip swings</h3>${swings.map(w=>`<details><summary>${sign(w.margin)} · ${period(g,log[w.start].period)} · Trips ${escape(log[w.start].sequence)}–${escape(log[w.start+5].sequence)}</summary>${tape(g,log.slice(w.start,w.start+6))}</details>`).join('')||'No six-trip swing within a continuous period yet.'}`;
}

function shootingView(g,data,state){
 const {log}=data,{side,jersey,tab,zone}=state;
 const roster=side==='offense'?g.ourRoster:g.opponentRoster;
 const rows=players(log,side);
 const names=[g.team,g.opponent];
 const switcher='<div class="gd-options">'+sides.map((s,i)=>btn('side',s,escape(names[i]),s===side)).join('')+'</div>';
 if(tab==='Players'){
  if(!rows.length)return switcher+'<p>No player credits for this team yet. Assign jerseys on shots to build individual profiles.</p>';
  const sorted=rows.slice().sort((a,b)=>(b[state.rank]??-1)-(a[state.rank]??-1));
  return switcher+select('Sort players by','rank',[['pts','Points'],['fgCount','Attempts'],['assist','Assists'],['steal','Steals']],state.rank)+
   '<p>Choose a player for shot locations. Assists, steals, blocks and turnovers count explicit credits only.</p>'+
   grid(['Player','PTS','FG','3PT','FT','eFG','TS','AST','STL','BLK','TO','+/−'],sorted.map(r=>[
    btn('player',r.jersey,escape(nameFor(roster,r.jersey))),r.pts,fgLine(r.fg),fgLine(r.three),fgLine(r.ft),percent(r.efg),percent(r.ts),r.assist??'—',r.steal??'—',r.block??'—',r.to??'—',r.trips?sign(r.margin):'—']))+
   '<p>TS estimates true shooting using 0.44 × free throw attempts. Plus/minus only uses trips with our five recorded. Check the attempt count before comparing percentages.</p>';
 }
 const events=shootingAttempts(log,side).filter(e=>jersey==='all'||(e.jersey||'')===jersey);
 const {fg,three,ft,efg,ts,pts}=shooting(events);
 const located=plottedShots(events);
 const groups=zones(located).sort((a,b)=>b.n-a.n);
 const shown=zone?located.filter(e=>zones([e])[0].label===zone):located;
 return switcher+select('Shooter','jersey',[['all','All shooters'],...rows.map(r=>[r.jersey,nameFor(roster,r.jersey)])],jersey)+
  `<div class="gd-cards">${card('Points',pts)}${card('Field goals',fgLine(fg))}${card('Threes',fgLine(three))}${card('Free throws',fgLine(ft))}${card('Effective FG',percent(efg))}${card('True shooting',percent(ts))}</div>
  <p>${located.length} of ${fg.total} field goals mapped. Quick Entry skips locations.</p>
  ${located.length?`<div class="gd-map"><div>${court(shown,g.program?.line)}<p>● Made &nbsp; × Missed · ${shown.length} shown</p></div><div>
  ${btn('zone','','All zones',!zone)}
  ${groups.map(z=>btn('zone',z.label,`<b>${z.label}</b> · ${z.made}/${z.n}<small>${z.share} of mapped shots · ${z.pps} pts/shot</small>`,zone===z.label)).join('')}</div></div>`:'<p>Place shots on the court to compare zones.</p>'}`;
}

function rotations(g,{rotation:r,log},state){
 const {unit,group}=state;
 const groups=r[group];
 const selected=groups.find(u=>u.key===unit);
 if(!r.covered)return '<h3>Choose five to start</h3><p>No complete lineups in this window. Select your five on the scoring screen and update them when you sub.</p>';
 const filters=[['units','Fives'],['pairs','Pairs'],['individuals','On / off']];
 const label=u=>u.players.map(j=>nameFor(g.ourRoster,j)).join(' · ');
 const net=u=>u.net==null?'—':sign(Math.round(100*u.net));
 const trips=selected?log.filter(p=>p.lineup?.length===5&&selected.players.every(j=>p.lineup.includes(j))):[];
 const ranked=groups.slice().sort((a,b)=>state.order==='net'?(b.net??-Infinity)-(a.net??-Infinity):0);
 return `<div class="gd-options">${filters.map(([k,l])=>btn('group',k,l,k===group)).join('')}</div>
 <p>Five recorded on ${r.covered} of ${r.total} trips. Net is points per 100 offensive trips minus points allowed per 100 defensive trips. * Fewer than five trips on either side.</p>
 ${select('Order by','order',[['volume','Most trips'],['net','Net rating']],state.order)}
 ${grid(['Our players','Off / Def','PPP','Allowed','+/−','Net',...(group==='individuals'?['Off court net']:[])],ranked.map(u=>[
  btn('unit',u.key,escape(group==='individuals'?label(u):u.key),u===selected),u.off+' / '+u.def+(Math.min(u.off,u.def)<5?' *':''),decimal(u.offense),decimal(u.defense),sign(u.margin),net(u),...(u.bench?[net(u.bench)+(Math.min(u.bench.off,u.bench.def)<5?' *':'')]:[])]))}
 ${selected?`<div class="gd-call" tabindex="-1"><small>SELECTED GROUP</small><h3>${escape(label(selected))}</h3>
 ${selected.scored} scored · ${selected.allowed} allowed · ${selected.losses} turnovers · ${selected.stops} stops
 <details><summary>Review ${trips.length} trips</summary>${tape(g,trips)}</details></div>`:'<p>Choose a row to review the possessions behind it.</p>'}`;
}

export function mountAnalytics(root,g,pending=false){
 const state={scope:'all',tab:'Story',side:'offense',jersey:'all',zone:'',rank:'pts',group:'units',unit:'',order:'volume'};
 let data=analyze(g,state.scope,pending);
 root.classList.add('gd-analysis');
 function render(){
  const {tab,scope}=state;
  const ranges=[['all','Full game'],...Array.from({length:g.period},(_,i)=>[String(i+1),period(g,i+1)]),['last','Last 10 trips']];
  const content=!data.log.length?'<p>No completed trips in this window.</p>':tab==='Story'?story(g,data):
   tab==='Lineups'?rotations(g,data,state):shootingView(g,data,state);
  root.innerHTML=`<style>${analyticsStyle}</style><div class="gd-top"><b>${data.log.length} TRIPS · ${data.rotation.covered} WITH LINEUPS</b>${select('Window','scope',ranges,scope)}</div>
  <div class="gd-options">${['Story','Shots','Players','Lineups'].map(t=>btn('tab',t,t,tab===t)).join('')}</div>
  ${data.gaps?'<p class="gd-gap">Incomplete tracking · '+data.gaps+' open gap(s). Totals cover recorded trips only.</p>':''}
  ${content}<p>Completed possessions only. Excludes technical free throws, manual score adjustments${pending?' and the pending rebound':''}. A dash means unavailable.</p>`;
  bindTimeline(root,g,data);
 }
 function update(el){
  const key=el.dataset.gd,value=el.dataset.value??el.value;
  if(key==='scope'||key==='side'){state.jersey='all';state.unit='';}
  if(['scope','side','jersey','player'].includes(key))state.zone='';
  if(key==='group')state.unit='';
  if(key==='player'){state.tab='Shots';state.jersey=value;}
  else state[key]=value;
  if(key==='scope')data=analyze(g,value,pending);
  render();
  const target=key==='unit'?root.querySelector('.gd-call'):key==='player'?root.querySelector('select[data-gd=jersey]'):
   [...root.querySelectorAll('[data-gd]')].find(e=>e.dataset.gd===key&&(e.dataset.value??e.value)===value);
  target?.focus({preventScroll:true});
  if(key==='player'||key==='unit')target?.scrollIntoView({block:'nearest'});
 }
 root.onclick=e=>{const el=e.target.closest('button[data-gd]');if(el)update(el);};
 root.onchange=e=>{if(e.target.matches('select[data-gd]'))update(e.target);};
 render();
}
