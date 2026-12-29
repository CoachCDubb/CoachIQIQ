import {metrics,sameGoal} from './objectives.js';
const key=s=>s.trim().replace(/\s+/g,' ').toLowerCase();
export function previous(games,game){
 return games.filter(g=>g.id!==game.id&&g.us!=null&&g.day<game.day&&g.team===game.team&&
  key(g.opponent)===key(game.opponent)).sort((a,b)=>b.day.localeCompare(a.day)||a.id.localeCompare(b.id));
}
export function series(rows){
 const avg=k=>(rows.reduce((n,g)=>n+g[k],0)/rows.length).toFixed(1);
 const wins=rows.filter(g=>g.us>g.them).length,losses=rows.filter(g=>g.us<g.them).length;
 return {record:[wins,losses,rows.length-wins-losses].join('–'),us:rows.length?avg('us'):'—',them:rows.length?avg('them'):'—'};
}
export const sections={focus:'Keys to the game',offense:'How we attack',defense:'How we defend',transition:'Transition and rebounding',special:'Press breaks, inbounds and late clock'};
export {metrics};
export const blank=()=>({focus:'',offense:'',defense:'',transition:'',special:'',matchups:[],tasks:[],goals:[],notes:'',review:''});
export function rematch(data){
 const copy=blank();
 for(const key of Object.keys(sections))copy[key]=data[key];
 copy.goals=data.goals.map(g=>({...g,actual:null}));
 copy.tasks=data.tasks.map(t=>({...t,lead:'',done:false}));
 return copy;
}
export function outcome(game,goal){
 if(game.us==null)return 'Pending';
 const index=game.crew?.goals?.findIndex(g=>sameGoal(g,goal));
 const grade=game.grades?.[index];
 if(grade?.met!=null)return grade.value+' · '+(grade.met?'Met':'Missed');
 const value=[game.us,game.them,game.us-game.them,goal.actual][['Points scored','Points allowed','Margin','Coach tracked'].indexOf(goal.metric)];
 if(value==null)return 'Needs review';
 return value+' · '+((goal.direction==='At least'?value>=goal.target:value<=goal.target)?'Met':'Missed');
}
const str=(v,max=800)=>typeof v==='string'&&v.length<=max;
const required=(v,max)=>str(v,max)&&v.trim().length>0;
const score=v=>Number.isInteger(v)&&Math.abs(v)<=999;
export function validate(data){
 if(!data||!required(data.focus)||!Object.keys(blank()).every(k=>Array.isArray(blank()[k])?
   Array.isArray(data[k])&&data[k].length<=(k==='matchups'?20:12):str(data[k])))throw Error('Enter keys to the game and limit each section to 800 characters, 20 matchups and 12 objectives or tasks.');
 for(const m of data.matchups)if(!required(m.player,80)||!str(m.defender,80)||!required(m.coverage,240))
  throw Error('Add the opponent and coverage for each matchup.');
 for(const t of data.tasks)if(!required(t.task,160)||!str(t.lead,128)||typeof t.done!=='boolean')
  throw Error('Describe each staff assignment.');
 for(const g of data.goals)if(!required(g.label,100)||!metrics.includes(g.metric)||!['At least','At most'].includes(g.direction)||
   !score(g.target)||(g.metric.endsWith('%')&&(g.target<0||g.target>100))||(g.actual!==null&&!score(g.actual)))throw Error('Check each objective and enter whole numbers from −999 to 999.');
 return data;
}

// Copy only team-facing strategy, never personnel, staff notes or evaluations.
export function rehearsal(game,data){
 const blocks=[{title:'Warm-up',minutes:8,cue:'Dynamic movement, controlled stops and partner passing.'}];
 for(const key of ['offense','defense','transition','special']){
  if(data[key])blocks.push({title:sections[key],minutes:key==='special'?8:12,cue:data[key]});
 }
 blocks.push({title:'Live rehearsal',minutes:15,cue:data.focus});
 return {title:'Game prep · '+game.opponent,focus:'Prepare for '+game.opponent+' · '+game.day,blocks};
}
