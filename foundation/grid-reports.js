import {breakdown,callName,gameName} from './grid-analysis.js';
import {playLabel} from './grid-intel.js';
import {escape as esc} from './play-field.js';
import {gameSeries,weekly,summary,situations,scoutSignals,display,trendMetrics,changeText,fraction,pct} from './grid-scout.js';

const heading=(top,label)=>`<div class="sc-title"><small>${esc(top)}</small><h3>${esc(label)}</h3></div>`;
const count=n=>n+(n===1?' snap':' snaps');
const outcome=(side,m)=>fraction(m.won,m.n)+(side?' stopped':' successful');
const empty='<p>No qualifying snaps. Try a wider date range or a different situation.</p>';
const rel=(label,value,detail)=>`<div><small>${esc(label)}</small><strong>${esc(value)}</strong><div>${esc(detail)}</div></div>`;
const metricOptions=s=>Object.fromEntries(Object.entries(trendMetrics).map(([k,v])=>[k,v[s]]));
function rateInfo(key,m){
 switch(key){
  case 'third':return fraction(m.thirdWon,m.third)+' on third down';
  case 'pressure':return fraction(m.pressures,m.pressureKnown)+' known · '+m.passes+' dropbacks';
  case 'run':return fraction(m.runs,m.known)+' classified';
  case 'yards':return m.yards+' yards · '+count(m.n);
  case 'turnovers':return count(m.n);
  case 'explosive':return fraction(m.big,m.n)+' snaps';
  default:return fraction(m.won,m.n)+' snaps';
 }
}
function sampleSize(key,m){
 return ({third:m.third,pressure:m.pressureKnown,run:m.known})[key]??m.n;
}
function situationsTable(rows,side){
 return '<div class="sc-table"><div><b>Situation</b><b>Snaps</b><b>'+(side?'Stopped':'Successful')+'</b><b>Yd/snap</b></div>'+
 Object.values(situations).map(([label,matches])=>{
  const m=summary(rows.filter(matches));
  return m.n?`<div><strong>${label}</strong><div>${m.n}</div><div>${fraction(m.won,m.n)}</div><div>${m.avg}</div></div>`:'';
 }).join('')+'</div>';
}
function trends(rows,side,ui,choice){
 const key=ui.trend,metric=trendMetrics[key];
 const series=gameSeries(rows);
 const list=series.map(g=>({...g,m:summary(g.rows)}));
 const total=summary(rows);
 const max=metric[3]==='%'?100:Math.max(1,...list.map(g=>Math.abs(metric[2](g.m)||0)));
 const {selected,previous,earlier}=weekly(rows);
 const last=summary(selected.rows),before=summary(previous);
 const headingText=metric[side];
 const changes=earlier.length&&key!=='turnovers'?changeText(key,last,before):'';
 return `<div class="ga-selects">${choice('trend','Trend',metricOptions(side),key)}</div>
 <div class="sc-banner">${heading('ALL MATCHING GAMES',headingText)}
 <div class="sc-thirds">
 ${rel('All · '+series.length+(series.length===1?' game':' games'),display(key,total),rateInfo(key,total))}
 ${rel('Latest · '+selected.game.opponent,display(key,last),rateInfo(key,last))}
 ${rel((key==='turnovers'?'Earlier total':'Earlier')+' · '+earlier.length+(earlier.length===1?' game':' games'),display(key,before),earlier.length?rateInfo(key,before):'No earlier game')}
 </div>
 ${changes?'<p>Latest vs. earlier · '+changes+'</p>':''}</div>
 <p class="sc-help">Each bar is one game. Tap to review its snaps. Earlier includes up to three preceding games with matching snaps. Rates pool the snaps across games.</p>
 <div class="sc-chart">${list.map(g=>{
  const v=metric[2](g.m),n=sampleSize(key,g.m);
  return `<button type="button" data-game-ga="${esc(g.game.id)}"><div><strong>${esc(g.game.opponent)}</strong><div>${esc(g.game.day)}</div></div>
  <div><div class="ga-meter"><i class="${v<0?'sc-minus':''}" style="width:${Math.abs(v||0)/max*100}%"></i></div>
  <div>${n?rateInfo(key,g.m)+(n<5?' · Small sample':''):'No qualifying plays'}</div></div><b>${display(key,g.m)}</b></button>`;
 }).join('')}</div>
 ${heading('SITUATIONS',side?'Defensive stops and yards allowed':'Success and yards gained')}${situationsTable(rows,side)}`;
}
function evidence(rows,access){
 return rows.slice().reverse().map(r=>'<div class="sc-proof"><b>'+esc(gameName(r.game))+'</b><div>'+esc([playLabel(r),access&&callName(r.call)].filter(Boolean).join(' · '))+'</div></div>').join('');
}
function scout(rows,side,access,ui,choice){
 const signals=scoutSignals(rows,side,access,Number(ui.min));
 const classified=rows.filter(r=>side?r.tags.rush:r.run||r.pass);
 const positive=classified.filter(r=>side?r.tags.rush==='Blitz':r.run);
 const baseline=pct(positive.length,classified.length);
 const labels=side?['Blitz','No blitz']:['Run','Dropback'];
 const splits=[positive,classified.filter(r=>side?r.tags.rush==='No blitz':r.pass)];
 const tag=side?'blitz tags':'run or dropback classifications';
 return `<div class="sc-banner">${heading('SELF-SCOUT',side?'How often do we blitz?':'How often do we run?')}
 <div class="sc-thirds">${rel(labels[0]+' share',baseline,fraction(positive.length,classified.length)+' known')}
 ${splits.map((list,i)=>{const m=summary(list);return rel(labels[i]+' · '+count(m.n),display('efficiency',m),m.n?outcome(side,m):'No data');}).join('')}</div></div>
 <div class="ga-selects">${choice('min','Minimum tagged snaps',{5:'5 snaps',8:'8 snaps',12:'12 snaps',20:'20 snaps'},ui.min)}</div>
 <div class="sc-help">${classified.length} of ${rows.length} snaps have ${tag}. Patterns require at least 75% of one type in a group. Identical samples appear once. A pattern describes past calls, not a prediction.</div>
 ${signals.length?signals.map((p,i)=>{
  const dominant=new Set(p.dominant);
  const other=summary(p.rows.filter(r=>!dominant.has(r)));
  return `<details class="sc-pattern" data-ga-open="signal${i}"><summary>
  <b>${esc(p.label)}</b><strong>${p.choice} · ${pct(p.count,p.n)}</strong>
  <div>${fraction(p.count,p.n)} tagged · ${p.total-p.n} unknown · ${p.games} ${p.games===1?'game':'games'}</div></summary>
  <div class="sc-result"><strong>${p.choice}</strong> · ${outcome(side,p.m)} · ${p.m.avg} yards per snap${side?' allowed':''}</div>
  ${other.n?'<div>Other choice · '+outcome(side,other)+' · '+other.avg+' yards per snap</div>':'<div>No other choice recorded.</div>'}
  <div class="sc-scroll">${evidence(p.rows,access)}</div></details>`;
 }).join(''):'<p>No patterns meet these thresholds.</p>'}
 ${heading('RECORDED SNAPS','Situation breakdown')}
 <div class="sc-table"><div><b>Situation</b><b>${labels[0]}</b><b>${labels[1]}</b><b>Unknown</b></div>
 ${Object.values(situations).slice(0,7).map(([label,match])=>{
  const n=rows.filter(match).length,a=splits[0].filter(match).length,b=splits[1].filter(match).length;
  return n?'<div><strong>'+label+'</strong><div>'+a+'</div><div>'+b+'</div><div>'+(n-a-b)+'</div></div>':'';
 }).join('')}</div>`;
}
function weeklyUnit(rows,prior,side,access){
 const list=rows.filter(r=>r.side===side),m=summary(list),b=summary(prior.filter(r=>r.side===side));
 const pattern=scoutSignals(list,side,access)[0];
 const {items,covered}=breakdown(list,side?'set':'call');
 const top=items.sort((a,b)=>b.m.n-a.m.n)[0];
 const label=side?'Defense':'Offense';
 return `<div class="sc-unit">
 ${heading(count(m.n),label)}
 ${!m.n?'<p>No snaps for this unit.</p>':`<div class="sc-table sc-week-table"><div><b>Measure</b><b>Game</b><b>Earlier</b></div>
 ${['efficiency','yards','third','explosive','pressure'].map(k=>'<div><strong>'+trendMetrics[k][side]+'</strong><div>'+display(k,m)+'</div><div>'+display(k,b)+'</div></div>').join('')}</div>
 <p>${m.td} scrimmage TD${side?' allowed':''} · ${m.big} explosive gains${side?' allowed':''} · ${m.turnovers} ${side?'takeaways':'giveaways'}</p>
 <p>Third down · ${fraction(m.thirdWon,m.third)} ${side?'stopped':'converted'}. Pressure known on ${m.pressureKnown} of ${m.passes} dropbacks.</p>
 ${pattern?'<p><b>Repeated pattern</b> · '+esc(pattern.label)+' · '+pattern.choice+' on '+fraction(pattern.count,pattern.n)+' tagged snaps.</p>':''}
 ${access&&top?'<p><b>Most used '+(side?'front':'call')+'</b> · '+esc(top.label)+' · '+outcome(side,top.m)+' ('+covered+' tagged snaps).</p>':''}`}</div>`;
}
function report(all,access,ui,choice,notes){
 const {selected,earlier,previous}=weekly(all,ui.week),g=selected.game;
 const games=gameSeries(all).reverse();
 const score=Number.isInteger(g.us)&&Number.isInteger(g.them)?g.us+' – '+g.them:'';
 const keys=[['off','Offensive adjustment'],['def','Defensive adjustment'],['staff','Staff follow-up']];
 return `<div class="ga-selects sc-week-choice">${choice('week','Report game',Object.fromEntries(games.map(v=>[v.game.id,gameName(v.game)])),g.id)}</div>
 <div class="sc-report"><div class="sc-banner">${heading(g.day+' / STAFF REPORT',g.team?g.team+' vs '+g.opponent:g.opponent)}
 <strong>${score}</strong><p>${earlier.length?'Earlier · '+earlier.map(e=>esc(e.game.opponent)).join(' · '):'No earlier tracked game in this range'}</p></div>
 <div class="sc-units">${[0,1].map(s=>weeklyUnit(selected.rows,previous,s,access)).join('')}</div>
 <div class="sc-notes">${keys.map(([id,label])=>{
  const key=g.id+'-'+id,val=esc(notes.get(key)||'');
  return `<label>${label}<textarea data-report-note="${esc(key)}" rows="2" maxlength="240" placeholder="Add a point for the staff…">${val}</textarea><div>${val||'________________________'}</div></label>`;
 }).join('')}</div>
 <p class="sc-help sc-screen">Notes are local to this open report. Print or save a PDF before leaving Analytics or refreshing.</p>
 <p class="sc-help">Earlier pools up to three prior tracked games in the date range. A dash means no qualifying data. Rates based on a few snaps can change quickly.</p></div>`;
}
const explain='<p class="sc-help">Success requires 50% of yards needed on first down, 70% on second, or conversion on later downs. A stop means the opponent missed that threshold. Explosive gains start at 10 yards rushing or 20 passing. Pressure includes sacks, hurries and pressure tags. Only confirmed pressure or clean dropbacks enter pressure rates.</p>';
export function reportView({all,access,ui,side,choice,btn,notes,situation,match,modal}){
 const scope=all.filter(r=>(!ui.from||r.game.day>=ui.from)&&(!ui.until||r.game.day<=ui.until));
 const dateInputs=modal?'':`<details class="sc-dates" data-ga-open="dates"><summary>${ui.from||ui.until?esc((ui.from||'Start')+' – '+(ui.until||'Latest')):'All dates'}</summary>
 <div class="ga-selects"><label>From<input type="date" value="${esc(ui.from)}" data-filter-ga="from"></label>
 <label>Through<input type="date" value="${esc(ui.until)}" data-filter-ga="until"></label>${btn('dates','All dates')}</div></details>`;
 if(ui.from&&ui.until&&ui.from>ui.until)return dateInputs+'<p>Choose an end date on or after the start date.</p>';
 if(!scope.length)return dateInputs+(all.length?empty:'<p>No tracked snaps yet.</p>');
 if(ui.page==='week')return dateInputs+report(scope,access,ui,choice,notes)+explain;
 const rows=scope.filter(r=>r.side===side&&match(r));
 const controls='<div class="ga-switch">'+btn('offense','Offense',!side)+btn('defense','Defense',!!side)+'</div>';
 return controls+dateInputs+'<div class="ga-selects">'+choice('situation','Situation',situation,ui.situation)+'</div>'+
  (!rows.length?empty:ui.page==='trend'?trends(rows,side,ui,choice):scout(rows,side,access,ui,choice))+explain;
}
