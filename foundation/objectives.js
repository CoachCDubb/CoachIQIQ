const measures={
 'Points scored':['fg ft',a=>a.pts],
 'Points allowed':['fg ft',(_,b)=>b.pts],
 Margin:['fg ft',(a,b)=>a.pts-b.pts],
 Turnovers:['to',a=>a.to],
 'Forced turnovers':['to',(_,b)=>b.to],
 'Offensive rebounds':['oreb',a=>a.oreb],
 'Defensive rebounds':['dreb',a=>a.dreb],
 'Rebound margin':['oreb dreb',(a,b)=>a.oreb+a.dreb-b.oreb-b.dreb],
 'Offensive rebound %':['oreb dreb',(a,b)=>percent(a.oreb,a.oreb+b.dreb)],
 'Free throw %':['ft',a=>percent(a.ft,a.fta)],
 'Three-point %':['fg',a=>percent(a.three,a.threes)],
 'Field goal %':['fg',a=>percent(a.fg,a.fga)],
 'Team fouls':['foul teamFoul',a=>a.foul+a.teamFoul],
 Assists:['ast',a=>a.ast],Steals:['stl',a=>a.stl],Blocks:['blk',a=>a.blk],
 Deflections:['deflection',a=>a.deflection],'Charges taken':['charge',a=>a.charge],
 'Loose balls':['loose',a=>a.loose],'Paint touches':['paint',a=>a.paint]
};
export const manual=g=>['Coach tracked','Execution %','Best streak'].includes(g.metric);
export const requirements=g=>measures[g.metric]?.[0].split(" ")||[];
export const metrics=[...Object.keys(measures),'Coach tracked','Execution %','Best streak'];
const percent=(n,d)=>d?100*n/d:null;
export function publicGoals(goals){
 if(!Array.isArray(goals)||goals.length>12)return [];
 return goals.filter(g=>typeof g?.label==='string'&&g.label.trim()&&metrics.includes(g.metric)&&
  Number.isInteger(g.target)&&Math.abs(g.target)<=999&&['At most','At least'].includes(g.direction))
  .map(({label,metric,direction,target})=>({label:label.trim().slice(0,100),metric,direction,target}));
}
export const sameGoal=(a,b)=>a.label===b.label&&a.metric===b.metric&&a.target===b.target&&a.direction===b.direction;
export function evaluate(crew,state){
 const [a,b]=state.teams.map(t=>t.total);
 return (crew.goals||[]).map((goal,i)=>{
  const key='goal'+i;
  let value=null,detail='';
  if(manual(goal)){
   const answers=state.log.filter(e=>e.kind===key&&!e.void);
   const yes=answers.filter(e=>e.answer==='Yes').length;
   const no=answers.filter(e=>e.answer==='No').length;
   detail=yes+' yes · '+no+' no · '+(answers.length-yes-no)+' N/A';
   if(yes+no){
    let run=0,best=0;
    for(const e of answers){
     if(e.answer==='No')run=0;
     if(e.answer==='Yes')best=Math.max(best,++run);
    }
    value=goal.metric==='Execution %'?percent(yes,yes+no):goal.metric==='Best streak'?best:yes;
   }
  }else{
   const [needs,calculate]=measures[goal.metric];
   if(needs.split(' ').every(k=>crew[k]))value=calculate(a,b);
   else detail='Required stats unassigned';
  }
  const met=value==null?null:goal.direction==='At least'?value>=goal.target:value<=goal.target;
  return {...goal,key,detail,met,value:value==null?null:Math.round(100*value)/100};
 });
}
export function seasonRows(games,team,season){
 const groups=new Map();
 for(const game of games.filter(g=>g.us!=null&&g.team===team&&g.crew?.season===season).sort((a,b)=>b.day.localeCompare(a.day))){
  for(const [i,g] of (game.crew.goals||[]).entries()){
   const grade=game.grades?.[i];
   if(typeof grade?.met!=='boolean')continue;
   const k=JSON.stringify([g.label,g.metric,g.direction,g.target]);
   if(!groups.has(k))groups.set(k,{...g,results:[]});
   groups.get(k).results.push({day:game.day,opponent:game.opponent,...grade});
  }
 }
 return [...groups.values()];
}
