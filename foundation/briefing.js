import {snapshot,totals,rates,divide,scoringPatterns} from './growth.js';

// Match credits inside each game. Opponent and date alone cannot identify a doubleheader.
export function playerSample(rows,key){
 return rows.flatMap(g=>{
  if(!g.teams||g.partial)return [];
  const credits=g.people.filter(p=>p.key===key);
  if(credits.length!==1)return [];
  const p=credits[0];
  if(!Object.values(totals([p])).some(v=>v>0))return [];
  return [{...p,day:g.day,opponent:g.opponent,margin:g.margin,site:g.site,team:g.teams[0],source:g.source}];
 });
}
export function production(rows){
 const t=totals(rows),n=rows.length;
 const avg=v=>divide(v,n);
 return {G:n,PTS:avg(t.pts),REB:avg(t.oreb+t.dreb),AST:avg(t.ast),TO:avg(t.to),STL:avg(t.stl),BLK:avg(t.blk),
  '3PM':avg(t.three),'eFG':rates(t).efg,'TS':rates(t).ts};
}
export function contribution(sample){
 const t=totals(sample),team=totals(sample.map(p=>p.team));
 const ordered=sample.map(p=>p.pts).sort((a,b)=>a-b),mid=Math.floor(sample.length/2);
 const median=sample.length%2?ordered[mid]:sample.length?(ordered[mid-1]+ordered[mid])/2:null;
 const shares=[['Points','pts'],['Shots','fga'],['FT attempts','fta']].map(([label,k])=>[label,t[k],team[k],divide(t[k],team[k])]);
 const doubles=sample.filter(p=>[p.pts,p.oreb+p.dreb,p.ast,p.stl,p.blk].filter(v=>v>=10).length>=2).length;
 return {median,shares,doubles};
}
export function marginDrivers(rows){
 const usable=rows.filter(r=>r.teams&&!r.partial);
 const cues=['Check rim finishes and paint protection on film.','Review catch-and-shoot chances and closeouts.','Compare trips to the line and missed free throws.'];
 const items=scoringPatterns(usable).map((p,i)=>({...p,cue:cues[i]}));
 const signal=items.filter(p=>p.n>=3&&p.average!==0&&(p.average>0?p.ahead:p.behind)*3>=2*p.n)
  .sort((a,b)=>Math.abs(b.average)-Math.abs(a.average))[0];
 return {items,signal};
}
export function formGroups(rows,n){
 return [['All',rows],['Last '+n,rows.slice(0,n)],['Prior '+n,rows.slice(n,n*2)],
  ['Wins',rows.filter(r=>r.margin>0)],['Losses',rows.filter(r=>r.margin<0)],
  ['Within 5',rows.filter(r=>Math.abs(r.margin)<=5)]].filter(([,g])=>g.length);
}

const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const num=v=>v==null?'—':v.toFixed(1);
const pct=v=>v==null?'—':num(v*100)+'%';
const sign=v=>v==null?'—':(v>0?'+':'')+num(v);
const format=(k,v)=>['TS','eFG'].includes(k)?pct(v):k==='G'?v:num(v);
const width=v=>Math.min(100,Math.max(0,v*100));
function grid(headers,rows){
 return '<div class="scroll-table" tabindex="0"><table><thead><tr>'+headers.map(k=>'<th>'+esc(k)+'</th>').join('')+'</tr></thead><tbody>'+
 rows.map(r=>'<tr>'+r.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
export function lens(rows,player){
 if(!rows.length)return '';
 if(player){
  const {shares,median,doubles}=contribution(rows);
  return '<div class="lens"><small>PLAYER ROLE · '+rows.length+' CREDITED</small><h3>'+num(median)+' median points · '+doubles+' double-doubles</h3>'+
   shares.map(([k,a,b,v])=>'<div class="lens-row"><b>'+k+'</b><div><i style="width:'+width(v)+'%"></i></div><strong>'+pct(v)+'</strong><small>'+a+' / '+b+'</small></div>').join('')+
   '<p>Share of team totals in the same games. Includes only complete scoring logs with a player credit.</p></div>';
 }
 const {items,signal}=marginDrivers(rows);
 if(!items[0].n)return '<p>Score-only results count toward the record. A matching scoring log unlocks the margin breakdown.</p>';
 const peak=Math.max(1,...items.map(p=>Math.abs(p.average)));
 return '<div class="lens"><small>SCORING MARGIN · '+items[0].n+' MATCHING FINALS</small><h3>'+
  (signal?signal.label+' · '+(signal.average>0?'ahead':'behind')+' in '+(signal.average>0?signal.ahead:signal.behind)+' of '+signal.n:'Where we gain and give up points')+'</h3>'+
  items.map(p=>'<div class="lens-row"><b>'+p.label+'</b><div class="axis"><i class="'+(p.average<0?'minus':'')+'" style="width:'+width(Math.abs(p.average)/peak/2)+'%"></i></div><strong>'+sign(p.average)+'</strong><small>pts / game</small></div>').join('')+
  '<p>'+(signal?signal.cue:'Net points per game. A recurring edge needs at least three logs and the same direction in two thirds of them.')+'</p></div>';
}
export function roster(rows,people,sort){
 const keys=Object.keys(production([]));
 const list=people.map((p,i)=>({p,i,line:production(playerSample(rows,p.key))})).filter(r=>r.line.G);
 list.sort((a,b)=>(b.line[sort]??-1)-(a.line[sort]??-1)||a.i-b.i);
 if(!list.length)return '<p>No complete scoring logs with player credits yet.</p>';
 return '<div class="growth-tools"><label>Rank by<select data-rank>'+keys.map(k=>'<option '+(k===sort?'selected':'')+'>'+k+'</option>').join('')+'</select></label></div>'+
 '<p>Per credited game · tap a name for the profile. Shooting percentages use pooled attempts.</p>'+
 '<div class="scroll-table rotation-table" tabindex="0"><table><thead><tr><th>Player</th>'+keys.map(k=>'<th>'+k+'</th>').join('')+'</tr></thead><tbody>'+
 list.map(({p,i,line})=>'<tr><td><button data-leader="'+i+'">'+esc(p.label)+'</button></td>'+keys.map(k=>'<td '+(k===sort?'class="ranked"':'')+'>'+format(k,line[k])+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+
 '<p>G counts complete logs with credits. Untracked categories may understate totals. Check for jersey reuse before comparing unlinked players.</p>';
}
export function splits(rows,n,player){
 const groups=formGroups(rows,n);
 if(player){
  const keys=['G','PTS','REB','AST','TO','eFG','TS'];
  return grid(['Split',...keys],groups.map(([label,g])=>{
   const line=production(g);return [label,...keys.map(k=>format(k,line[k]))];
  }));
 }
 return grid(['Split','G','W–L','For','Opp','Net','eFG','Opp eFG'],groups.map(([label,g])=>{
  const s=snapshot(g);
  return [label,g.length,s.record,num(s.scored),num(s.allowed),sign(s.margin),pct(rates(s.our).efg),pct(rates(s.their).efg)];
 }));
}
export function brief(rows,n,player){
 const t=player?totals(rows):snapshot(rows).our;
 const games=rows.slice(0,5).map(r=>[r.day,r.opponent,(r.margin>0?'W':r.margin<0?'L':'T')+' '+Math.abs(r.margin),
  ...player?[r.pts,r.oreb+r.dreb,r.ast,r.fg+'/'+r.fga,r.to]:[r.us,r.them,r.site,r.teams?pct(rates(r.teams[0]).efg):'—']]);
 const shot=(m,a)=>a?m+'/'+a+' · '+pct(m/a):'—';
 return '<div class="staff-sheet">'+lens(rows,player)+'<h3>Performance splits</h3>'+splits(rows,n,player)+
 '<h3>Shooting · pooled attempts</h3>'+grid(['2PT','3PT','FT','True shooting'],[[shot(t.fg-t.three,t.fga-t.threes),shot(t.three,t.threes),shot(t.ft,t.fta),pct(rates(t).ts)]])+
 '<h3>Latest games</h3>'+grid(['Date','Opponent','Margin',...player?['PTS','REB','AST','FG','TO']:['For','Opp','Site','eFG']],games)+
 '<p>'+(player?'Complete credited games only. A missing credit can lower totals.':'Record includes score-only results. Shooting uses matching finals.')+' A dash means unavailable.</p></div>';
}

// Keep period numbers as recorded. Programs may mix halves, quarters and overtime.
export function periodLines(shots,key){
 const groups=new Map();
 for(const s of shots){
  if(key&&(s.side!==0||s.key!==key))continue;
  if(!groups.has(s.period))groups.set(s.period,[[],[]]);
  groups.get(s.period)[s.side].push(s);
 }
 function line(attempts){
  const makes=attempts.filter(s=>s.made);
  const points=makes.reduce((n,s)=>n+s.value,0);
  return {fg:makes.length+'/'+attempts.length,three:attempts.filter(s=>s.value===3).length,
   points,perShot:divide(points,attempts.length)};
 }
 return [...groups].sort(([a],[b])=>(a??Infinity)-(b??Infinity)).map(([period,[ours,theirs]])=>({
  period,ours:line(ours),theirs:line(theirs)
 }));
}
export function periodReview(shots,key){
 const lines=periodLines(shots,key);
 if(!lines.length)return '';
 const headers=key?['Period','FG','3PA','FG points','Pts / shot']:['Period','FG','Pts / shot','Opp FG','Opp pts / shot','FG margin'];
 const rows=lines.map(({period,ours:a,theirs:b})=>[period?'P'+period:'Unknown',a.fg,
  ...key?[a.three,a.points,num(a.perShot)]:[num(a.perShot),b.fg,num(b.perShot),sign(a.points-b.points)]]);
 return '<details><summary>Shooting by period</summary>'+grid(headers,rows)+
 '<p>All recorded field goals, including shots without a location. Free throws excluded. Periods use the number recorded in each game. Use the date filter to separate different game formats.</p></details>';
}
