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
function chart(rows,player){
 const recent=rows.slice(0,10).reverse();
 const max=Math.max(1,...recent.map(r=>player?r.pts:Math.abs(r.margin)));
 return '<div class="growth-chart">'+recent.map(r=>{
  const v=player?r.pts:r.margin;
  const value=(!player&&v>0?'+':'')+v;
  return '<div title="'+esc(r.day+' · '+r.opponent)+'"><b>'+value+'</b><i class="'+(v<0?'down':'')+'" style="height:'+Math.max(2,45*Math.abs(v)/max)+'px"></i><small>'+esc(r.day.slice(5))+'</small></div>';
 }).join('')+'</div>';
}
function feedback(c,n,player){
 if(c.groups[1].length<n)return '<p>Need '+(2*n-c.groups[1].length-c.groups[0].length)+' more '+(player?'complete games with credits':'finals')+' for two groups of '+n+'.</p>';
 const shifts=c.changes.filter(x=>x[2]==='pp'&&Math.abs(x[1])+1e-8>=5).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]));
 shifts.push(...c.changes.filter(x=>x[2]==='per game').sort((a,b)=>Math.abs(b[1])-Math.abs(a[1])));
 const describe=x=>x[2]==='pp'?pct(x[3])+' → '+pct(x[4]):dec(x[3])+' → '+dec(x[4])+' per game';
 const best=shifts.find(x=>x[1]>0),review=shifts.find(x=>x[1]<0);
 if(!best&&!review)return '<p>No clear shooting shift. Check shot volume and coverage in each group.</p>';
 return '<div class="growth-reads">'+[best,review].map((x,i)=>x?'<div><small>'+(i?'REVIEW':'BUILD ON')+'</small><strong>'+esc(x[0])+'</strong>'+describe(x)+'</div>':'').join('')+'</div>';
}
function team(rows,n){
 const s=snapshot(rows),streak=runs(rows);
 const c=comparison(rows,n,false);
 const close=rows.filter(r=>Math.abs(r.margin)<=5);
 const lines=[['All',rows],['Latest '+n,c.groups[0]],['Previous '+n,c.groups[1]],['Within 5 at final',close],
  ...['Home','Away','Neutral'].map(k=>[k,rows.filter(r=>r.site===k)]),['Wins',rows.filter(r=>r.margin>0)],['Losses',rows.filter(r=>r.margin<0)]];
 const trend=c.groups[1].length===n?signed(c.samples[0].margin-c.samples[1].margin)+' margin change vs previous '+n:'Latest '+c.groups[0].length+' finals';
 let html=cards(tile('Record',s.record,streak.current+' streak'),tile('Scored',dec(s.scored),'per game'),tile('Allowed',dec(s.allowed),'per game'),tile('Margin',signed(s.margin),'per game'))+
  '<h3>Final margins · '+esc(trend)+'</h3>'+chart(rows,false)+feedback(c,n,false)+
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
function playerCard(p,n,total){
 const rows=p.rows,s=totals(rows),c=comparison(rows,n,true);
 const groups=[['All',rows],['Latest',c.groups[0]],['Previous',c.groups[1]]].filter(([,g])=>g.length);
 const high=Math.max(...rows.map(r=>r.pts));
 const top=rows.find(r=>r.pts===high);
 return '<h3>'+esc(p.label)+'</h3><p>'+rows.length+' of '+total+' finals with credits · '+(p.linked?'Linked player across jersey changes':'Jersey and recorded name only · check for number reuse')+'</p>'+
  cards(tile('Points',dec(s.pts/rows.length),s.pts+' total'),tile('Rebounds',dec((s.oreb+s.dreb)/rows.length),s.oreb+' OREB · '+s.dreb+' DREB'),
  tile('Assists',dec(s.ast/rows.length),s.ast+' AST · '+s.to+' TO'),tile('True shooting',pct(rates(s).ts),pct(rates(s).efg)+' eFG'))+
  '<h3>Credited points'+(high?' · High of '+high+' vs '+esc(top.opponent):'')+'</h3>'+chart(rows,true)+feedback(c,n,true)+
  goalPanel()+'<h3>Development · per credited game</h3>'+table(['Group','Games','PTS','REB','AST','TO','STL','BLK','PF'],groups.map(([label,g])=>{
   const t=totals(g);return [label,g.length,...[t.pts,t.oreb+t.dreb,t.ast,t.to,t.stl,t.blk,t.foul].map(v=>dec(v/g.length))];
  }))+'<h3>Shooting profile</h3>'+table(['Group',...shotHead],groups.map(([label,g])=>[label,...shooting(totals(g))]))+
  '<p>Three-point share · '+pct(rates(s).mix)+' of shots &nbsp; / &nbsp; AST per turnover · '+dec(rates(s).ratio)+'</p>'+
  fold('Player game log · '+rows.length,table(['Date','Opponent','#','PTS','REB','AST','TO','FG','FT','Source'],rows.map(r=>[r.day,r.opponent,r.jersey,r.pts,r.oreb+r.dreb,r.ast,r.to,r.fg+'/'+r.fga,r.ft+'/'+r.fta,r.source+(r.partial?' · Partial':'')])));
}
export function mountGrowth(root,rows,name,legacy){
 let view='Team',index=0,n=3;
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
 const buttons=['Team','Players',...(legacy?['Tracker detail']:[])];
 const tabs=document.createElement('div'),body=document.createElement('section');
 tabs.className='growth-tabs';body.className='growth';
 root.append(tabs,body);
 if(legacy)root.append(legacy);
 tabs.innerHTML=buttons.map(label=>'<button type="button">'+label+'</button>').join('');
 function draw(){
  for(const b of tabs.children)b.setAttribute('aria-pressed',b.textContent===view);
  if(legacy)legacy.hidden=view!=='Tracker detail';
  body.hidden=view==='Tracker detail';
  if(body.hidden)return;
  const player=view==='Players';
  if(player&&!people.length){body.innerHTML='<p>Credit a player in a completed game to see their development.</p>';return;}
  body.innerHTML='<div class="growth-title"><small>'+esc(name)+' · '+esc(rows.at(-1).day)+' → '+esc(rows[0].day)+'</small><h2>'+(player?'Player development':'Season overview')+'</h2></div>'+
   '<div class="growth-tools">'+(player?'<label>Player<select data-person>'+people.map((p,i)=>'<option value="'+i+'" '+(index===i?'selected':'')+'>'+esc(p.label)+(p.linked?' · linked':'')+'</option>').join('')+'</select></label>':'')+
   '<label>Compare<select data-size>'+[3,5].map(k=>'<option value="'+k+'" '+(k===n?'selected':'')+'>Latest '+k+' vs previous '+k+'</option>').join('')+'</select></label><button type="button" data-print>Print / PDF</button></div>'+
   (player?playerCard(people[index],n,rows.length):team(rows,n))+
   '<p class="growth-note">Latest '+n+' vs previous '+n+' · '+(player?'Only games with recorded credits count. All includes partial games. Comparisons exclude partial games. Untracked stats may understate totals.':'All selected dates, including score-only results. Use the date range to separate seasons. Shooting uses logs matching the final with no known gaps.')+'</p>'+
   fold('How to read this', '<p>Charts show up to ten recent entries, oldest first. Shooting signals need a 5 percentage point shift and 10 or more attempts per group. Team signals require complete scoring in both groups. Player rebounds, assists and combined steals and blocks need an average of at least one credit per game in both groups and a change of one per game. These are recorded counts, without a minutes adjustment. Same-day games use schedule ID order. Effective FG weights made threes by 1.5. True shooting divides points by twice (field goal attempts + 0.44 × free throw attempts). A dash means no denominator. Use dates to separate seasons.</p>');
  if(player&&goals.has(index)){
   const goal=goals.get(index);
   body.querySelector('[data-stat]').value=goal.stat;
   body.querySelector('[data-goal]').value=goal.value;
   body.querySelector('[data-goal]').closest('details').open=true;
   updateGoal();
  }
  body.querySelector('[data-print]').onclick=()=>window.print();
 }
 tabs.onclick=e=>{if(e.target.tagName==='BUTTON'){view=e.target.textContent;draw();}};
 body.oninput=e=>{if(e.target.hasAttribute('data-goal'))updateGoal();};
 body.onchange=e=>{
  if(e.target.hasAttribute('data-stat')){updateGoal();return;}
  if(e.target.hasAttribute('data-goal'))return;
  const person=e.target.hasAttribute('data-person');
  if(person)index=Number(e.target.value);else n=Number(e.target.value);
  draw();body.querySelector(person?'[data-person]':'[data-size]').focus({preventScroll:true});
 };
 draw();
}
