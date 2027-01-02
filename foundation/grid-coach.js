import {ledger} from './grid-analysis.js';
import {sideline,coordinator,halfFocus} from './grid-sideline.js';
import {summarize,redZone,kicks,sample,firstHalf,playLabel,downs,distance,windows,repeatedPattern} from './grid-intel.js';
import {period} from './gridiron.js';
import {identity,jersey} from './grid-players.js';

const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const pct=(n,d)=>d?Math.round(n*100/d)+'%':'—';
const fraction=(n,d)=>d?n+' of '+d:'—';
const ratio=(n,d)=>d?n+'/'+d:'—';
const unitNames=['Offense','Defense','Special teams','Halftime'];
const modules=['Down & distance','Run vs. pass','Big plays','Red zone','Pressure','Play tags','Key players','Recent plays','Repeated pattern','Coordinator insights'];
const small=n=>n>0&&n<5?' · Small sample':'';
const strip=(title,body)=>'<section class="gi-card"><h3>'+title+'</h3>'+body+'</section>';
const metric=(title,value,detail='')=>'<div class="gi-value"><span>'+title+'</span><strong>'+value+'</strong><span>'+detail+'</span></div>';
function options(id,list,value,label){
 return '<label>'+label+'<select data-gi="'+id+'">'+list.map(v=>'<option'+(value===v?' selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>';
}
function evidence(rows){
 return '<div class="gi-evidence">'+rows.slice().reverse().map(r=>'<p>'+esc(playLabel(r))+'</p>').join('')+'</div>';
}
function detail(label,rows,key){
 if(!rows.length)return '';
 const a=summarize(rows);
 return '<details data-fold="'+esc(key)+'"><summary><b>'+esc(label)+'</b><span>'+a.runs+' run · '+a.passes+' pass'+(a.n>a.known?' · '+(a.n-a.known)+' unknown':'')+'</span><span>'+a.avg+' yd/play</span></summary>'+
  '<p>'+fraction(a.wins,a.n)+' successful for the offense · '+a.big+' explosive'+small(a.n)+'</p>'+evidence(rows)+'</details>';
}
function group(rows,fn,order){
 const groups=new Map();
 for(const r of rows){
  const key=fn(r);if(!key)continue;
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(r);
 }
 return order?order.filter(k=>groups.has(k)).map(k=>[k,groups.get(k)]):[...groups];
}
function patternLabel(p){
 return esc(p.label)+' · '+p.count+' of '+p.total+' were '+p.kind+' · '+p.avg+' yd per '+(p.kind==='runs'?'run':'dropback');
}
function tendency(rows){
 const a=summarize(rows);
 if(!a.known)return '<p>No run or pass recorded yet</p>';
 if(a.known<5)return '<div class="gi-mix"><strong>'+a.runs+(a.runs===1?' run':' runs')+'</strong><strong>'+a.passes+(a.passes===1?' dropback':' dropbacks')+'</strong></div><p>Small sample · '+a.known+' classified snaps</p>';
 return '<div class="gi-mix"><strong>Run '+pct(a.runs,a.known)+'</strong><strong>Pass '+pct(a.passes,a.known)+'</strong></div>'+
  '<div class="gi-meter"><div style="width:'+pct(a.runs,a.known)+'"></div></div>'+
  '<p>'+a.runs+' runs · '+a.passes+' dropbacks'+(a.n>a.known?' · '+(a.n-a.known)+' unclassified':'')+small(a.known)+'</p>';
}
function dashboard(rows,state,side,range,hidden,roster,final,down,band){
 const a=summarize(rows),third=summarize(rows.filter(r=>r.down===3)),fourth=summarize(rows.filter(r=>r.down===4));
 let html=sideline(rows,state,side,range,final)+
 '<div class="gi-values">'+metric(side?'Yards allowed / play':'Yards per play',a.avg,a.yards+' yd · '+a.n+' plays')+metric(side?'Stop rate':'Success rate',pct(side?a.n-a.wins:a.wins,a.n),fraction(side?a.n-a.wins:a.wins,a.n))+
 metric('3rd down',ratio(side?third.n-third.converted:third.converted,third.n),side?'Stopped':'Converted')+metric('4th down',ratio(side?fourth.n-fourth.converted:fourth.converted,fourth.n),side?'Stopped':'Converted')+'</div>';
 if(!hidden.includes(9))html+=coordinator(rows,state,side,range,final);
 const add=(i,body)=>{if(!hidden.includes(i))html+='<details class="gi-card sc-module" data-fold="module'+side+'-'+i+'"><summary>'+modules[i]+'</summary>'+body+'</details>';};
 const pattern=repeatedPattern(rows);
 if(pattern)add(8,'<details data-fold="pattern"><summary><b>'+patternLabel(pattern)+'</b></summary><p>At least 4 classified snaps with 75% or more of one type.</p>'+evidence(pattern.rows)+'</details>');
 const subset=rows.filter(r=>(down==='All downs'||downs[r.down]===down)&&(band==='All distances'||distance(r.need)===band));
 add(0,'<div class="gi-options">'+options('down',['All downs',...downs.slice(1)],down,'Down')+options('band',['All distances','1–3','4–6','7+'],band,'Yards to go')+'</div>'+
  (subset.length?group(subset,r=>r.down,[1,2,3,4]).map(([n,list])=>{
   const b=summarize(list);
   return detail(downs[n]+(n>2?' · '+ratio(b.converted,b.n)+' converted':''),list,'down'+n);
  }).join(''):'<p>No snaps match these filters.</p>'));
 add(1,tendency(rows)+detail('Runs',rows.filter(r=>r.run),'runs')+detail('Dropbacks',rows.filter(r=>r.pass),'drop')+
  '<p>Dropbacks include sacks and interceptions. Lost fumbles have no confirmed play type.</p>');
 const big=rows.filter(r=>r.explosive);
 add(2,'<p>'+a.big+' explosive plays · '+a.negative+' losses · '+a.turnovers+' giveaways</p>'+detail('Run 10+ or pass 20+',big,'explosive')+
  detail('Yards lost',rows.filter(r=>r.gain<0),'loss')+detail('Giveaways',rows.filter(r=>r.turnover),'lost'));
 if(range!=='Last 10'){
  const z=redZone(state,side,range);
  add(3,'<p>'+z.n+' drives with a snap inside the 20 or at the 20 · '+z.td+' touchdowns · '+z.fg+' field goals</p>'+
   detail('Red-zone snaps',rows.filter(r=>r.ball>=80),'zone')+detail('Goal to go',rows.filter(r=>r.h.before.line===100),'goal'));
 }
 const pressure=rows.filter(r=>r.pressure),clean=rows.filter(r=>r.clean);
 const against=summarize(pressure);
 const protectedThrows=summarize(clean);
 add(4,'<p>'+pressure.length+' pressured dropbacks · '+against.sacks+' sacks · '+against.completions+' completions · '+against.turnovers+' interceptions</p>'+
  detail('Pressured · '+fraction(against.converted,against.n)+' moved the chains or scored',pressure,'pressure')+
  detail('Clean pocket · '+fraction(protectedThrows.converted,protectedThrows.n)+' moved the chains or scored',clean,'clean')+
  '<p>'+ (a.passes-pressure.length-clean.length)+' dropbacks unclassified. Sacks and credited hurries count as pressure.</p>');
 const patterns=['formation','direction','rush'].map(k=>group(rows,r=>r.tags[k]).map(([v,list])=>detail(v,list,k+v)).join('')).join('');
 add(5,patterns||'<p>Use Formation, direction &amp; pressure during play entry to see tagged situations here.</p>');
 const usage=['runner','target'].map(k=>{
  const pool=group(rows,r=>r.credit[k]&&identity(r.credit[k])).sort((a,b)=>b[1].length-a[1].length);
  return pool.slice(0,3).map(([id,list])=>{
   const name=!side&&roster.find(p=>(p.local?p.number:p.id)===id)?.name;
   return detail('#'+jersey(list[0].credit[k])+(name?' '+name:'')+' · '+list.length+(k==='runner'?' carries':' targets'),list,k+id);
  }).join('');
 }).join('');
 add(6,usage?'<p>Most credited carries and targets</p>'+usage:'<p>Add runners and intended receivers on plays to see usage.</p>');
 add(7,evidence(rows.slice(-6)));
 return html+'<p>Success requires 50% of yards needed on first down, 70% on second and a conversion on third or fourth. Field goals, punts and penalties are excluded from snap rates.</p>';
}
function special(log,state,names,range){
 return names.map((n,i)=>{
  const k=kicks(log,state,i,range);
  return strip(esc(n),'<div class="gi-values">'+metric('Field goals',ratio(k.fg,k.fg+k.fgMiss),'Made')+metric('Extra points',ratio(k.pat,k.pat+k.patMiss),'Kicks made')+
   metric('Punts',k.punts,k.kickoffs+' kickoffs')+metric('Avg. start',k.average,k.starts.length+' kicks received')+'</div>'+
   '<p>'+k.td+' return touchdowns · Average start includes punts and kickoffs without return touchdowns or onside kicks.</p>'+
   (k.kicks.length?'<details data-fold="kicks'+i+'"><summary>Kick log</summary>'+k.kicks.map(h=>'<p>'+period(h.before.q)+' · '+esc(h.type)+' '+esc(h.detail)+'</p>').join('')+'</details>':''));
 }).join('');
}
function halftime(log,state,names,school,game,rows,focus){
 const half=firstHalf(log,state);
 const lines=[['Plays',a=>a.all.n],['Net yards',a=>a.all.yards],['Yards per play',a=>a.all.avg],
  ['Runs · yards',a=>a.run.n+' · '+a.run.yards],['Dropbacks · net yards',a=>a.pass.n+' · '+a.pass.yards],
  ['Third downs converted',a=>ratio(a.third.converted,a.third.n)],['Fourth downs converted',a=>ratio(a.fourth.converted,a.fourth.n)],
  ['Explosive plays',a=>a.all.big],['Red-zone TD / trips',a=>ratio(a.zone.td,a.zone.n)],
  ['Giveaways',a=>a.all.turnovers],['Pressures faced · sacks',a=>a.pressure.n+' · '+a.all.sacks],
  ['FG made / tried',a=>ratio(a.special.fg,a.special.fg+a.special.fgMiss)],['Avg. start after kicks',a=>a.special.average]];
 return '<article class="gi-half"><section class="gi-hero"><small>'+esc(school)+' · '+esc(game.day)+'</small><h2>'+(half.complete?'Halftime report':'First half so far')+'</h2>'+
  '<div class="gi-mix">'+names.map((n,i)=>'<strong>'+esc(n)+' '+half.score[i]+'</strong>').join('')+'</div></section>'+halfFocus(rows.filter(r=>r.q<=2),focus)+
  '<table><thead><tr><th>First half</th>'+names.map(n=>'<th>'+esc(n)+'</th>').join('')+'</tr></thead><tbody>'+
  lines.map(([title,f])=>'<tr><th>'+title+'</th>'+half.teams.map(a=>'<td>'+f(a)+'</td>').join('')+'</tr>').join('')+'</tbody></table>'+
  half.teams.map((a,i)=>strip(esc(names[i])+' · '+a.run.n+' runs, '+a.pass.n+' dropbacks',
   '<p>'+a.all.negative+(a.all.negative===1?' play':' plays')+' lost yards. '+a.all.wins+' of '+a.all.n+' plays met the success target.</p>'+
   (a.pattern?'<p>'+patternLabel(a.pattern)+'</p>':'')+
   (a.big.length?'<p>Longest explosive play · '+esc(playLabel(a.big.slice().sort((x,y)=>y.gain-x.gain)[0]))+'</p>':''))).join('')+
  '<p>Pressure includes sacks, credited hurries and tagged pressure. Explosive plays gain 10+ on runs or 20+ on passes. Success requires 50% of yards needed on first down, 70% on second and a conversion on later downs. Q1 and Q2 only.</p></article>';
}
export function coachBoard({uid,program,role,names,game,school,button,brief}){
 const focus=['third','big'];
 const pref='football.coach.v1.'+JSON.stringify([uid,program]);
 let unit=Math.max(0,['Offensive coordinator','Defensive coordinator','Special teams coordinator'].indexOf(role));
 let range='Game',down='All downs',band='All distances',hidden=[],settings=false,warning='';
 try{
  const stored=JSON.parse(localStorage.getItem(pref));
  if(Array.isArray(stored?.hidden))hidden=stored.hidden.filter(i=>Number.isInteger(i)&&modules[i]);
  if([0,1,2].includes(stored?.unit))unit=stored.unit;
 }catch{}
 function save(){
  try{localStorage.setItem(pref,JSON.stringify({unit,hidden}));}
  catch{warning='Preferences will last until you close this game.';}
 }
 function change(k,v){
  if(k==='unit'){unit=+v;range='Game';down='All downs';band='All distances';settings=false;if(unit!==3)save();}
  if(k==='priority0'||k==='priority1')focus[+k.at(-1)]=v;
  if(k==='range')range=v;
  if(k==='down')down=v;
  if(k==='band')band=v;
  if(k==='settings')settings=!settings;
  if(k==='reset'){hidden=[];save();}
  if(k==='toggle'){hidden=hidden.includes(+v)?hidden.filter(i=>i!==+v):[...hidden,+v];save();}
 }
 function html(log,state,roster,final,calls){
  const snaps=ledger(game,log,calls,state);
  const nav='<div class="gd-row gi-units">'+unitNames.map((n,i)=>button('gi:unit:'+i,n,i===unit?'gd-active':'')).join('')+'</div>';
  const quick=brief?.(log,state,snaps,unit,range)||'';
  if(unit===3)return nav+quick+halftime(log,state,names,school,game,snaps,focus)+(brief?'':button('print','Print halftime report'));
  const rows=sample(snaps,unit,range);
  const subject=unit===2?'Kicking & returns':unit===1?'Our defense vs '+esc(names[1]):esc(names[0])+' offense';
  const customize=unit<2?button('gi:settings:',settings?'Done':'Customize'):'';
  return nav+'<div class="gi-options"><h3>'+subject+'</h3>'+options('range',unit===2?windows.filter(w=>w!=='Last 10'):windows,range,'Show')+customize+'</div>'+quick+
   (settings?strip('Show on this device',modules.map((m,i)=>'<label><input type="checkbox" data-gi="toggle" value="'+i+'" '+(hidden.includes(i)?'':'checked')+'> '+m+'</label>').join('')+button('gi:reset:','Show all')):'')+warning+
   (unit===2?special(log,state,names,range):rows.length?dashboard(rows,state,unit,range,hidden,roster,final,down,band):
    '<p>No scrimmage plays for this team in this time range.</p>');
 }
 return {html,change};
}
