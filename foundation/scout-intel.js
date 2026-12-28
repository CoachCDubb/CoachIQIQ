import {trackerShots,boardShots} from './shot-data.js';
import {patterns} from './scout-patterns.js';
import {summarize} from './shared-data.js';
import {shootingAttempts,shootingSplits} from '../offline-app/dist/court.js';
import {zones} from '../offline-app/dist/basketball.js';
import {scout,recurringEdges} from '../offline-app/dist/season.js';
import {blank,series} from './scout-data.js';
import {manual,sameGoal,requirements} from './objectives.js';

function shooting(events){
 const [fg,two,three,ft]=shootingSplits(events);
 return {fg,two,three,ft,pts:two.made*2+three.made*3+ft.made,
  mapped:events.filter(e=>e.spot&&Number.isFinite(e.spot.x)&&Number.isFinite(e.spot.y)&&/^(made|miss)[23]$/.test(e.type))};
}

function personnel(events,roster){
 const groups=new Map();
 for(const e of events){
  const j=String(e.jersey??'');
  if(!/^\d{1,3}$/.test(j))continue;
  if(!groups.has(j))groups.set(j,[]);
  groups.get(j).push(e);
 }
 return [...groups].map(([j,list])=>{
  const name=roster?.find(r=>String(r.jersey)===j)?.name?.trim();
  const player=('#'+j+(name?' '+name:'')).slice(0,80);
  const s=shooting(list);
  let role='Check on film',coverage='Confirm role and preferred hand before assigning help.';
  if(s.three.total>=4&&s.three.total>=s.fg.total/2){
   role='Perimeter volume';coverage='Locate early. Chase over screens and close out under control.';
  }else if(s.ft.total>=6){
   role='Gets to the line';coverage='Show help early. Stay vertical and finish without reaching.';
  }else if(s.two.total>=5){
   role='Two-point volume';coverage='Stay square and keep help within reach. Check drive direction on film.';
  }
  return {player,jersey:j,...s,role,coverage};
 }).sort((a,b)=>b.pts-a.pts||b.fg.total-a.fg.total);
}

function sharedShots(state,side){
 return state.log.filter(e=>!e.void&&e.side===side&&['fg','ft'].includes(e.kind)).map(e=>{
  const p=state.spots.get(e.id);
  return {jersey:e.player,type:e.kind==='ft'?(e.made?'ftMade':'ftMiss'):(e.made?'made':'miss')+e.value,
   spot:p&&{x:Number(p.x)*5,y:Number(p.y)*4.2}};
 });
}

// Keep personnel within one game. Jerseys are not stable IDs across meetings.
export function meeting(match,solo,board){
 const shared=!!match.crew;
 const row={match,source:shared?'Shared iPads':'Single tracker'};
 if(shared?(!board?.events||!Number.isInteger(board.revision)||board.revision!==match.revision):!solo)
  return {...row,reason:'Score only'};
 if(!shared&&solo.trackingGaps?.some(g=>!g.resolved))return {...row,reason:'Tracking gap'};
 const state=shared?summarize(board.events):null;
 const shots=['offense','defense'].map((side,i)=>shared?sharedShots(state,i):shootingAttempts(solo.possessions,side,solo.technicalFreeThrows));
 const [us,them]=shots.map(shooting);
 if(us.pts!==match.us||them.pts!==match.them)return {...row,reason:'Recorded shots differ from final'};
 const players=personnel(shots[1],shared?null:solo.opponentRoster);
 const missing=them.pts-players.reduce((s,p)=>s+p.pts,0);
 const actions=[],pairs=[];
 if(shared){
  const groups=new Map();
  for(const e of state.log){
   if(e.void||!['call','coverage','matchup'].includes(e.kind))continue;
   const type={call:'Our play',coverage:'Our coverage',matchup:'Matchup'}[e.kind];
   const label=type+' · '+(e.kind==='matchup'?'#'+e.player+' vs #'+e.rival:e.label);
   const item=groups.get(label)||{kind:e.kind,defender:e.player,rival:e.rival,n:0,pts:0};
   item.n++;item.pts+=e.points;groups.set(label,item);
  }
  for(const [label,t] of groups){
   actions.push([label,t.n,t.pts,(t.pts/t.n).toFixed(2)]);
   if(t.kind==='matchup')pairs.push(t);
  }
 }else actions.push(...scout([solo]).actions);
 const attempts=shared?boardShots(state):trackerShots(solo.possessions);
 return {...row,shots,us,them,players,missing,actions,pairs,solo,attempts};
}

// Don't pool jersey matchups. Aggregate calls only within the same tagging system.
export function tendencies(usable){
 const groups=new Map();
 for(const r of usable){
  for(const [label,n,pts] of r.actions){
   const single=r.source==='Single tracker';
   if(!single&&label.startsWith('Matchup · '))continue;
   const key=JSON.stringify([r.source,label]);
   const item=groups.get(key)||{label:single?'Opponent · '+label:label,attack:!single&&label.startsWith('Our play · '),games:0,n:0,pts:0};
   item.n+=n;item.pts+=pts;item.games++;
   groups.set(key,item);
  }
 }
 return [...groups.values()].map(item=>{
  const rate=item.pts/item.n;
  const supported=item.games>=2&&item.n>=8;
  let cue='Review film';
  if(!supported)cue='Small sample';
  else if(item.attack)cue=rate>=1.1?'Consider running again':rate<.9?'Check spacing':'Review film';
  else cue=rate>=1.1?'Review coverage':rate<.9?'Keep as an option':'Review film';
  return {...item,rate,cue};
 }).sort((a,b)=>b.n-a.n);
}
export function intelligence(rows){
 const usable=rows.filter(r=>r.shots);
 const [us,them]=[0,1].map(i=>shooting(usable.flatMap(r=>r.shots[i])));
 const areas=zones(them.mapped).sort((a,b)=>b.n-a.n);
 const edges=['two','three','ft'].map((key,i)=>{
  const factor=[2,3,1][i];
  const gaps=usable.map(r=>(r.us[key].made-r.them[key].made)*factor);
  return {key,label:['Twos','Threes','Free throws'][i],net:gaps.reduce((a,b)=>a+b,0),
   behind:gaps.filter(v=>v<0).length,ahead:gaps.filter(v=>v>0).length};
 });
 const signals=[];
 function signal(title,proof,cue,metric='Execution %',direction='At least',target=80){
  signals.push({title,proof,cue,goal:{label:title,metric,direction,target,actual:null}});
 }
 const paint=areas.filter(a=>['Rim','Other paint'].includes(a.label));
 const close=paint.reduce((s,z)=>s+z.n,0),made=paint.reduce((s,z)=>s+z.made,0);
 if(them.three.total>=8&&them.three.total>=.35*them.fg.total)
  signal('Find shooters early',them.three.total+' of '+them.fg.total+' attempts were threes.','Call shooters in transition. Chase over screens and contest the catch.');
 if(close>=8&&made/close>=.55)
  signal('Protect the paint',made+' of '+close+' mapped paint attempts made.','Show help before the drive reaches the lane. Rotate to the next pass.');
 if(them.fg.total&&them.ft.total>=8&&them.ft.total>=.35*them.fg.total)
  signal('Defend without reaching',them.ft.total+' free throws on '+them.fg.total+' field goal attempts.','Stay vertical at the rim and show both hands on drives.');
 const repeated=edges.filter(e=>usable.length>=3&&Math.max(e.ahead,e.behind)*3>=usable.length*2)
  .sort((a,b)=>Math.abs(b.net)-Math.abs(a.net));
 for(const e of repeated){
  const leading=e.ahead>e.behind;
  const cue=leading?{two:'Cut behind help and pass to the open finisher.',three:'Move the ball inside out to create catch-and-shoot threes.',ft:'Keep attacking the rim under control.'}:
   {two:'Contain the first drive and make help rotations early.',three:'Call out shooters and arrive on the catch.',ft:'Stay vertical and keep hands off the driver.'};
  const title=leading?{two:'Create inside looks',three:'Create open threes',ft:'Attack the rim'}:
   {two:'Contain the first drive',three:'Find shooters early',ft:'Defend without reaching'};
  if(!signals.some(s=>s.title===title[e.key]))signal(title[e.key],e.label+' · '+(leading?'ahead':'behind')+' in '+Math.max(e.ahead,e.behind)+' of '+usable.length+' games.',cue[e.key]);
 }
 const scoutPatterns=patterns(rows);
 const corner=scoutPatterns.recurring.find(a=>a.label.endsWith('corner 3'));
 if(corner)signal('Cover the corners',corner.label+' · '+corner.made+'/'+corner.n+' mapped, 3+ attempts in '+corner.games+' meetings.',
  'Name the corner shooter. On a drive, call the next rotation before leaving the corner.');
 const shift=scoutPatterns.shifts.find(s=>s.label==='Three-point share');
 if(shift?.delta>=10)signal('Track the extra pass','Three-point share rose '+shift.delta+' percentage points in the last meeting.',
  'Call the skip pass and rotate on the flight of the ball. Stay balanced on the closeout.');
 const stats=series(rows.map(r=>r.match));
 if(rows.length&&Number(stats.them)>0){
  const cap=Math.max(0,Math.ceil(Number(stats.them))-1);
  signal('Limit opponent scoring','Opponent average · '+stats.them+' points.','Aim to hold them to '+cap+' points or fewer.','Points allowed','At most',cap);
 }
 const games=usable.flatMap(g=>g.solo?[g.solo]:[]);
 const recurring=[...new Set(games.map(g=>g.season))].flatMap(season=>
  recurringEdges(games.filter(g=>g.season===season)).map(edge=>({...edge,season})));
 return {rows,stats,usable,us,them,edges,areas,signals,recurring,tactics:tendencies(usable),patterns:scoutPatterns};
}

export function starter(){
 return [
  ['Win transition','Stop the ball and match up before the first pass.'],
  ['Finish the stop','Make contact, secure the rebound and call the outlet.'],
  ['Handle pressure','Give the ball handler two outlets and flash to the middle.'],
  ['Defend the arc','Identify shooters and close out under control.'],
  ['Attack a zone','Flash to the high post, keep the short corner occupied and look opposite.'],
  ['Attack switches','Slip the screen and seal the mismatch before help arrives.'],
  ['Guard ball screens','Call the coverage early. Tag the roller and recover to shooters.'],
  ['Late clock','Call the action early and keep a second outlet available against a trap.']
 ].map(([title,cue])=>({title,cue,goal:{label:title,metric:'Execution %',direction:'At least',target:80,actual:null}}));
}

// Only explicitly selected public cues enter the editable draft. Keep existing work intact.
export function draftPlan(base=blank(),signals=[],players=[]){
 const next=structuredClone(base);
 for(const s of signals){
  if(!next.focus.includes(s.cue))next.focus=[next.focus,s.cue].filter(Boolean).join('\n');
  if(!next.goals.some(g=>g.label===s.goal.label||sameGoal(g,s.goal)))next.goals.push({...s.goal});
 }
 for(const p of players)if(!next.matchups.some(m=>m.player===p.player))
  next.matchups.push({player:p.player,coverage:p.coverage,defender:''});
 if(next.focus.length>800||next.matchups.length>12||next.goals.length>12)
  throw Error('Choose fewer items. Plans allow 800 characters in keys, 12 matchups and 12 objectives.');
 return next;
}

export function readiness(crew,goal,coach){
 const i=crew?.goals?.findIndex(g=>sameGoal(g,goal))??-1;
 if(i<0)return 'Not published';
 if(manual(goal)){
  const user=crew['goal'+i];
  if(!user)return 'Choose an operator';
  const name=crew.managers?.[user]||coach?.(user);
  return name?'Operator assigned · '+name:'Operator assigned';
 }
 const missing=requirements(goal).filter(k=>!crew[k]);
 return missing.length?'Missing stats':'Automatic';
}
