import {comparison,breakdown,subset,dimensions,metrics,gameName,callName} from './grid-analysis.js';
import {playLabel} from './grid-intel.js';
import {escape as esc} from './play-field.js';

const percent=(n,d)=>d?Math.round(n*100/d)+'%':'—';
const rate=(n,d)=>d?n+' of '+d:'No attempts';
const tile=(label,value,detail)=>`<div><small>${esc(label)}</small><strong>${esc(value)}</strong><div>${esc(detail)}</div></div>`;
const btn=(id,label,on=false)=>`<button type="button" data-ga="${id}" class="${on?'ga-active':''}">${esc(label)}</button>`;
function choice(id,label,options,value){
 return `<label>${label}<select data-filter-ga="${id}">${Object.entries(options).map(([k,v])=>`<option value="${esc(k)}" ${k===value?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`;
}
const cuts={
 all:['All downs',()=>true],early:['1st & 2nd',r=>!r.late],third:['3rd down',r=>r.down===3],fourth:['4th down',r=>r.down===4],
 short:['3rd / 4th & 1–3',r=>r.late&&r.need<=3],long:['3rd / 4th & 7+',r=>r.late&&r.need>=7],
 red:['Red zone',r=>r.red],goal:['Goal to go',r=>r.h.before.line===100],first:['First half',r=>r.q<=2],second:['Second half + OT',r=>r.q>=3]
};
const types={all:'All snaps',run:'Runs',pass:'Dropbacks',explosive:'Explosive gains',turnover:'Turnovers',missing:'No linked play'};
function typeMatches(r,k){return k==='all'||(k==='missing'?!r.call?.id:r[k]);}
function rollup(m,d){
 return '<div class="ga-kpis">'+tile(d?'Defensive stop rate':'Success rate',percent(m.won,m.n),rate(m.won,m.n)+' snaps')+
  tile(d?'Yards allowed / snap':'Yards / snap',m.avg,m.yards+' net yards')+
  tile(d?'3rd / 4th stops':'3rd / 4th conversions',percent(m.lateWon,m.late),rate(m.lateWon,m.late))+
  tile(d?'Explosives allowed':'Explosive gains',m.big,m.td+(d?' TD allowed':' TD'))+'</div>'+
  '<div class="ga-strip">'+[m.runs+' runs',m.passes+' dropbacks',m.stuffs+' runs for no gain or loss',m.sacks+' sacks',m.turnovers+(d?' takeaways':' giveaways')].map(t=>'<b>'+t+'</b>').join('')+'</div>';
}
function comparisonCard(base,filters,roster,dim,m){
 if(!m.n||!filters.length)return '';
 const peer=comparison(base,filters,roster);
 if(!peer)return '';
 const alt=peer.m;
 return `<div class="ga-peer"><b>${esc(dim[peer.key])} comparison</b>
  <div>Selected · ${percent(m.won,m.n)} on ${m.n} snaps · ${m.avg} yd/snap</div>
  <div>Other tagged snaps · ${percent(alt.won,alt.n)} on ${alt.n} snaps · ${alt.avg} yd/snap</div>
  ${Math.min(m.n,alt.n)<5?'<b>Small sample · review individual snaps.</b>':''}</div>`;
}
function playerStats(key,m){
 if(key==='qb')return m.completions+'/'+m.att+' passing · '+m.passYards+' yd · '+m.picks+' INT · '+m.sacks+' sacks';
 if(key==='target')return m.completions+' catches on '+m.att+' targets · '+m.passYards+' yd';
 if(key==='runner')return m.yards+' rushing yards · '+m.stuffs+' stopped at or behind line';
 return '';
}
function passing(m,d){
 if(!m.passes)return '';
 return '<details data-ga-open="pass"><summary>'+(d?'Opponent passing':'Passing')+' · '+m.completions+' of '+m.att+' for '+m.passYards+' yards</summary>'+
  '<p>'+percent(m.completions,m.att)+' complete · '+(m.att?(m.passYards/m.att).toFixed(1):'—')+' yards per attempt · '+m.picks+' INT · '+m.pressures+' recorded pressures including sacks</p></details>';
}
import {reportView} from './grid-reports.js';
export function analysisView({title,access,onClose,host=null}){
 const modal=!host,root=host||document.createElement('dialog');
 root.classList.add('ga-panel');
 root.setAttribute('aria-label','Football analytics');
 if(modal){document.body.append(root);root.showModal();}
 let all=[],roster=new Map(),side=0,groups=[],filters=[],more=10,review=12,note='',first=true;
 const notes=new Map();
 const pages={compare:'Breakdown',scout:'Self-scout',...(!modal?{trend:'Trends',week:'Staff report'}:{})};
 const ui={page:'compare',trend:'efficiency',situation:'all',week:'',from:'',until:'',min:'5',dim:access?'call':'type',cut:'all',type:'all',sort:'usage',game:'all'};
 const close=()=>{if(modal)root.remove();onClose?.();};
 root.oncancel=e=>{e.preventDefault();close();};
 function clear(){filters=[];ui.type='all';ui.cut='all';ui.game='all';more=10;review=12;}
 function render(){
  const opens=new Set([...root.querySelectorAll('details[open]')].map(el=>el.dataset.gaOpen));
  const d=side===1,dim=dimensions(side);
  if(!access)for(const k of ['call','set','combo','folder','concept','personnel'])delete dim[k];
  const gameOpts={all:'All tracked finals'};
  for(const r of all)gameOpts[r.game.id]=gameName(r.game);
  const base=all.filter(r=>r.side===side&&(ui.game==='all'||r.game.id===ui.game)&&cuts[ui.cut][1](r)&&typeMatches(r,ui.type));
  const rows=subset(base,filters,roster);
  const m=metrics(rows);
  const {items,covered}=breakdown(rows,ui.dim,roster);
  const sorts={usage:'Most snaps',rate:d?'Highest stop rate':'Highest success',avg:d?'Fewest yards allowed':'Most yards per snap',big:d?'Most explosives allowed':'Most explosive gains'};
  const score=g=>ui.sort==='rate'?g.m.won/g.m.n:ui.sort==='avg'?g.m.yards/g.m.n*(d?-1:1):ui.sort==='big'?g.m.big:g.m.n;
  groups=items.sort((a,b)=>score(b)-score(a)||b.m.n-a.m.n||a.label.localeCompare(b.label));
  const situation=Object.fromEntries(Object.entries(cuts).map(([k,[v]])=>[k,v]));
  const chips=filters.map((f,i)=>btn('drop'+i,dim[f.key]+' · '+f.label+' ×',true)).join('');
  const recordCount=new Set(rows.map(r=>r.game.id)).size;
  const subhead=modal?'Football':ui.page!=='compare'?'Team analytics':recordCount+' tracked '+(recordCount===1?'game':'games');
  const comp=groups.slice(0,root.classList.contains('ga-printing')?groups.length:more).map(({m:g,label},i)=>{
   const pct=percent(g.won,g.n);
   return `<button class="ga-bar" data-ga="group${i}"><div><strong>${esc(label)}</strong>
    <div>${playerStats(ui.dim,g)}</div><div>${g.n} ${g.n===1?'snap':'snaps'}${g.n<5?' · Small sample':''}</div></div>
    <div><strong>${pct}</strong> · ${rate(g.won,g.n)}<div class="ga-meter"><i style="width:${pct}"></i></div></div>
    <div><strong>${g.avg}</strong> yd/snap<div>${g.big} big · ${g.td} TD · ${g.turnovers} TO</div></div></button>`;
  }).join('');
  const evidence=rows.slice(-review).reverse().map(r=>`<div class="ga-evidence"><b>${r.win?(d?'Stop':'Success'):(d?'Opponent success':'Off schedule')}</b>
    <div>${esc(gameName(r.game))} · Drive ${r.drive} · ${esc(playLabel(r))}<div>${esc(callName(r.call))}${r.call?.id?' · v'+r.call.version:''}</div></div></div>`).join('');
  const header=`<div class="ga-mast"><div><small>FOOTBALL / ${subhead.toUpperCase()}</small><h2>${esc(ui.page==='compare'?title:title.replace(/ · Play effectiveness$/,'')+' · '+pages[ui.page])}</h2></div>
   ${btn('print','Print')}${modal?btn('close','Back'):btn('refresh','Refresh')}</div>
   <div class="ga-inner">
    ${note?'<p class="ga-note">'+esc(note)+'</p>':''}
    <div class="sc-nav">${Object.entries(pages).map(([k,label])=>btn(k,label,ui.page===k)).join('')}</div>`;
  if(ui.page!=='compare'){
   root.innerHTML=header+reportView({all,access,ui,side,choice,btn,notes,situation,match:cuts[ui.situation][1],modal})+'</div>';
   for(const el of root.querySelectorAll('details'))el.open=opens.has(el.dataset.gaOpen);
   return;
  }
  root.innerHTML=header+`<div class="ga-switch">${btn('offense','Offense',!d)}${btn('defense','Defense',d)}${btn('reset','Clear filters')}</div>
    <div class="ga-selects">${modal?'':choice('game','Game',gameOpts,ui.game)}${choice('cut','Situation',situation,ui.cut)}${choice('type','Plays',access?types:Object.fromEntries(Object.entries(types).filter(([k])=>k!=='missing')),ui.type)}</div>
    ${chips?'<div class="ga-chips">'+chips+'</div>':''}
    <div class="ga-count">${rows.length} ${d?'opponent':'offensive'} snaps${access?' · '+m.linked+' linked to playbook':''}</div>
    ${m.n?rollup(m,d)+comparisonCard(base,filters,roster,dim,m)+passing(m,d):'<p>'+(all.length?'No snaps in this selection. Try another filter or side.':'No tracked scrimmage snaps yet.')+'</p>'}
    <div class="ga-selects">${choice('dim','Compare by',dim,ui.dim)}${choice('sort','Sort by',sorts,ui.sort)}</div>
    ${m.n?`<div class="ga-caption">${covered} of ${m.n} snaps with ${esc(dim[ui.dim].toLowerCase())} data. ${covered?'Tap a row to narrow the report.':''}</div>
    ${groups.length?`<div class="ga-heading">${d?'Stop rate · yards and TD allowed':'Success rate · yards and TD gained'}</div>${comp}${more<groups.length?btn('more','Show more'):''}`:
     '<p>'+ (['call','personnel','set','combo','concept','folder'].includes(ui.dim)?'Choose a play or enter personnel and alignment when saving a snap.':'No matching tags or player credits in these snaps.')+'</p>'}
    <details data-ga-open="review"><summary>Review snaps · ${Math.min(m.n,review)} of ${m.n}</summary>${evidence}${review<m.n?btn('older','Earlier snaps'):''}</details>`:''}
    <details data-ga-open="help"><summary>How to read this report</summary>
    <p>Success means gaining at least 50% of the yards needed on first down, 70% on second, or converting on third or fourth. Turnovers always fail. A defensive stop here means the opponent missed that target on this snap.</p>
    <p>Big gains are runs of 10+ yards or completions of 20+. TO counts interceptions and lost fumbles. Sacks count as dropbacks and reduce net yards. Lost fumbles count as zero yards with no assumed run or pass. Kicks, tries, penalties and corrections are excluded.</p>
    <p>Comparisons use other tagged snaps that match your remaining filters. Removing a play filter keeps the game, situation and personnel filters. Untracked calls stay out of comparisons.</p>
    <p>Numbers under five snaps are small samples. Player splits use credited snaps only. Two defenders can receive credit on the same snap. Unlinked jersey numbers can represent more than one player.</p>
    ${access?'<p>Personnel describes the package, not verified participation. Formation and front use the snap entry. Concept and coverage reflect the playbook starting template. Play names group revisions by play ID. Review snaps for the recorded version.</p>':''}
    </details></div>`;
  for(const el of root.querySelectorAll('details'))el.open=opens.has(el.dataset.gaOpen);
 }
 root.onchange=e=>{
  const k=e.target.dataset.filterGa;
  if(!k)return;
  ui[k]=e.target.value;more=10;review=12;render();
 };
 root.oninput=e=>{
  const k=e.target.dataset.reportNote;
  if(k){notes.set(k,e.target.value);e.target.nextElementSibling.textContent=e.target.value;}
 };
 root.onclick=e=>{
  const game=e.target.closest('[data-game-ga]')?.dataset.gameGa;
  if(game){
   clear();ui.game=game;ui.cut=ui.situation;ui.page='compare';render();
   root.querySelector('.ga-switch').scrollIntoView({block:'start'});return;
  }
  const key=e.target.closest('[data-ga]')?.dataset.ga;
  if(!key)return;
  if(Object.hasOwn(pages,key)){ui.page=key;render();return;}
  if(key==='dates')ui.from=ui.until='';
  if(key==='close')return close();
  if(key==='refresh')return root.dispatchEvent(new Event('reloadstats'));
  if(key==='print'){
   root.classList.add('ga-printing');
   render();
   const closed=[...root.querySelectorAll('.sc-pattern:not([open])')];
   for(const el of closed)el.open=true;
   try{window.print();}finally{for(const el of closed)el.open=false;root.classList.remove('ga-printing');render();}return;
  }
  if(key==='offense'||key==='defense'){side=Number(key==='defense');filters=[];ui.dim=access?'call':'type';more=10;review=12;}
  if(key==='reset')clear();
  if(key==='more')more+=20;
  if(key==='older')review+=30;
  if(key.startsWith('drop'))filters.splice(Number(key.slice(4)),1);
  if(key.startsWith('group')){
   const g=groups[Number(key.slice(5))];
   filters=filters.filter(f=>f.key!==ui.dim);
   filters.push({key:ui.dim,id:g.id,label:g.label});
   ui.dim=(access?['call','personnel','set','down','type']:['down','type','period']).find(k=>!filters.some(f=>f.key===k))||'type';
   more=10;review=12;
  }
  render();
  if(key.startsWith('group'))root.querySelector('.ga-switch').scrollIntoView({block:'start'});
 };
 return {close,update(rows,players=[],message=''){
  all=rows;roster=new Map(players.map(p=>[p.id,p.name]));note=message;
  if(ui.game!=='all'&&!rows.some(r=>r.game.id===ui.game))ui.game='all';
  if(first&&rows.length){
   if(!rows.some(r=>!r.side))side=1;
   if(!rows.some(r=>r.side===side&&r.call?.id))ui.dim=rows.some(r=>r.side===side&&r.call?.set)?'set':rows.some(r=>r.side===side&&r.call?.personnel)?'personnel':'type';
   first=false;
  }
  render();
 }};
}
