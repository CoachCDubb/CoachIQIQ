import {brief,lens,periodReview,roster,playerSample,splits} from './briefing.js';
import {mast} from './identity.js';
import {mountShots} from './shot-view.js';
import {seasonShots} from './shot-data.js';
import {profiles,comparison,snapshot,runs,totals,rates,focuses,milestone,scoringPatterns} from './growth.js';

const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const dec=n=>n==null?'—':n.toFixed(1);
const signed=n=>n==null?'—':(n>0?'+':'')+dec(n);
const pct=n=>n==null?'—':dec(100*n)+'%';
const line=(m,a)=>a?m+'/'+a+' · '+pct(m/a):'—';
const tile=(label,value,hint='')=>'<div><small>'+esc(label)+'</small><b>'+esc(value)+'</b>'+esc(hint)+'</div>';
const cards=(...items)=>'<div class="growth-cards">'+items.join('')+'</div>';
function table(head,rows){
 const cells=(r,t)=>'<tr>'+r.map(v=>'<'+t+'>'+esc(v)+'</'+t+'>').join('')+'</tr>';
 return '<div class="scroll-table" tabindex="0"><table><thead>'+cells(head,'th')+'</thead><tbody>'+rows.map(r=>cells(r,'td')).join('')+'</tbody></table></div>';
}
const fold=(label,html)=>'<details><summary>'+esc(label)+'</summary>'+html+'</details>';
const shooting=p=>[line(p.fg,p.fga),line(p.fg-p.three,p.fga-p.threes),line(p.three,p.threes),line(p.ft,p.fta),pct(rates(p).efg),pct(rates(p).ts)];
const shotHead=['FG','2PT','3PT','FT','eFG','TS'];
const metrics={Points:r=>r.pts,Rebounds:r=>r.oreb+r.dreb,Assists:r=>r.ast,'Steals + blocks':r=>r.stl+r.blk,Turnovers:r=>r.to};
function chart(rows,metric){
 const recent=rows.slice(0,10).reverse();
 const values=recent.map(metric?metrics[metric]:r=>r.margin);
 const max=Math.max(1,...values.map(Math.abs));
 return '<div class="growth-chart">'+recent.map((r,i)=>{
  const v=values[i],value=(!metric&&v>0?'+':'')+v;
  const text=r.day+' · '+r.opponent+' · '+(metric?metric+' '+value+' · '+r.fg+'/'+r.fga+' FG · '+(r.oreb+r.dreb)+' REB · '+r.ast+' AST'+(r.partial?' · Partial':''):r.us+'–'+r.them+' · '+r.site);
  return '<button data-point="'+esc(text)+'" aria-label="'+esc(text)+'"><b>'+value+'</b><i class="'+(v<0?'down':'')+'" style="height:'+Math.max(2,58*Math.abs(v)/max)+'px"></i><small>'+esc(r.day.slice(5))+'</small></button>';
 }).join('')+'</div><div class="trend-caption" role="status"></div>';
}
function leaders(people){
 const choices=people.map((p,i)=>({i,label:p.label,rows:p.rows.filter(r=>!r.partial)})).filter(p=>p.rows.length);
 const items=Object.entries(metrics).slice(0,4).map(([title,read])=>{
  const top=choices.map(p=>({...p,total:p.rows.reduce((a,r)=>a+read(r),0)})).sort((a,b)=>b.total-a.total);
  if(!top[0]?.total)return '';
  const ties=top.filter(p=>p.total===top[0].total);
  return '<div><small>'+title+' · '+top[0].total+'</small>'+ties.map(p=>'<button data-leader="'+p.i+'">'+esc(p.label)+' ↗</button>').join('')+'</div>';
 }).join('');
 return items?'<h3>Team leaders · totals in complete logs</h3><div class="leaders">'+items+'</div>':'';
}
function efficiency(s){
 const us=rates(s.our),opp=rates(s.their);
 return '<div class="efficiency"><h3>Shooting edge <small>· '+s.covered+' matching finals</small></h3>'+
  [['efg','Effective FG'],['two','2 PT'],['three','3 PT'],['ft','Free throws']].map(([key,label])=>{
   const a=us[key],b=opp[key];
   return '<div><span>'+label+'</span><b>'+pct(a)+'</b><div><i style="width:'+Math.min(100,a*100)+'%"></i><i style="width:'+Math.min(100,b*100)+'%"></i></div><b>'+pct(b)+'</b></div>';
  }).join('')+'<small>● Us &nbsp; <span>● Opponents</span> · Bars capped at 100%</small></div>';
}
function comparePlayers(people,index,peer){
 if(people.length<2)return '';
 const select='<label>Compare with<select data-peer><option value="">Choose a player</option>'+people.map((p,i)=>i===index?'':'<option value="'+i+'" '+(peer===i?'selected':'')+'>'+esc(p.label)+'</option>').join('')+'</select></label>';
 let data='';
 if(peer!=null){
  const pair=[people[index],people[peer]];
  const columns=pair.map(p=>{
   const rows=p.rows.filter(r=>!r.partial),t=totals(rows);
   return [rows.length,...Object.values(metrics).map(read=>rows.length?dec(read(t)/rows.length):'—'),...shooting(t)];
  });
  data=table(['Per game',...pair.map(p=>p.label)],['Games credited',...Object.keys(metrics),...shotHead].map((k,i)=>[k,columns[0][i],columns[1][i]]))+
   '<p>Only complete games with a stat for that player count. Shooting percentages use all shots from those games. Minutes and opponents may differ.</p>';
 }
 return '<details '+(peer!=null?'open':'')+'><summary>Compare players</summary>'+select+data+'</details>';
}
function scoringMix(s){
 const parts=[['Twos',2*(s.fg-s.three)],['Threes',3*s.three],['Free throws',s.ft]];
 return !s.pts?'':'<div class="scoring-mix"><h3>Where the points came from</h3><div>'+parts.map(([,v])=>'<i style="width:'+v/s.pts*100+'%"></i>').join('')+'</div>'+
  parts.map(([label,v])=>'<span>'+label+' <b>'+v+'</b> · '+pct(v/s.pts)+'</span>').join('')+'</div>';
}
function feedback(c,n,player){
 if(c.groups[1].length<n)return '<p>Need '+(2*n-c.groups[1].length-c.groups[0].length)+' more '+(player?'complete games with credits':'finals')+' for two groups of '+n+'.</p>';
 const shifts=c.changes.filter(x=>x[2]==='pp'&&Math.abs(x[1])+1e-8>=5).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]));
 shifts.push(...c.changes.filter(x=>x[2]==='per game').sort((a,b)=>Math.abs(b[1])-Math.abs(a[1])));
 const describe=x=>x[2]==='pp'?pct(x[3])+' → '+pct(x[4]):dec(x[3])+' → '+dec(x[4])+' per game';
 const best=shifts.find(x=>x[1]>0),review=shifts.find(x=>x[1]<0);
 if(!best&&!review)return '<p>No clear change in shooting. Compare how many shots each group took and how many were recorded.</p>';
 return '<div class="growth-reads">'+[best,review].map((x,i)=>x?'<div><small>'+(i?'REVIEW':'BUILD ON')+'</small><strong>'+esc(x[0])+'</strong>'+describe(x)+'</div>':'').join('')+'</div>';
}
function team(rows,n,people,shots){
 const s=snapshot(rows),streak=runs(rows);
 const c=comparison(rows,n,false);
 const close=rows.filter(r=>Math.abs(r.margin)<=5);
 const lines=[['All',rows],['Latest '+n,c.groups[0]],['Previous '+n,c.groups[1]],['Within 5 at final',close],
  ...['Home','Away','Neutral'].map(k=>[k,rows.filter(r=>r.site===k)]),['Wins',rows.filter(r=>r.margin>0)],['Losses',rows.filter(r=>r.margin<0)]];
 const trend=c.groups[1].length===n?signed(c.samples[0].margin-c.samples[1].margin)+' margin change vs previous '+n:'Latest '+c.groups[0].length+' finals';
 const partial=rows.filter(g=>g.partial).length,only=rows.length-partial-s.covered;
 const coverage=s.covered===rows.length?'':'<p class="growth-note"><b>'+s.covered+' of '+rows.length+' finals have matching stats.</b> '+[only?only+' score only':'',partial?partial+' with gaps or a different score':''].filter(Boolean).join(' · ')+'. All finals count toward the record.</p>';
 let html=coverage+cards(tile('Record',s.record,streak.current+' streak'),tile('Scored',dec(s.scored),'per game'),tile('Allowed',dec(s.allowed),'per game'),tile('Margin',signed(s.margin),'per game'))+
  lens(rows,false)+periodReview(shots)+'<h3>Final margins · '+esc(trend)+'</h3>'+chart(rows,false)+feedback(c,n,false)+(s.covered?efficiency(s):'')+leaders(people)+
  '<h3>Team splits</h3>'+table(['Split','Games','Record','For','Against','Margin'],lines.filter(([,g])=>g.length).map(([k,g])=>{
   const r=snapshot(g);return [k,g.length,r.record,dec(r.scored),dec(r.allowed),signed(r.margin)];
  }))+'<p>Best win streak · '+streak.best+' &nbsp; / &nbsp; Close games · '+(close.length?snapshot(close).record:'None')+'</p>';
 if(s.covered){
  const patterns=scoringPatterns(rows);
  const repeated=patterns.filter(p=>p.n>=3&&Math.max(p.ahead,p.behind)*3>=p.n*2)
   .sort((a,b)=>Math.abs(b.average)-Math.abs(a.average));
  const signal=repeated[0];
  if(signal)html+='<p><strong>'+signal.label+'</strong> · '+(signal.ahead>signal.behind?'Ahead':'Behind')+' in '+Math.max(signal.ahead,signal.behind)+' of '+signal.n+' scored logs.</p>';
  html+=fold('Where the margin came from',table(['Points per game','Net','In wins','In losses','Ahead','Behind'],
   patterns.map(p=>[p.label,signed(p.average),signed(p.wins),signed(p.losses),p.ahead,p.behind]))+'<p>Net points in each category across '+s.covered+' matching finals. Wins and losses show averages within each group.</p>');
  const groups=[['All',s],['Latest',c.samples[0]],['Previous',c.samples[1]]].filter(([,g])=>g.covered);
  html+=fold('Shooting comparison · '+s.covered+' matching finals',table(['Group','Games',...shotHead],groups.flatMap(([label,g])=>['our','their'].map(k=>[label+(k==='our'?' · Us':' · Opp'),g.covered,...shooting(g[k])]))));
 }
 return html+fold('Game log · '+rows.length,table(['Date','Opponent','Site','Final','Source'],rows.map(g=>[g.day,g.opponent,g.site,g.us+'–'+g.them,g.source+(g.partial?' · Partial':'')])));
}
function goalPanel(){
 return fold('Check a player goal','<div class="growth-tools"><label>Stat<select data-stat>'+
  Object.entries(focuses).map(([k,label])=>'<option value="'+k+'">'+label+'</option>').join('')+
  '</select></label><label>At least per game<input type="number" inputmode="numeric" min="1" max="99" placeholder="Enter a number" data-goal></label></div>'+
  '<div data-check role="status"></div><p>Counts recorded credits in complete games. A missing credit can lower the count. This check resets when you close the report.</p>');
}
function playerCard(p,n,total,metric,compare,rows,shots){
 const log=fold('Player game log · '+p.rows.length,table(['Date','Opponent','#','PTS','REB','AST','TO','FG','FT','Source'],p.rows.map(r=>[r.day,r.opponent,r.jersey,r.pts,r.oreb+r.dreb,r.ast,r.to,r.fg+'/'+r.fga,r.ft+'/'+r.fta,r.source+(r.partial?' · Partial':'')])));
 if(!rows.length)return '<p>No complete games with credits. Review the recorded entries below.</p>'+log;
 const s=totals(rows),c=comparison(rows,n,true);
 const groups=[['All',rows],['Latest',c.groups[0]],['Previous',c.groups[1]]].filter(([,g])=>g.length);
 const high=Math.max(...rows.map(r=>r.pts));
 const top=rows.find(r=>r.pts===high);
 return '<div class="profile-heading"><div><b>'+esc(p.label)+'</b><small>'+esc([...new Set(rows.map(r=>'#'+r.jersey))].join(' · '))+' / '+high+' PTS high vs '+esc(top.opponent)+'</small></div><button data-map>Shot chart →</button></div><p>'+rows.length+' of '+total+' finals with complete credits · '+(p.linked?'Linked player across jersey changes':'Jersey and recorded name only · check for number reuse')+'</p>'+
  cards(tile('Points',dec(s.pts/rows.length),s.pts+' total'),tile('Rebounds',dec((s.oreb+s.dreb)/rows.length),s.oreb+' OREB · '+s.dreb+' DREB'),
  tile('Assists',dec(s.ast/rows.length),s.ast+' AST · '+s.to+' TO'),tile('True shooting',pct(rates(s).ts),pct(rates(s).efg)+' eFG'))+
  '<div class="growth-tools"><label>Recent performance<select data-metric>'+Object.keys(metrics).map(k=>'<option '+(metric===k?'selected':'')+'>'+k+'</option>').join('')+'</select></label></div>'+
  chart(rows,metric)+feedback(c,n,true)+lens(rows,true)+periodReview(shots,p.key)+fold('Wins, losses and close games',splits(rows,n,true))+scoringMix(s)+
  compare+goalPanel()+'<h3>Development · per credited game</h3>'+table(['Group','Games','PTS','REB','AST','TO','STL','BLK','PF'],groups.map(([label,g])=>{
   const t=totals(g);return [label,g.length,...[t.pts,t.oreb+t.dreb,t.ast,t.to,t.stl,t.blk,t.foul].map(v=>dec(v/g.length))];
  }))+'<h3>Shooting profile</h3>'+table(['Group',...shotHead],groups.map(([label,g])=>[label,...shooting(totals(g))]))+
  '<p>Three-point share · '+pct(rates(s).mix)+' of shots &nbsp; / &nbsp; Assists per turnover · '+dec(rates(s).ratio)+'</p>'+
  log;
}
export function mountGrowth(root,rows,name,legacy){
 let view='Team',index=0,n=3,metric='Points',peer=null,rank='PTS',sheet=false;
 const shots=seasonShots(rows);
 const people=profiles(rows),goals=new Map();
 function updateGoal(){
  const stat=body.querySelector('[data-stat]').value,input=body.querySelector('[data-goal]');
  goals.set(index,{stat,value:input.value});
  const m=milestone(people[index].rows,stat,input.valueAsNumber,n);
  const result=body.querySelector('[data-check]');
  if(!m||!m.all.count){
   result.textContent=!m?'Enter a whole number from 1 to 99.':'No complete games with credits.';
   return;
  }
  const hit=g=>g.count?g.hits+' / '+g.count:'—';
  result.innerHTML=cards(tile('Reached',hit(m.all),focuses[stat]+' ≥ '+input.value),tile('Latest',hit(m.latest),dec(m.latest.average)+' avg'),
   tile('Previous',hit(m.prior),dec(m.prior.average)+' avg'),tile('Current streak',m.streak,'games'));
 }
 const buttons=['Team','Players','Roster','Shot chart',...(legacy?['Tracker detail']:[])];
 const tabs=document.createElement('div'),body=document.createElement('section');
 tabs.className='growth-tabs';body.className='growth';
 root.append(tabs,body);
 if(legacy)root.append(legacy);
 tabs.innerHTML=buttons.map(label=>'<button type="button">'+label+'</button>').join('');
 function go(tab,i){
  view=tab;sheet=false;
  if(i!=null){index=i;peer=null;}
  draw(tab==='Shot chart'&&i!=null?people[i]:null);
  tabs.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  root.closest('dialog')?.scrollTo(0,0);
 }
 function draw(shooter){
  for(const b of tabs.children)b.setAttribute('aria-pressed',b.textContent===view);
  if(legacy)legacy.hidden=view!=='Tracker detail';
  body.hidden=view==='Tracker detail';
  if(body.hidden)return;
  if(view==='Shot chart')return mountShots(body,shots,rows,people,name,shooter,i=>go('Players',i));
  const player=view==='Players';
  const title='<div class="growth-title"><small>'+esc(name)+' · '+esc(rows.at(-1).day)+' → '+esc(rows[0].day)+'</small><h2>';
  if(view==='Roster'){
   body.innerHTML=title+'Roster comparison</h2></div>'+roster(rows,people,rank);
   mast(body,name);
   body.querySelectorAll('[data-leader]').forEach(b=>b.onclick=()=>go('Players',Number(b.dataset.leader)));
   return;
  }
  if(player&&!people.length){body.innerHTML='<p>Credit a player in a completed game to see their development.</p>';return;}
  const sample=player?playerSample(rows,people[index].key):rows;
  if(sheet){
   body.innerHTML=title+esc(player?people[index].label:name)+' · Staff brief</h2></div>'+
    '<div class="growth-tools"><button data-back>← Back</button><button data-print>Print / PDF</button></div>'+
    (player&&!people[index].linked?'<small>Jersey and recorded name only · check for reuse</small>':'')+brief(sample,n,player);
   mast(body,name);
   body.querySelector('[data-print]').onclick=()=>window.print();
   body.querySelector('[data-back]').onclick=()=>{sheet=false;draw();body.querySelector('[data-brief]').focus();};
   body.querySelector('[data-back]').focus();
   root.closest('dialog')?.scrollTo(0,0);
   return;
  }
  body.innerHTML=title+(player?'Player development':'Season overview')+'</h2></div>'+
   '<div class="growth-tools">'+(player?'<label>Player<select data-person>'+people.map((p,i)=>'<option value="'+i+'" '+(index===i?'selected':'')+'>'+esc(p.label)+(p.linked?' · linked':'')+'</option>').join('')+'</select></label>':'')+
   '<label>Compare<select data-size>'+[3,5].map(k=>'<option value="'+k+'" '+(k===n?'selected':'')+'>Latest '+k+' vs previous '+k+'</option>').join('')+'</select></label>'+(sample.length?'<button type="button" data-brief>Staff brief</button>':'')+'<button type="button" data-print>Print / PDF</button></div>'+
   (player?playerCard(people[index],n,rows.length,metric,comparePlayers(people,index,peer),sample,shots):team(rows,n,people,shots))+
   '<p class="growth-note">Latest '+n+' vs previous '+n+' · '+(player?'Averages and comparisons exclude partial logs. All recorded credits remain in the game log. Untracked stats may understate totals.':'All selected dates, including score-only results. Use the date range to separate seasons. Shooting uses logs matching the final with no known gaps.')+'</p>'+
   fold('How to read this', '<p>Charts show up to ten recent entries, oldest first. Shooting signals need a 5 percentage point shift and 10 or more attempts per group. Team signals require complete scoring in both groups. Player rebounds, assists and combined steals and blocks need an average of at least one credit per game in both groups and a change of one per game. These are recorded counts, without a minutes adjustment. Same-day games use schedule ID order. Effective FG weights made threes by 1.5. True shooting divides points by twice (field goal attempts + 0.44 × free throw attempts). A dash means no denominator. Use dates to separate seasons.</p>');
  const bars=body.querySelectorAll('[data-point]');
 mast(body,name);
  const open=body.querySelector('[data-brief]');
  if(open)open.onclick=()=>{sheet=true;draw();};
  bars.forEach(b=>b.onclick=()=>{
   bars.forEach(t=>t.setAttribute('aria-pressed',String(t===b)));
   body.querySelector('.trend-caption').textContent=b.dataset.point;
  });
  bars[bars.length-1]?.click();
  body.querySelectorAll('[data-leader]').forEach(b=>b.onclick=()=>go('Players',Number(b.dataset.leader)));
  if(player&&sample.length)body.querySelector('[data-map]').onclick=()=>go('Shot chart',index);
  if(player&&goals.has(index)){
   const goal=goals.get(index);
   body.querySelector('[data-stat]').value=goal.stat;
   body.querySelector('[data-goal]').value=goal.value;
   body.querySelector('[data-goal]').closest('details').open=true;
   updateGoal();
  }
  body.querySelector('[data-print]').onclick=()=>window.print();
 }
 tabs.onclick=e=>{if(e.target.tagName==='BUTTON'){go(e.target.textContent);}};
 body.oninput=e=>{if(e.target.hasAttribute('data-goal'))updateGoal();};
 body.onchange=e=>{
  if(view==='Shot chart')return;
  if(e.target.hasAttribute('data-rank')){
   rank=e.target.value;draw();body.querySelector('[data-rank]').focus({preventScroll:true});return;
  }
  if(e.target.hasAttribute('data-peer')){
   peer=e.target.value===''?null:Number(e.target.value);draw();
   const select=body.querySelector('[data-peer]');
   select.closest('details').open=true;select.focus({preventScroll:true});return;
  }
  if(e.target.hasAttribute('data-metric')){
   metric=e.target.value;draw();body.querySelector('[data-metric]').focus({preventScroll:true});return;
  }
  if(e.target.hasAttribute('data-stat')){updateGoal();return;}
  if(e.target.hasAttribute('data-goal'))return;
  const person=e.target.hasAttribute('data-person');
  if(person){index=Number(e.target.value);peer=null;}else n=Number(e.target.value);
  draw();body.querySelector(person?'[data-person]':'[data-size]').focus({preventScroll:true});
 };
 draw();
}
