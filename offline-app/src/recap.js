import {playerImpact,rotation,scoringEdges,sinceTimeout,lineupMinimum} from './basketball.js';
import {shootingAttempts,shootingSplits} from './court.js';
import {rows as objectives} from './objectives.js';

export const sign=n=>n>0?'+'+n:String(n);
const score=a=>a.join('–');
const margin=a=>a[0]-a[1];
const pair=()=>[0,0];
const net=u=>u.scored-u.allowed;

// An unanswered scoring stretch is observable with either tracking method.
// Never join periods or bridge a missing stretch to manufacture a bigger run.
export function gameStory(events){
 const runs=[],periods=new Map(),total=pair();
 let active=null,leader=0,changes=0,ties=0;
 const peak=pair();
 for(const e of events){
  if(e.gap){active=null;leader=0;}
  if(!e.points)continue;
  if(!periods.has(e.period))periods.set(e.period,pair());
  const side=e.side;
  if(!active||active.period!==e.period||active.side!==side){
   active={side,period:e.period,points:0,start:[...total]};runs.push(active);
  }
  active.points+=e.points;
  total[side]+=e.points;periods.get(e.period)[side]+=e.points;
  active.end=[...total];
  const d=margin(total),now=Math.sign(d);
  if(!now)ties++;
  if(now&&leader&&leader!==now)changes++;
  if(now)leader=now;
  peak[side]=Math.max(peak[side],side===0?d:-d);
 }
 const swings=runs.filter(x=>x.points>=4).sort((a,b)=>b.points-a.points||b.period-a.period).slice(0,3);
 return {swings,peak,changes,ties,total,periods:[...periods]};
}

export function recap(data,player=null){
 const staff=player===null;
 const {names,final,events,edges,players,units,notes}=data;
 const story=gameStory(events);
 const difference=margin(final),result=difference===0?'Tie':difference>0?'Win':'Loss';
 const sections=[];
 function group(title,rows){
  if(rows.length)sections.push({title,rows});
 }
 const warnings=[...notes,...(staff?data.staffNotes||[]:[])];
 if(['us','them'].some((key,i)=>edges.reduce((sum,e)=>sum+e[key],0)!==story.total[i]))
  warnings.push('Shot types do not account for all recorded scoring. Category comparisons use tagged shots only.');
 const separate=story.total.some((n,i)=>n!==final[i]);
 if(separate)warnings.push('Recorded scoring totals '+score(story.total)+'. The confirmed final above includes changes or missing plays outside this timeline.');
 const ranked=edges.filter(x=>x.us!==x.them).sort((a,b)=>Math.abs(b.us-b.them)-Math.abs(a.us-a.them));
 const best=ranked.find(x=>x.us>x.them),worst=ranked.find(x=>x.us<x.them);
 const decisive=difference>0?best:difference<0?worst:ranked[0];
 const headline=decisive?decisive.label+' · '+sign(decisive.us-decisive.them)+' points':'No scoring category separated the teams';
 const summary=decisive?names[0]+' scored '+decisive.us+' to '+names[1]+'’s '+decisive.them+' in this category.':'Review the scoring log for more context.';
 const takeaways=[];
 const read=(title,item)=>{if(item)takeaways.push([title,item.title+' · '+item.detail]);};
 if(staff)read('Keep doing',data.keep);
 if(staff)read('Next game',data.fix);
 if((!staff||!data.keep)&&best)takeaways.push(['Strength',best.label+' · '+best.us+'–'+best.them]);
 if((!staff||!data.fix)&&worst)takeaways.push(['Review',worst.label+' · '+worst.us+'–'+worst.them]);
 group('Game takeaways',takeaways);
 group('Scoring breakdown',edges.filter(x=>x.us||x.them).map(x=>[x.label,x.us+'–'+x.them+'  ·  '+sign(x.us-x.them)]));
 const runs=story.swings.map(x=>['P'+x.period+' · '+names[x.side]+' '+x.points+'–0',score(x.start)+' → '+score(x.end)]);
 if(events.some(e=>e.points)){
  group('Turning points · recorded scoring',[
   ['Largest leads',names[0]+' '+story.peak[0]+' · '+names[1]+' '+story.peak[1]],
   ['Lead changes',story.changes+' · '+story.ties+(story.ties===1?' tie':' ties')+' after scoring'],
   ...runs]);
  group('Points by period',story.periods.map(([period,a])=>['P'+period,score(a)+' · '+sign(margin(a))]));
 }
 const selected=staff||player==='team'?players:players.filter(p=>p.jersey===player);
 const rows=selected.map(p=>[p.name,p.line]);
 group(staff?'Player impact':'Contributions',rows.length?rows:[['No player credits','Only team outcomes were recorded.']]);
 if(!staff&&player!=='team'&&selected.length)group('Your shooting',selected[0].shots||[]);
 if(staff){
  const eligible=units.filter(u=>u.qualified).sort((a,b)=>net(b)-net(a));
  const list=eligible.length?eligible:units;
  const lineupRows=list.map(u=>[u.name,u.scored+'–'+u.allowed+' · '+sign(net(u))+' · '+u.sample]);
  if(eligible.length>=2&&net(eligible[0])!==net(eligible.at(-1))){
   const highest=net(eligible[0]),lowest=net(eligible.at(-1));
   for(const [i,row] of lineupRows.entries()){
    if(net(eligible[i])===highest)row[0]='Top ± · '+row[0];
    if(net(eligible[i])===lowest)row[0]='Low ± · '+row[0];
   }
  }
  if(lineupRows.length)group('Five-player units',[['Comparison',data.rule+(eligible.length?' · Qualified groups only':' · Small samples, unranked')],...lineupRows]);
  group('Game plan',data.grades);
  group('Timeout review',data.timeouts);
  group('Tactical observations',data.tactics);
  group('Opponent watch',data.opponent);
 }
 group('Reading this report',warnings.map(x=>['Coverage',x]));
 return {names,day:data.day,final,result,headline,summary,sections,
  audience:staff?'Coach report':player==='team'?'Player report · Team':'Player report · '+(selected[0]?.name||'No player selected')};
}

export function playerName(roster,j){
 const p=roster?.find(p=>String(p.jersey)===j);
 return '#'+j+(p?.name?' '+p.name:'');
}
export const scoring=(two,three,ft)=>[two,three,ft].map(([us,them],i)=>({label:['Two-pointers','Three-pointers','Free throws'][i],us,them}));

export function shotRows(fg,three,ft){
 return [fg,three,ft].flatMap(({made,total},i)=>total?[[['Field goals','Three-pointers','Free throws'][i],made+' of '+total+' · '+Math.round(made/total*100)+'%']]:[]);
}

export function singleData(g,log,warning=''){
 const tech=(g.technicalFreeThrows||[]).filter(t=>!t.voided);
 const free=tech.filter(t=>t.made).sort((a,b)=>a.boundarySequence-b.boundarySequence);
 const events=[];
 const pushFT=t=>events.push({period:t.period,side:t.side==='our'?0:1,points:1});
 const active=log.filter(p=>!p.voided);
 for(const p of active){
  while(free.length&&free[0].boundarySequence<p.sequence)pushFT(free.shift());
  events.push({period:p.period,side:p.teamSide==='offense'?0:1,points:p.points,gap:p.gapBefore});
 }
 free.forEach(pushFT);
 const shots=['offense','defense'].map(side=>shootingAttempts(active,side,tech));
 const splits=shots.map(s=>shootingSplits(s));
 const edges=scoring(...[2,3,1].map((n,i)=>splits.map(s=>s[i+1].made*n)));
 const players=playerImpact(active,'offense',tech).map(p=>{
  const [fg,two,three,ft]=shootingSplits(shots[0].filter(s=>String(s.jersey)===p.jersey));
  const stats=[two.made*2+three.made*3+ft.made+' credited pts'];
  for(const [key,label] of [['assist','AST'],['steal','STL'],['block','BLK'],['drawn','drawn']])if(p[key])stats.push(p[key]+' '+label);
  if(p.trips)stats.push(sign(p.margin)+' in '+p.trips+' trips');
  return {jersey:p.jersey,shots:shotRows(fg,three,ft),name:playerName(g.ourRoster,p.jersey),line:stats.join(' · ')};
 });
 const units=rotation(active).units.map(u=>({name:u.key,scored:u.scored,allowed:u.allowed,
  sample:u.off+' off / '+u.def+' def',qualified:Math.min(u.off,u.def)>=lineupMinimum}));
 const notes=[],staffNotes=units.length?['Lineup margins use complete fives on recorded trips. Technical free throws and manual adjustments are excluded from lineup margins.']:[];
 if(warning)notes.push(warning);
 if(g.trackingGaps?.some(x=>!x.resolved))notes.push('Unresolved tracking gaps. Recorded trends may be incomplete.');
 const timeouts=[];
 for(const [i,c] of (g.reportCheckpoints||[]).entries()){
  if(c.kind!=='timeout')continue;
  const next=g.reportCheckpoints.slice(i+1).find(x=>x.kind==='timeout');
  const window=sinceTimeout(g,next?.id);
  const value=!window?'No later trips':window.gap?'Tracking gap':window.us+'–'+window.them+(window.theirs?' · '+window.stops+'/'+window.theirs+' stops':'')+
   (window.ppp?' · Defensive PPP, five before → five after '+window.ppp.map(n=>n.toFixed(2)).join(' → '):'');
  timeouts.push(['P'+c.period+' · After trip '+c.boundarySequence,value]);
 }
 const grades=objectives(g).map(o=>[o.label,o.incomplete?'Incomplete':o.status+' · '+(o.goalType==='comparison'?o.our+' vs '+o.opponent:o.measured?o.value:'—')+(o.goalType==='track'?'':' · Target '+o.target)]);
 const tactics=scoringEdges(active,tech).filter(x=>!['Free throws','Three-pointers'].includes(x.label)).map(x=>[x.label,x.us+'–'+x.them+' points']);
 const opponent=playerImpact(active,'defense',tech).flatMap(p=>{
  const [fg,two,three,ft]=shootingSplits(shots[1].filter(s=>String(s.jersey)===p.jersey));
  const pts=two.made*2+three.made*3+ft.made;
  return pts?[{pts,row:[playerName(g.opponentRoster,p.jersey),pts+' pts · '+fg.made+'/'+fg.total+' FG']}]:[];
 }).sort((a,b)=>b.pts-a.pts).slice(0,3).map(p=>p.row);
 return {periodCount:g.period,names:[g.team,g.opponent],day:g.gameDate,final:[g.finalScore.our,g.finalScore.opponent],events,edges,players,units,
  rule:lineupMinimum+' trips per side',grades,timeouts,tactics,opponent,notes,staffNotes};
}

// A short, staff-only printout. Keep corrections and missing-play warnings even
// when that takes more than one page. Never infer a cause from a scoring run.
export function quickReport(data){
 const full=recap(data);
 const {names,final}=full;
 const story=gameStory(data.events);
 const recorded=story.total.every((n,i)=>n===final[i]);
 const sections=[];
 function group(title,rows){if(rows.length)sections.push({title,rows});}
 const points=(a,b)=>names[0]+' '+a+' · '+names[1]+' '+b;
 const warnings=full.sections.find(s=>s.title==='Reading this report');
 if(warnings)group('Check these details',warnings.rows);
 group('Recorded points by shot type',data.edges.map(e=>[e.label,points(e.us,e.them)]));
 const periods=new Map(story.periods);
 const count=Math.max(0,...periods.keys(),data.periodCount||0);
 group('Recorded points in each period',Array.from({length:Math.min(count,100)},(_,i)=>['Period '+(i+1),points(...(periods.get(i+1)||[0,0]))]));
 const [run]=story.swings;
 if(run)group('Largest recorded run',[
  ['Period '+run.period,names[run.side]+' scored '+run.points+' straight points.'],
  ['Before',points(...run.start)],['After',points(...run.end)]
 ]);
 group(data.grades.length>3?'First three game objectives':'Game objectives',data.grades.slice(0,3));
 const lead=Math.abs(final[0]-final[1]);
 return {...full,sections,audience:'Quick coach report',
  headline:lead?full.result+' by '+lead+(lead===1?' point':' points'):'Tie game',
  summary:recorded?'Recorded scoring adds up to the final. Compare with the official scorebook.':
   'The recorded plays do not add up to the final. Review corrections before sharing.'};
}
