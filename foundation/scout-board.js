import {mast} from './identity.js';
import {add,group,button,table,field} from './practice-ui.js';
import {court} from '../offline-app/dist/court.js';

const pct=v=>v==null?'—':Math.round(100*v)+'%';
const fg=s=>s.tries?s.made+'/'+s.tries:'—';
const threes=s=>s.threes?s.hit+'/'+s.threes:'—';
const areaLine=a=>a.made+'/'+a.n+' FG · '+a.pps+' pts per shot';
function metrics(root,items){
 const box=group(root,'scout-metrics');
 for(const [label,value,detail] of items){
  const cell=group(box,'scout-stat');
  add(cell,'small',label);add(cell,'b',value);add(cell,'small',detail);
 }
}
function zoneList(root,s){
 const list=group(root,'scout-zones');
 for(const a of s.areas){
  const el=group(list,'scout-zone');
  add(el,'strong',a.label);add(el,'b',a.fg);
  add(el,'small',areaLine(a));
  const meter=add(el,'i');meter.style.width=(100*a.n/s.mapped.length)+'%';
 }
 if(!s.mapped.length)add(list,'p','No shots have a recorded location for these filters.');
}
function periods(root,patterns){
 const {all,periods}=patterns;
 const picker=field(root,'Opponent shot map','shotPeriod','', [['','All periods'],...periods.map(s=>[String(s.period),'Period '+s.period])]);
 const area=group(root,'scout-map');
 function draw(){
  const s=periods.find(r=>String(r.period)===picker.value)||all;
  area.replaceChildren();
  const visual=group(area,'scout-visual');
  // Only normalized shot events with bounded numeric coordinates enter the SVG.
  visual.innerHTML=court(s.mapped);
  add(visual,'small',s.mapped.length+' of '+s.tries+' attempts mapped · ● Made   × Missed');
  zoneList(area,s);
 }
 picker.onchange=draw;draw();
 if(periods.length)table(root,['Period','Games','FG','3PT','3PT share','eFG'],periods.map(s=>
  [s.period,s.games,fg(s),threes(s),pct(s.share),pct(s.efg)]));
 add(root,'small','A game counts if the opponent took a shot in this period. Bars show how often they shot from each area, using shots with recorded locations. The arc is a guide.');
}
export function patternBoard(root,r){
 const {all,latest,prior,shifts,recurring}=r.patterns;
 if(!all.tries)return;
 metrics(root,[['Opponent eFG',pct(all.efg),fg(all)+' FG'],['3PT share',pct(all.share),threes(all)+' 3PT'],
  ['Points / shot',(all.points/all.tries).toFixed(2),'Field goals only'],['Free throws',r.them.ft.made+'/'+r.them.ft.total,r.usable.length+' matching logs']]);
 const panel=add(root,'details');
 add(panel,'summary','Opponent tendencies · periods & shot map');
 if(latest?.tries&&prior.tries){
  add(panel,'h3','Last meeting vs earlier games');
  table(panel,['Sample','FG','3PT','3PT share','eFG'],[latest,prior].map((s,i)=>[i?'Earlier':'Last meeting',fg(s),threes(s),pct(s.share),pct(s.efg)]));
  for(const s of shifts)add(panel,'p',s.label+' moved '+(s.delta>0?'up ':'down ')+Math.abs(s.delta)+' percentage points. Check the matchups and shot selection on film.','scout-flag');
  add(panel,'small','A change is highlighted when it reaches 10 percentage points and both groups have at least 15 shots. Effective field goal percentage gives a made three 1½ times the weight of a made two.');
 }
 for(const a of recurring)add(panel,'p',a.label+' · '+areaLine(a)+' · At least three attempts in '+a.games+' games.','scout-flag');
 periods(panel,r.patterns);
}
function scoutingSheet(root,r,game,personnel){
 const box=group(root,'p-sheet scout-paper');
 mast(box,game.team,'scout');
 const head=group(box,'scout-mast');
 add(head,'small','GAMEDAY   /   COACHING REPORT      •      '+game.day+'   /   '+game.site);
 add(head,'h2',game.team+' vs '+game.opponent);
 add(head,'div',r.rows.at(-1).match.day+' to '+r.rows[0].match.day+'   ·   '+r.rows.length+' meetings   ·   '+r.usable.length+' matching logs');
 const {all,recurring,shifts}=r.patterns;
 metrics(box,[['Our record',r.stats.record,'W–L–T'],['Scored / game',r.stats.us,'Our team'],['Allowed / game',r.stats.them,'Opponent'],['Opponent eFG',pct(all.efg),fg(all)+' FG']]);
 add(box,'h3','Priorities to review');
 for(const s of r.signals.slice(0,3)){
  const item=add(box,'article');
  add(item,'strong',s.title+'  ·  '+s.proof);add(item,'p',s.cue);
 }
 if(!r.signals.length)add(box,'p','Confirm transition responsibilities, ball screen coverage and late-clock calls.');
 if(all.tries){
  const split=group(box,'paper-split');
  const left=group(split,'paper-block'),right=group(split,'paper-block');
  add(left,'h3','Opponent shot profile');
  add(left,'p',threes(all)+' 3PT · '+pct(all.share)+' of shots were threes.');
  add(left,'small',all.mapped.length+' of '+all.tries+' attempts mapped');
  for(const a of all.areas.slice(0,4))add(left,'p',a.label+' · '+areaLine(a));
  add(right,'h3','Film checklist');
  for(const s of shifts)add(right,'p',s.label+' · '+(s.delta>0?'+':'')+s.delta+' pp vs earlier meetings');
  for(const a of recurring.slice(0,2))add(right,'p',a.label+' · 3+ attempts in '+a.games+' games');
  const calls=r.tactics.filter(t=>t.games>=2&&t.n>=8).slice(0,3);
  for(const t of calls)add(right,'p',t.label+' · '+t.rate.toFixed(2)+' pts / tag ('+t.n+') · '+t.cue);
  if(!calls.length)add(right,'p','Confirm their first action and our help rotation on film.');
 }
 if(personnel){
  add(box,'h3','Personnel to verify  /  '+personnel.match.day);
  add(box,'small','Top five by credited points in this meeting only · '+personnel.missing+' points unassigned');
  table(box,['Opponent','PTS','FG','3PT','Coverage cue'],personnel.players.slice(0,5).map(p=>[p.player,p.pts,
   p.fg.made+'/'+p.fg.total,p.three.made+'/'+p.three.total,p.coverage]));
 }
 add(box,'h3','Recent finals  /  us first');
 add(box,'p',r.rows.slice(0,5).map(({match:m})=>m.day+'   '+m.us+'–'+m.them).join('    •    '));
 add(box,'small','Results include score-only games. Shot and tactical data use matching logs only. Tags may overlap. Confirm roles and jersey numbers before tipoff.');
 return box;
}

// Preview lives inside the existing modal. Only the selected sheet prints.
// No saved plan, staff notes, assignments or individual grades enter this report.
export function reportPreview(output,r,game){
 const view=output.closest('.p-view');
 if(!view)return;
 const open=button(output,'Preview coaching report',()=>{
  const dialog=view.closest('dialog'),position=dialog.scrollTop;
  const tools=group(view,'paper-tools');
  const list=r.usable.filter(g=>g.players.length);
  const person=list[Number(output.querySelector('[name=meeting]')?.value||0)];
  const paper=scoutingSheet(view,r,game,person);
  const back=button(tools,'Back to scouting',()=>{
   tools.remove();paper.remove();dialog.scrollTop=position;open.focus({preventScroll:true});
  });
  button(tools,'Print / PDF',()=>window.print(),true);
  dialog.scrollTop=0;back.focus({preventScroll:true});
 });
 open.className='report-preview';
}
