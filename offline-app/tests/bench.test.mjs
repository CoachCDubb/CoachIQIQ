import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../dist/basketball.js';
import * as M from '../dist/model.js';
import * as A from '../dist/alerts.js';

function game(){
 const g=M.createGame({team:'A',opponent:'B',gameDate:'2026-01-10'},{season:'Winter'});
 g.trackingProgram='School';
 return g;
}
function pair(g,a,d){
 for(const n of [a,d])M.quickOutcome(g,n?'made'+n:'turnover',g.draft.id);
}
function final(n,points){
 const g=game();
 for(let i=0;i<n;i++)pair(g,points,2);
 return {...g,status:'completed'};
}
test('baseline pools eligible possessions and filters unrelated, future, incomplete and practice games',()=>{
 const g=game(),a=final(5,3),b=final(10,2),c=final(15,0);
 const exclude=[{team:'Other'},{season:'Summer'},{trackingProgram:'Elsewhere'},{practice:true},
  {id:g.id},{gameDate:'2026-01-11'},{status:'live'},{trackingGaps:[{resolved:false}]}];
 const history=[a,b,c,...exclude.map(x=>({...final(2,2),...x}))];
 const read=B.benchRead(g,history);
 assert.equal(read.games,3);
 assert.deepEqual(read.baseline,{points:35,allowed:60,off:30,def:30,losses:15,stops:0});
 assert.equal(B.benchRead(g,[a,b]).baseline,null);
 assert.equal(B.benchRead(g,[a,b,final(4,3)]).baseline,null);
 assert.equal(B.benchRead({...g,season:''},history).baseline,null);
 assert.equal(B.benchRead({...g,trackingGaps:[{boundarySequence:0}]},history).baseline,null);
});
test('first-half splits use periods or chronological groups in two-half games',()=>{
 const g=game();pair(g,3,0);pair(g,0,2);
 M.advancePeriod(g);pair(g,2,2);pair(g,0,0);
 const read=B.benchRead(g,[],true);
 assert.deepEqual(read.periods.map(p=>[p.label,p.points,p.allowed,p.losses,p.stops]),[['Q1',3,2,1,1],['Q2',2,2,1,1]]);
 assert.deepEqual(B.benchRead({...g,gameFormat:'Halves'},[],true).periods.map(p=>p.label),['Opening trips','Later trips']);
 assert.equal(B.benchRead(g).periods.length,0);
});
test('swing needs two complete windows, respects settings, voids and gaps',()=>{
 const g=game();
 g.alertSettings=Object.fromEntries(Object.keys(A.rules).map(k=>[k,k==='swing'?5:0]));
 for(let i=0;i<5;i++)pair(g,2,0);
 for(let i=0;i<4;i++)pair(g,2,2);
 assert.equal(A.evaluate(g).length,0);
 pair(g,2,2);
 assert.deepEqual(A.evaluate(g).map(h=>h.key),['swing:defense:down']);
 assert.equal(B.shifts(g)[0].impact,-10);
 g.alertSettings.leak=4;
 assert.ok(!A.evaluate(g).some(h=>h.key.startsWith('swing:')));
 g.alertSettings.leak=0;g.alertSettings.swing=0;
 assert.equal(A.evaluate(g).length,0);
 g.alertSettings.swing=5;
 g.possessions[1].voided=true;
 assert.equal(A.evaluate(g).length,0);
 g.possessions[1].voided=false;
 g.trackingGaps=[{boundarySequence:4}];
 assert.equal(B.shifts(g).length,0);
 assert.equal(A.evaluate(g).length,0);
});

test('courtside separates ties, missing credit, technical points and team scoring',()=>{
 const g=game();
 pair(g,3,2);pair(g,3,2);pair(g,2,0);
 g.possessions[0].playEvents.at(-1).jersey='0';
 g.possessions[2].playEvents.at(-1).jersey='10';
 g.technicalFreeThrows=[{side:'opponent',jersey:'7',made:true}];
 const {players,edges}=B.courtside(g);
 assert.deepEqual(players[0].top.map(r=>r.jersey),['0','10']);
 assert.equal(players[0].unknown,2);
 assert.equal(players[1].top[0].last,0);
 assert.equal(players[1].unknown,4);
 assert.equal(edges[0].diff,6);
 g.possessions[0].voided=true;
 assert.equal(B.courtside(g).players[0].top.length,1);
});
test('courtside compares equal windows and pauses summaries across missing play',()=>{
 const g=game();
 for(let i=0;i<10;i++)pair(g,2,i<5?3:0);
 assert.equal(B.courtside(g).swing.impact,15);
 g.trackingGaps=[{boundarySequence:10}];
 assert.deepEqual(B.courtside(g),{edges:[],players:[],swing:undefined});
});
test('current five uses only consecutive tracked trips and credits assists',()=>{
 const g=game();
 pair(g,2,3);
 B.saveUnit(g,['0','1','2','3','4']);
 for(let i=0;i<2;i++){
  pair(g,2,0);
  g.possessions.at(-2).extraCredits={'assist-0':'0'};
 }
 const {stretch,support}=B.courtside(g);
 assert.equal(stretch.points,4);
 assert.equal(stretch.stops,2);
 assert.deepEqual(support[0],{key:'assist',value:2,leaders:['0']});
 g.lineup[0]='5';
 assert.equal(B.courtside(g).stretch,undefined);
});

test('rotation runs survive empty trips and reordered jerseys but stop on a change',()=>{
 const g=game();
 B.saveUnit(g,['0','1','2','3','4']);
 pair(g,3,0);g.lineup.reverse();pair(g,0,0);pair(g,2,0);
 B.saveUnit(g,['0','1','2','3','5']);
 pair(g,0,2);pair(g,0,3);
 const story=B.rotationStory(g.possessions);
 assert.equal(story.stretches.length,2);
 assert.deepEqual(story.leaders.map(l=>l.value),[5,3,5]);
 assert.equal(story.stretches[0].losses,1);
 assert.equal(story.leaders[2].row.players.at(-1),'5');
});
test('rotation story breaks on gaps, unknown units and periods and ignores voids',()=>{
 const g=game();B.saveUnit(g,['1','2','3','4','5']);
 pair(g,3,2);pair(g,3,0);
 const log=g.possessions;
 log[1].voided=true;
 assert.equal(B.rotationStory(log).leaders[0].value,6);
 for(const change of [{period:2},{gapBefore:true},{lineup:[]}]){
  assert.equal(B.rotationStory(log.map((p,i)=>i===2?{...p,...change}:p)).leaders.length,0);
 }
});

test('synthetic full game ties after regulation, survives overtime, foul and backup',()=>{
 const g=game();
 B.apply(g,B.preset('Basic'));
 const book=[[16,14],[14,16],[18,12],[12,18],[5,3]];
 for(let period=0;period<5;period++){
  if(period)M.advancePeriod(g);
  if(period<4){
   for(let i=0;i<15;i++)pair(g,i<book[period][0]/2?2:0,i<book[period][1]/2?2:0);
  }else{
   assert.deepEqual(M.totals(g).score,{our:60,opponent:60});
   assert.throws(()=>M.finishGame(g,60,60),/winner/);
   M.recordFoul(g,'freeThrows','12');
   M.recordFreeThrow(g,true);
   M.recordFreeThrow(g,false);
   M.resolveFreeThrowBoard(g,'offensive');
   M.addFreeThrowBasket(g,2);
   M.finishFreeThrows(g);
   M.finishPossession(g,3);
   M.recordTechnicalFreeThrow(g,'our',true);
   M.undoTechnicalFreeThrow(g);
   M.finishPossession(g,2);
  }
 }
 assert.equal(M.livePersonalFouls(g).length,1);
 assert.deepEqual(M.periodScores(g).map(r=>[r.our,r.opponent]),book);
 assert.deepEqual(M.totals(g).score,{our:65,opponent:63});
 M.finishGame(g,65,63);
 const restored=M.validateImportedGame(JSON.parse(JSON.stringify(g)));
 assert.deepEqual(M.periodScores(restored),M.periodScores(g));
 assert.deepEqual(M.totals(restored).score,g.finalScore);
});
test('period scoring excludes voided possessions and counts technical makes once',()=>{
 const g=game();
 pair(g,3,2);M.undoPossession(g);
 M.recordTechnicalFreeThrow(g,'opponent',true);
 M.recordTechnicalFreeThrow(g,'opponent',false);
 assert.deepEqual(M.periodScores(g),[{period:1,our:3,opponent:1}]);
});

test('finish review separates free throws, uncredited points and manual changes without double counting',()=>{
 const g=game();
 g.possessions=[
  {teamSide:'offense',points:4,playEvents:[{type:'made3',jersey:'00'},{type:'ftMade'}]},
  {teamSide:'defense',points:2,playEvents:[{type:'made2',jersey:'0'}]},
  {teamSide:'offense',points:2,playEvents:[{type:'made2'}],voided:true}
 ];
 g.scoreAdjustments=[{id:'a',delta:1,period:1,side:'our'},{id:'b',delta:-1,side:'opponent'}];
 g.technicalFreeThrows=[{scoreAdjustmentId:'a',period:1,side:'our',made:true,jersey:'00'},
  {made:true,side:'our',voided:true}];
 const book=M.scoringLedger(g);
 assert.deepEqual(book.our,{credited:4,unassigned:1,adjustment:0,unexplained:0});
 assert.deepEqual(book.opponent,{credited:2,unassigned:0,adjustment:-1,unexplained:0});
 g.possessions[0].points=3;
 assert.equal(M.scoringLedger(g).our.unexplained,1);
});
test('a rejected extra rebound cannot leave a phantom missed shot or undo step',()=>{
 const g=game();
 g.draft.offensiveRebounds=10;
 const original=structuredClone(g);
 assert.throws(()=>M.recordMiss(g,2,null,true,'00',{rebound:'offensive'}));
 assert.deepEqual(g,original);
 assert.throws(()=>M.finishGame(g,1000,1));
});
