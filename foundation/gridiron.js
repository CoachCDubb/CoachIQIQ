import {validateCredits} from './grid-players.js';
// Yard coordinates always run 0 → 100 from the offense's own goal.
export const spot=n=>n===50?'Midfield':n<50?'Own '+n:'Opp '+(100-n);
export const series=s=>['','1st','2nd','3rd','4th'][s.down]+' & '+(s.line===100?'goal':s.line-s.ball);
export const period=q=>q<=4?'Q'+q:'OT'+(q-4);
export const roles=['Offense','Defense','Special teams'];
export const snaps=['Run','Complete','Incomplete','Sack'];
export const flips=['Interception','Fumble lost','Punt','Missed FG'];
export const tries=['PAT good','PAT missed','Two good','Two failed','Return for two','No try'];
function check(ok,msg='Check the play and try again.'){if(!ok)throw Error(msg);}
function whole(n,min,max){check(Number.isInteger(n)&&n>=min&&n<=max,'Enter a whole number from '+min+' to '+max+'.');return n;}
export function replay(log){
 check(Array.isArray(log)&&log.length>0&&log[0]?.type==='Start','Choose the first possession.');
 const scores=[0,0],drives=[],history=[],quarters=[];
 const stats=[0,1].map(()=>({yards:0,rush:0,pass:0,sacks:0,attempts:0,completions:0,plays:0,first:0,third:0,converted:0,fourth:0,fourthMade:0,sackYards:0,lost:0}));
 let side,ball,line,down,q=1,phase='Start',drive,clock='';
 const state=()=>({side,ball,line,down,q,phase,clock,turn:phase==='Play'?side:2});
 function first(){down=1;line=Math.min(100,ball+10);}
 function start(team,yard){
  side=whole(team,0,1);ball=whole(yard,1,99);first();phase='Play';
  drive={side,start:ball,q,plays:0,yards:0,result:'In progress',index:drives.length+1};
  drives.push(drive);
 }
 function end(result){drive.result=result;}
 function points(team,n){
  scores[team]=whole(scores[team]+n,0,999);
  quarters[q-1][team]+=n;
 }
 function restart(receiving){side=receiving;phase=q>4?'OT possession':'Kickoff';}
 function touchdown(team){points(team,6);side=team;phase='Try';}
 for(const [index,e] of log.entries()){
  const {type:t,yards:y}=e;
  if(e.clock){check(/^[0-9]{1,2}:[0-5][0-9]$/.test(e.clock),'Enter the clock as minutes:seconds.');clock=e.clock;}
  check(!e.note||typeof e.note==='string'&&e.note.length<=100);
  const before=state(),a=stats[side],other=1-side;
  validateCredits(e,before);
  let detail='',driveNo=phase==='Play'?drive.index:null;
  quarters[q-1]??=[0,0];
  function snap(gain,kind){
   whole(gain,-ball,100-ball);
   const success=ball+gain>=line;
   drive.plays++;drive.yards+=gain;a.plays++;a.yards+=gain;
   if(kind==='Run')a.rush+=gain;
   if(kind==='Sack'){a.sacks++;a.sackYards+=gain;}
   if(['Complete','Incomplete','Interception'].includes(kind))a.attempts++;
   if(kind==='Complete'){a.completions++;a.pass+=gain;}
   if(down===3){a.third++;if(success&&!flips.includes(kind))a.converted++;}
   if(down===4){a.fourth++;if(success&&!flips.includes(kind))a.fourthMade++;}
   ball+=gain;
   detail=(gain>0?'+':'')+gain+' yd';
  }
  if(t==='Start'&&!index){
   if(e.kick){side=whole(e.side,0,1);phase='Kickoff';}else start(e.side,e.spot);
  }else if(t==='Period'){
   q=whole(q+1,2,24);quarters.push([0,0]);clock='';
   if(e.reset){
    check(phase!=='Try','Record the conversion first.');
    if(phase==='Play')end(q===3?'Halftime':'End of period');
    restart(whole(e.side,0,1));
   }
   detail=period(q);
  }else if(t==='Correction'){
   if(e.newDrive||e.side!==side||phase!=='Play'){
    if(phase==='Play')end('Possession changed');
    start(e.side,e.spot);
   }
   ball=whole(e.spot,1,99);down=whole(e.down,1,4);line=ball+whole(e.distance,1,100-ball);
   for(const i of [0,1])points(i,whole(e.scores[i],0,999)-scores[i]);
   detail=series(state())+' · '+spot(ball);
  }else if(phase==='Try'){
   check(tries.includes(t));driveNo=drive?.index;
   if(t==='PAT good')points(side,1);
   if(t==='Two good')points(side,2);
   if(t==='Return for two')points(other,2);
   restart(other);
  }else if(phase==='Kickoff'||phase==='OT possession'){
   check(t===phase);
   const receiving=e.onside?other:side;
   if(e.td){start(receiving,1);end('Return TD');touchdown(receiving);detail='Return TD';}
   else{start(receiving,e.spot);detail=spot(ball);}
   driveNo=drive.index;
  }else if(snaps.includes(t)){
   snap(t==='Incomplete'?0:y,t);
   if(ball===100){end('Touchdown');touchdown(side);detail+=' · TD';}
   else if(ball===0){end('Safety');points(other,2);restart(other);detail+=' · Safety';}
   else if(ball>=line){a.first++;first();detail+=' · First down';}
   else if(down===4){end('Downs');start(other,100-ball);detail+=' · Turnover on downs';}
   else down++;
  }else if(flips.includes(t)){
   if(t==='Interception'||t==='Fumble lost'){snap(0,t);a.lost++;}
   end(t);
   if(e.td){touchdown(other);detail='Return TD';drive.result+=' · Return TD';}
   else{start(other,e.spot);detail='Next · '+spot(ball);}
  }else if(t==='Field goal'){
   end(t);points(side,3);restart(other);detail='+3';
  }else if(t==='Safety'){
   end(t);points(other,2);restart(other);detail='+2 defense';
  }else if(t==='Penalty'){
   const old=ball;ball=whole(e.spot,1,99);
   detail=(ball-old)+' yd · '+e.rule;
   check(['Replay down','First down','Loss of down'].includes(e.rule));
   if(e.rule==='First down'||ball>=line){first();a.first++;}
   else if(e.rule==='Loss of down'){
    if(down===4){end('Downs');start(other,100-ball);}else down++;
   }
  }else if(t==='Timeout'){check(e.side===0||e.side===1);}
  else throw Error('This play does not match the current game situation.');
  history.push({index,before,after:state(),scores:[...scores],type:t,detail,note:e.note,driveNo,team:t==='Timeout'?e.side:['Kickoff','Correction','Period'].includes(t)?side:before.side??side});
 }
 return {...state(),scores,drives,history,quarters,stats};
}

// Count charges only. Rules for remaining timeouts vary by competition.
export function timeoutsUsed(s){
 const first=s.q>4?s.q:s.q>2?3:1;
 const used=[0,0];
 for(const h of s.history)if(h.type==='Timeout'&&h.before.q>=first)used[h.team]++;
 return used;
}
