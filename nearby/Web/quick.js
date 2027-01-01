import {tracker,graded,goalLine} from './possessions.js';
import {sharedFives} from '../../offline-app/src/best-five.js';
import {summarize} from '../../foundation/shared-data.js';
import {breakRows} from '../../foundation/game-break.js';

// Use the stat log for totals. Retain earlier substitutions to establish
// the floor when a range starts in the middle of a rotation.
export function quickWindow(g,scope){
 const all=tracker(g).possessions;
 const recent=scope.startsWith('last');
 const start=recent?all.at(-Number(scope.slice(4)))?.start||1:1;
 const inside=e=>scope==='all'||(recent?e.time>=start:scope==='first'?e.period<=2:scope==='second'?e.period>=3&&e.period<=4:e.period===Number(scope));
 const trips=all.filter(p=>inside({...p,time:p.start}));
 const state=summarize(g.events.filter(e=>!e.void&&(e.kind==='sub'||inside(e))));
 return {state,trips};
}
const rate=(n,d)=>d?(100*n/d).toFixed(1)+'%':'—';
export function quickStats(g,goals,{sheet,row,add,button,playerName}){
 const d=sheet('Quick stats'),bar=row(d),pick=add(bar,'select');
 pick.setAttribute('aria-label','Time range');
 for(const [key,name] of [['all','Game to date'],['first','First half'],['second','Second half'],...Array.from({length:g.period},(_,i)=>[String(i+1),'Period '+(i+1)]),['last5','Last 5 possessions combined'],['last10','Last 10 possessions combined']]){
  add(pick,'option',name).value=key;
 }
 button(bar,'Close',()=>d.close());
 const nav=row(d,'row quick38'),body=add(d,'div');
 let tab='Overview';
 for(const name of ['Overview','Shooting','Defense','Players','Lineups','Momentum','Situations',...(goals?.length?['Game plan']:[])]){
  button(nav,name,()=>{tab=name;draw();});
 }
 function draw(){
  for(const b of nav.children)b.setAttribute('aria-pressed',String(tab===b.textContent));
  body.replaceChildren();
  pick.disabled=tab==='Game plan';
  if(pick.disabled){
   add(body,'strong','Game objectives · Whole game');
   for(const o of graded(g,goals))add(body,'p',goalLine(o),'record38');
   return;
  }
  const {state,trips}=quickWindow(g,pick.value);
  const names=[g.team,g.opponent];
  if(pick.value.startsWith('last'))add(body,'small','Estimated from the first shot, free throw or turnover of the selected possessions. Later credits are included.');
  const table=add(add(body,'div',null,'scroll-box'),'table');
  const line=(cells,head=false)=>{
   const tr=add(table,'tr');
   for(const value of cells)add(tr,head?'th':'td',value);
  };
  const teams=state.teams.map(t=>t.total);
  if(['Overview','Shooting','Defense'].includes(tab)){
   line(['Stat',...names],true);
   const metric=(label,fn)=>line([label,...teams.map(fn)]);
   if(tab==='Overview'){
    for(const r of breakRows(state,false))line(r);
    metric('Assists',t=>t.ast);
    metric('Estimated possessions',(_,i)=>trips.filter(p=>p.side===i).length);
   }else if(tab==='Shooting'){
    metric('Field goals',t=>rate(t.fg,t.fga));
    metric('2 PT',t=>(t.fg-t.three)+' / '+(t.fga-t.threes));
    metric('3 PT',t=>t.three+' / '+t.threes);
    metric('Effective FG',t=>rate(t.fg+.5*t.three,t.fga));
    metric('Free throws',t=>t.ft+' / '+t.fta);
    metric('Points per field goal attempt',t=>t.fga?((t.pts-t.ft)/t.fga).toFixed(2):'—');
   }else{
    metric('Points allowed',(_,i)=>teams[1-i].pts);
    metric('Opponent FG',(_,i)=>rate(teams[1-i].fg,teams[1-i].fga));
    metric('Defensive rebounds',t=>t.dreb);
    metric('Steals',t=>t.stl);metric('Blocks',t=>t.blk);metric('Fouls',t=>t.foul);
    if(g.effort){metric('Deflections',t=>t.deflection);metric('Charges taken',t=>t.charge);}
   }
  }else if(tab==='Lineups'){
   line(['Our five','Scored','Allowed','Rebounds','Opp. rebounds'],true);
   for(const f of sharedFives(state.log))line([f.players.map(n=>'#'+n).join(' '),...f.points,...f.boards]);
  }else if(tab==='Players'){
   line(['Player','PTS','REB','AST','TO','PF','STL','BLK'],true);
   state.teams.forEach((t,i)=>{
    for(const [n,x] of [...t.players].sort((a,b)=>b[1].pts-a[1].pts))line([names[i]+' #'+n+' '+playerName(i,n),x.pts,x.oreb+x.dreb,x.ast,x.to,x.foul,x.stl,x.blk]);
   });
  }else if(tab==='Situations'){
   line(['Team','Tag','Possessions','Points'],true);
   for(const i of [0,1]){
    const group=trips.filter(p=>p.side===i);
    for(const tag of new Set(group.flatMap(p=>p.situations))){
     const sample=group.filter(p=>p.situations.includes(tag));
     line([names[i],tag,sample.length,sample.reduce((a,p)=>a+p.points,0)]);
    }
   }
   add(body,'small','One possession can have multiple tags.');
  }else{
   const runs=[];
   for(const e of [...state.log].reverse())if(e.made){
    if(runs.at(-1)?.side!==e.side||runs.at(-1)?.period!==e.period)runs.push({period:e.period,side:e.side,points:0});
    runs.at(-1).points+=e.value;
   }
   line(['Period','Scoring team','Unanswered points'],true);
   for(const r of runs.reverse())line([r.period,names[r.side],r.points]);
  }
  if(table.rows.length===1)add(body,'p','No matching plays in this time range.');
 }
 add(d,'small','Snapshot of recorded stats. Reopen for updates. Second half covers periods 3 and 4. Choose overtime periods separately.');
 pick.onchange=draw;draw();
}
