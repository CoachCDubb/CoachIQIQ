const paths={
 season:'M4 19V9m8 10V4m8 15v-6',trends:'M3 17l6-7 4 4 8-9m-6 0h6v6',upload:'M4 15v5h16v-5M12 15V3M7 8l5-5 5 5',
 Home:'M3 10 12 3l9 7v11h-6v-7H9v7H3Z',
 'Game Day':'M3 5h18v16H3zM3 10h18M8 3v4m8-4v4m-8 8h2m4 0h2',
 History:'M3 11a9 9 0 1 1 2 7M3 4v7h6m3-4v6l4 2',
 Scouting:'M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 Practice:'M5 4h14v17H5zM9 3h6v4H9zM9 14l2 2 5-5',
 Teams:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6zM8 12l3 3 5-6',
 Players:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21q0-6 8-6t8 6',
 PlayerIQ:'M4 4h16v12H4zM9 20h6M12 16v4M10 7l5 3-5 3z',
 Staff:'M12 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM2 20q0-5 6-5t6 5m2-16q7 4 0 8m1 3q5 0 5 5',
 Settings:'M3 7h5m4 0h9M3 17h9m4 0h5M8 5h4v4H8zm4 10h4v4h-4z'
};
export function icon(name){
 return '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[name]+'"/></svg>';
}
export function gameGroups(shown,today){
 const pending=shown.filter(g=>g.us==null);
 const past=pending.filter(g=>g.day<today).reverse();
 const future=pending.filter(g=>g.day>=today);
 return {finals:shown.filter(g=>g.us!=null).reverse(),future,past};
}
export function formStrip(finals){
 const form=finals.slice(0,5).reverse();
 const avg=k=>finals.length?(finals.reduce((n,g)=>n+g[k],0)/finals.length).toFixed(1):'—';
 const count=fn=>finals.filter(g=>fn(g.us,g.them)).length;
 const ties=count((a,b)=>a===b);
 const record=[count((a,b)=>a>b),count((a,b)=>a<b),...(ties?[ties]:[])].join('–');
 const marks=form.map(g=>g.us===g.them?'T':g.us>g.them?'W':'L');
 return {record,marks,scored:avg('us'),allowed:avg('them')};
}

// Schedule rows have posted results but no reliable historical season label.
export function scoreWindow(finals,limit='all'){
 const list=limit==='all'?finals:finals.slice(0,Number(limit));
 const average=rows=>rows.length?rows.reduce((n,g)=>n+g.us-g.them,0)/rows.length:null;
 const close=list.filter(g=>Math.abs(g.us-g.them)<=5);
 const sign=g=>Math.sign(g.us-g.them);
 let streak=0;
 for(const g of list){
  if(sign(g)!==sign(list[0]))break;
  streak++;
 }
 return {...formStrip(list),count:list.length,margin:average(list),close:close.length?formStrip(close).record:'—',
  streak:streak?['L','T','W'][sign(list[0])+1]+streak:'—',chart:list.slice(0,10).reverse()};
}
export function headToHead(finals,game){
 const list=finals.filter(g=>g.team===game.team&&g.opponent===game.opponent&&g.day<=game.day);
 return {count:list.length,last:list[0],record:formStrip(list).record};
}

function chart(list,safe){
 if(!list.length)return '';
 const values=list.flatMap(g=>[g.us,g.them]);
 const min=Math.min(...values),span=Math.max(1,Math.max(...values)-min);
 const x=i=>list.length===1?270:12+i*516/(list.length-1);
 const y=v=>104-(v-min)*90/span;
 const trace=(key,color)=>`<polyline points="${list.map((g,i)=>x(i)+','+y(g[key])).join(' ')}" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round"/>`+
  list.map((g,i)=>`<circle cx="${x(i)}" cy="${y(g[key])}" data-point="${i}" r="4" stroke="var(--surface)" stroke-width="2" fill="${color}"/>`).join('');
 return `<svg id="trendPlot" viewBox="0 0 540 120" role="img" aria-label="Scores in order. ${list.map(g=>safe(g.team)+' vs '+safe(g.opponent)+' '+g.us+' to '+g.them).join(', ')}">
 <path d="M10 14H530M10 59H530M10 104H530" stroke="var(--line)" stroke-dasharray="5 6"/>
 <defs><linearGradient id="trendFill" x2="0" y2="1"><stop stop-color="var(--for)" stop-opacity=".18"/><stop offset="1" stop-color="var(--for)" stop-opacity="0"/></linearGradient></defs>
 <polygon fill="url(#trendFill)" points="${x(0)},114 ${list.map((g,i)=>x(i)+','+y(g.us)).join(' ')} ${x(list.length-1)},114"/>
 ${trace('them','var(--against)')}${trace('us','var(--for)')}</svg>`;
}
export function coachHome(finals,limit,safe){
 if(!finals.length)return '';
 const r=scoreWindow(finals,limit);
 const latest=r.chart.at(-1);
 const stat=(label,v)=>'<div><small>'+label+'</small><b>'+v+'</b></div>';
 return `<div class="coach-home"><div class="coach-top"><div><h2>Team overview</h2><small>Posted finals · all seasons</small></div>
 <select id="formWindow" aria-label="Dashboard games">${[['all','All games'],['5','Last 5'],['10','Last 10']].map(([key,label])=>'<option value="'+key+'" '+(key===limit?'selected':'')+'>'+label+'</option>').join('')}</select></div>
 <div class="coach-panels"><div class="score-history"><div class="coach-top"><strong>Scoring trend</strong><div><span>● For</span> &nbsp; <span>● Against</span></div></div>
 ${chart(r.chart,safe)}
 <div class="coach-top"><small>Tap a point to review</small><div class="form-dots" aria-label="Last five results">${r.marks.map(m=>'<i class="mark-'+m+'">'+m+'</i>').join('')}</div></div>
 <div class="score-pick"><select id="scorePick" aria-label="Review recent score">${r.chart.map(g=>'<option value="'+safe(g.id)+'" '+(g===latest?'selected':'')+'>'+safe(g.day)+' · '+safe(g.opponent)+'</option>').join('')}</select>
 <b id="scoreRead" aria-live="polite">${safe(latest.team)} ${latest.us} – ${latest.them} ${safe(latest.opponent)}</b></div></div>
 <div class="coach-stats">${stat('Record',r.record)}${stat('Streak',r.streak)}${stat('For / game',r.scored)}${stat('Against / game',r.allowed)}${stat('Avg margin',(r.margin>0?'+':'')+r.margin.toFixed(1))}${stat('Within 5 pts',r.close)}</div></div></div>`;
}
