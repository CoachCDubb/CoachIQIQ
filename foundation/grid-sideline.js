import {series,spot} from './gridiron.js';
import {distance,downs,playLabel} from './grid-intel.js';
import {breakdown,callName} from './grid-analysis.js';
import {escape as esc} from './play-field.js';
import {fraction,pct,summary,liveSample,scoutSignals,opponentSignals,situations} from './grid-scout.js';

const audit=rows=>rows.slice().reverse().map(r=>'<p>'+esc([playLabel(r),callName(r.call)].filter(Boolean).join(' · '))+'</p>').join('');
function review(key,title,rows,sub=''){
 if(!rows.length)return '';
 return `<details data-fold="sc${key}"><summary>${esc(title)}</summary>${sub?'<p>'+esc(sub)+'</p>':''}${audit(rows)}</details>`;
}
const plural=(n,term)=>n+' '+term+(n===1?'':'s');
function liveSplit(label,rows,d){
 const m=summary(rows);
 return `<div><small>${label}</small><strong>${m.n}</strong><div>${m.n?fraction(m.won,m.n)+(d?' stopped':' successful'):'No snaps'}</div></div>`;
}
export function sideline(rows,state,side,range,final){
 const {current,similar,recent,prior,runs,passes}=liveSample(rows,state,side,range,final);
 const label=side?'Their offense':'Our offense';
 const heading=current?series(state)+' · '+spot(state.ball):'Last '+plural(similar.length,'snap');
 const caption=current?label+' · Earlier '+downs[state.down]+' downs with '+distance(state.line-state.ball)+' to go':label+' · '+range;
 const unknown=similar.length-runs.length-passes.length;
 const m=summary(recent),before=summary(prior);
 const lead=similar.length?
  '<div class="sc-split">'+liveSplit('Runs',runs,side)+liveSplit('Dropbacks',passes,side)+'</div>'+
  (unknown?'<p>'+plural(unknown,'lost fumble')+' without a known play type</p>':'')+
  review('matches','Review '+plural(similar.length,'snap')+(similar.length<5?' · Small sample':''),similar):
  '<p>No matching snaps yet.</p>';
 const result=side?'stopped':'successful';
 const latest=recent.map(r=>`<b class="${r.win?'sc-win':''}">${r.turnover?'TO':r.td?'TD':r.h.type==='Incomplete'?'INC':(r.gain>0?'+':'')+r.gain}</b>`).join('');
 const compare=before.n===5?' · Previous five · '+before.won+' '+result:'';
 return `<div class="gi-hero sc-hero"><small>${current?'UP NEXT':'RECENT PLAYS'}</small><h2>${esc(heading)}</h2>
 <div>${esc(caption)}</div>${lead}</div>`+
 (current&&m.n?`<details class="sc-recent" data-fold="recent${side}"><summary>Last ${m.n} · ${m.won} ${result}${compare}</summary>
 <div class="sc-tape">${latest}</div><p>Oldest first · Green means ${side?'a defensive stop':'a successful snap'}.</p>${audit(recent)}</details>`:'');
}
export function coordinator(rows,s,side,range,final){
 const {current,similar}=liveSample(rows,s,side,range,final);
 const pool=current&&similar.length?similar:rows;
 const key=side?'set':'call';
 const {items,covered}=breakdown(pool,key);
 const grouped=items.sort((a,b)=>b.m.n-a.m.n).slice(0,3);
 const repeat=scoutSignals(rows,side,true)[0];
 const opponent=side&&opponentSignals(rows)[0];
 const opportunities=[];
 if(opponent){
  const {runs,passes,n}=opponent.m;
  opportunities.push(review('tendency','Opponent · '+opponent.label+' · '+fraction(Math.max(runs,passes),n)+(runs>=passes?' runs':' dropbacks'),opponent.rows));
 }
 if(repeat)opportunities.push(review('ours','Our tendency · '+repeat.label+' · '+repeat.choice+' on '+fraction(repeat.count,repeat.n),repeat.rows));
 for(const [i,g] of grouped.entries()){
  const m=g.m;
  opportunities.push(review('look'+i,g.label+' · '+fraction(m.won,m.n)+(side?' stopped':' successful')+' · '+m.avg+(side?' yd allowed per snap':' yd per snap'),g.rows));
 }
 if(!opportunities.length)return '';
 return `<div class="gi-card sc-match"><h3>${side?'Defensive coordinator':'Offensive coordinator'}</h3>
 ${repeat||opponent?'<p>Tendencies · '+range+' · at least 5 classified snaps</p>':''}
 ${opportunities.slice(0,opportunities.length-grouped.length).join('')}
 ${grouped.length?'<p>Most used '+(side?'fronts':'calls')+' · '+(current&&similar.length?'same down and distance range':range)+' · '+covered+' of '+pool.length+' tagged</p>'+opportunities.slice(-grouped.length).join(''):''}</div>`;
}
export const priorities={third:'Third down',red:'Red zone',pressure:'Pressure',run:'Run game',pass:'Dropbacks',big:'Explosive gains',turnover:'Turnovers'};
export function halfFocus(rows,focus){
 const units=[0,1].map(side=>{
  const key=focus[side];
  const group=rows.filter(r=>r.side===side);
  const match=situations[key]?.[1];
  const pool=match?group.filter(match):group;
  const m=summary(pool);
  let text=fraction(m.won,m.n)+(side?' stopped':' successful');
  if(key==='big')text=plural(m.big,'explosive gain')+' on '+plural(m.n,'snap');
  if(key==='turnover')text=plural(m.turnovers,side?'takeaway':'giveaway')+' on '+plural(m.n,'snap');
  if(key==='pressure'){
   const totals=summary(group);
   text=totals.pressureKnown?fraction(totals.pressures,totals.pressureKnown)+' pressured · '+plural(totals.sacks,'sack'):'No pressure data';
   if(totals.passes>totals.pressureKnown)text+=' · '+(totals.passes-totals.pressureKnown)+' unknown';
  }
  return `<div><label>${side?'Defense':'Offense'}<select data-gi="priority${side}">${Object.entries(priorities).map(([v,t])=>'<option value="'+v+'" '+(v===key?'selected':'')+'>'+t+'</option>').join('')}</select></label>
   <strong>${m.n||key==='pressure'?text:'No matching snaps'}</strong>
   ${review('half'+side,'Review first-half snaps',pool.filter(r=>key==='big'?r.explosive:key==='turnover'?r.turnover:true))}</div>`;
 });
 return '<div class="gi-card sc-half"><h3>Halftime focus</h3><p>Choose one topic per side for this report.</p><div class="sc-pair">'+units.join('')+'</div></div>';
}
