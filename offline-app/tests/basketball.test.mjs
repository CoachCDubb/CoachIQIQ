import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../dist/model.js';
import * as B from '../dist/basketball.js';
function game(){
 const g=M.createGame({team:'Our team',opponent:'Visitors',gameDate:'2026-10-26',periodLength:8});
 B.apply(g,B.preset('Advanced'));
 return g;
}
test('presets snapshot options, basic suppresses prompts and older games keep manual scoring',()=>{
 const g=game(),p=B.preset('Basic');
 B.apply(g,p);
 p.chart=true;
 assert.equal(B.config(g).chart,false);
 M.finishPossession(g,2);
 assert.equal(g.pendingCredit,null);
 assert.equal(B.config({}).fast,false);
 assert.equal(B.config({}).players,true);
 assert.equal(B.arcDistance({x:250,y:250}),0);
});
test('OREB is a single undo step, retains the trip and carries grades, five and situations through backup',()=>{
 const g=game();
 g.lineup=['0','1','2','3','4'];
 M.toggleSituation(g,'BLOB');
 const miss=()=>M.recordMiss(g,3,null,false,'12',{quality:'Good',rebound:'offensive'});
 miss();
 assert.equal(g.draft.offensiveRebounds,1);
 M.undoDraft(g);
 assert.equal(g.draft.offensiveRebounds,0);
 miss();
 g.draft.jersey='1';
 M.finishPossession(g,2,false,g.draft.id,null,{quality:'Great'});
 const log=M.activeLog(M.validateImportedGame(M.clone(g)));
 const a=B.study(log,'offense');
 assert.equal(a.trips,1);
 assert.equal(a.efg,'50%');
 assert.equal(a.second,2);
 assert.equal(a.unknown,0);
 assert.equal(a.quality[0].label,'Good');
 assert.equal(a.groups[0].label,'BLOB');
 assert.equal(B.units(log)[0].scored,2);
});
test('known boards exclude dead balls and unknowns',()=>{
 const g=game();
 M.recordMiss(g,2,null,false,'3',{rebound:'defensive'});
 M.recordMiss(g,2,null,false,'4',{rebound:'dead'});
 M.recordMiss(g,2,null,false,'3');
 assert.equal(B.study(g.possessions,'offense').orb,'Incomplete');
 assert.equal(B.study(g.possessions,'defense').orb,'—');
 assert.equal(B.study(g.possessions,'offense').unknown,1);
});
test('turnover points require adjacent trips with no gap',()=>{
 const g=game();
 B.apply(g,B.preset('Basic'));
 M.finishPossession(g,0,true,g.draft.id,null,{ball:'Live',cause:'Bad pass'});
 M.finishPossession(g,3);
 const log=M.activeLog(g);
 assert.equal(B.study(log,'defense').livePts,3);
 assert.equal(B.study(log,'offense').types[0].label,'Bad pass');
 log[1].gapBefore=true;
 assert.equal(B.study(log,'defense').livePts,0);
});
test('kill opportunities, doubles, scoring after kills and filtered periods',()=>{
 const g=game();
 B.apply(g,B.preset('Basic'));
 for(let i=0;i<7;i++){
  if(i===4)M.advancePeriod(g);
  M.finishPossession(g,2);
  M.finishPossession(g,0);
 }
 const s=B.stops(g.possessions);
 assert.equal(s.kills,2);
 assert.equal(s.doubles,1);
 assert.equal(s.after,4);
 assert.equal(B.windowGame(g,'last5').possessions.length,5);
 assert.equal(B.windowGame(g,'1').possessions.length,8);
 assert.equal(B.momentum(g.possessions).at(-1),14);
 g.possessions[5].gapBefore=true;
 assert.equal(B.stops(g.possessions).kills,1);
});
test('standalone OREB is optional and hides after an automatically counted rebound',()=>{
 const g=game();
 assert.equal(B.showManualBoard(g),false);
 g.tracking.manualBoard=true;
 assert.equal(B.showManualBoard(g),true);
 for(let n=1;n<=2;n++){
  M.recordMiss(g,2,null,false,'2',{rebound:'offensive'});
  assert.equal(g.draft.offensiveRebounds,n);
  assert.equal(B.showManualBoard(g),false);
 }
 M.undoDraft(g);
 assert.equal(g.draft.offensiveRebounds,1);
});
test('dead balls award either team possession without counting a board on either side',()=>{
 for(const side of ['offense','defense']){
  const g=game();
  g.autoSwitch=false;
  M.switchSide(g,side);
  M.recordMiss(g,2,null,true,'3',{rebound:'dead'});
  assert.equal(g.draft.teamSide,side);
  assert.equal(g.possessions.length,0);
  M.recordMiss(g,2,null,false,'3',{rebound:'dead'});
  assert.notEqual(g.draft.teamSide,side);
  const a=B.study(g.possessions,side);
  assert.equal(a.orb,'—');
  assert.equal(a.unknown,0);
  assert.equal(a.fg.total,2);
 }
});
test('a defensive board ends a putback sequence and preserves free throw points',()=>{
 const g=game();
 B.apply(g,B.preset('Standard'));
 g.creditSettings.offense=false;
 M.startFreeThrows(g);
 M.recordFreeThrow(g,true);
 M.recordFreeThrow(g,false);
 assert.equal(B.showManualBoard(g),true);
 M.tapTag(g,{type:'offensiveRebound',label:'OREB'});
 M.recordMiss(g,2,null,false,'3',{rebound:'defensive'});
 assert.equal(g.possessions[0].points,1);
 assert.equal(g.draft.teamSide,'defense');
 assert.equal(B.study(g.possessions,'offense').defensive,1);
});
test('one five covers offense and defense, and substitutions preserve past trips',()=>{
 const g=game();
 B.apply(g,B.preset('Basic'));
 B.saveUnit(g,['0','1','2','3','4'],['8']);
 M.finishPossession(g,2);
 M.finishPossession(g,0);
 B.saveUnit(g,['8','1','2','3','4'],['0']);
 M.finishPossession(g,3);
 const [starters,subs]=B.units(g.possessions);
 assert.equal(starters.off,1);
 assert.equal(starters.def,1);
 assert.equal(starters.scored,2);
 assert.equal(subs.scored,3);
 assert.deepEqual(g.possessions[0].lineup,['0','1','2','3','4']);
 assert.ok(g.subNumbers.includes('0'));
 assert.throws(()=>B.saveUnit(g,['0','0','2','3','4']));
 assert.throws(()=>B.saveUnit(g,['1']));
});
test('photos follow named players within a team and season, with game-only manual numbers',()=>{
 const g=game();
 g.ourRoster=[{jersey:'1',name:'Player One'}];
 const next={...g,id:'new'};
 assert.equal(B.photoKey(g,'1'),B.photoKey(next,'1'));
 assert.notEqual(B.photoKey(g,'2'),B.photoKey(next,'2'));
 for(const change of [{team:'JV'},{season:'next'},{trackingProgram:'other'},{ourRoster:[{jersey:'1',name:'New Player'}]}]){
  assert.notEqual(B.photoKey(g,'1'),B.photoKey({...g,...change},'1'));
 }
});
test('fast misses leave rebounds unknown and the follow-up prompt is opt-in',()=>{
 const g=game();
 for(const level of Object.keys(B.levels))assert.equal(B.preset(level).askBoard,false);
 assert.equal(B.config({tracking:{players:true}}).askBoard,false);
 M.recordMiss(g,2,{x:250,y:100},false,'3');
 const a=B.study(g.possessions,'offense');
 assert.equal(a.unknown,1);
 assert.equal(a.defensive,0);
 assert.equal(g.draft.teamSide,'defense');
 B.apply(g,{...B.preset('Standard'),askBoard:true});
 assert.equal(B.config(g).askBoard,true);
});
test('live boards reopen the exact trip, credit both sides and survive backup',()=>{
 const g=game();
 B.apply(g,B.preset('Standard'));
 B.saveUnit(g,['1','2','3','4','5']);
 M.toggleSituation(g,'ATO');
 const before=M.clone(g);
 M.recordMiss(g,3,{x:25,y:45},false,'2',{quality:'Good'});
 g.revision++;
 M.resolveBoard(g,before,'offensive','5');
 assert.equal(g.possessions.length,0);
 assert.deepEqual(g.draft.situations,['ATO']);
 assert.equal(g.draft.playEvents[0].jersey,'2');
 assert.equal(g.draft.playEvents[0].quality,'Good');
 assert.equal(g.draft.offensiveRebounds,1);
 assert.throws(()=>M.resolveBoard(g,before,'offensive','5'));
 g.draft.jersey='2';
 M.finishPossession(g,2);
 const defense=M.clone(g);
 M.recordMiss(g,2,null,false,'12');
 g.revision++;
 assert.throws(()=>M.resolveBoard(g,defense,'defensive','9'));
 M.resolveBoard(g,defense,'defensive','5');
 assert.equal(g.draft.teamSide,'offense');
 const log=M.validateImportedGame(M.clone(g)).possessions;
 assert.equal(log[1].playEvents[0].jersey,'12');
 assert.deepEqual(B.reboundRows(log),[{jersey:'5',oreb:1,dreb:1}]);
 assert.equal(B.study(log,'offense').second,2);
});
test('live team modes and stale rebound protection',()=>{
 const g=game();
 for(const mode of ['off','team','individual']){
  B.apply(g,{...B.preset('Standard'),reboundMode:mode});
  assert.equal(B.reboundMode(g),mode);
 }
 const before=M.clone(g);
 M.recordMiss(g,2,null,false,'2');
 g.revision+=2;
 assert.throws(()=>M.resolveBoard(g,before,'offensive'));
 assert.equal(g.possessions.length,1);
 assert.equal(B.study(g.possessions,'offense').unknown,1);
});
test('each live dead-ball award sets possession without crediting a board',()=>{
 for(const side of ['offense','defense'])for(const kind of ['retain','change']){
  const g=game();
  M.switchSide(g,side);
  const before=M.clone(g);
  M.recordMiss(g,2,null,false,'1');
  g.revision++;
  M.resolveBoard(g,before,kind);
  assert.equal(g.draft.teamSide===side,kind==='retain');
  assert.equal(g.possessions.length,kind==='retain'?0:1);
  const trip=kind==='retain'?g.draft:g.possessions[0];
  assert.equal(trip.playEvents.at(-1).rebound,'dead');
  assert.equal(trip.offensiveRebounds,0);
  assert.deepEqual(B.reboundRows([trip]),[]);
 }
});
test('Us and Them always award the selected team regardless of the shooter',()=>{
 for(const side of ['offense','defense'])for(const key of ['us','them','ourBall','theirBall']){
  const g=game();
  M.switchSide(g,side);
  const before=M.clone(g);
  M.recordMiss(g,2,null,false,'3');
  g.revision++;
  M.resolveBoard(g,before,B.boardChoices(side)[key]);
  assert.equal(g.draft.teamSide,['us','ourBall'].includes(key)?'offense':'defense');
  const trip=g.possessions[0]||g.draft;
  assert.equal(trip.playEvents[0].rebound==='dead',key.endsWith('Ball'));
 }
});
test('assign multiple team boards, including a live one, without changing shots or team totals',()=>{
 const g=game();
 B.apply(g,B.preset('Basic'));
 M.recordMiss(g,2,null,false,'1',{rebound:'offensive'});
 M.recordMiss(g,3,null,false,'2',{rebound:'offensive'});
 M.toggleSituation(g,'ATO');
 const [second,first]=M.missingRebounds(g);
 M.assignMissingRebound(g,second,'00');
 M.undoDraft(g);
 assert.equal(g.draft.playEvents[3].jersey,'00');
 M.finishPossession(g,2);
 assert.throws(()=>M.assignMissingRebound(g,first,'3'));
 M.recordMiss(g,3,{x:22,y:55},false,'12',{rebound:'defensive'});
 const totals=M.totals(g).score;
 const [def,off]=M.missingRebounds(g);
 assert.equal(def.type,'DREB');
 assert.equal(off.type,'OREB');
 M.assignMissingRebound(g,def,'5');
 assert.throws(()=>M.assignMissingRebound(g,def,'9'));
 M.assignMissingRebound(g,off,'3');
 assert.deepEqual(M.missingRebounds(g),[]);
 assert.deepEqual(M.totals(g).score,totals);
 assert.equal(g.possessions[0].offensiveRebounds,2);
 assert.equal(g.possessions[1].playEvents[0].jersey,'12');
 assert.equal(g.possessions[1].playEvents[0].rebounder,'5');
 assert.equal(g.corrections.length,2);
 assert.equal(B.reboundRows(M.validateImportedGame(M.clone(g)).possessions).length,3);
});
test('only explicit uncredited team rebounds appear and exported games stay locked',()=>{
 const g=game();
 B.apply(g,B.preset('Basic'));
 M.recordMiss(g,2,null,false,'1',{rebound:'defensive'});
 M.recordMiss(g,2,null,false,'4',{rebound:'offensive'});
 M.recordMiss(g,2,null,false,'4',{rebound:'dead'});
 M.recordMiss(g,2,null,false,'5');
 M.recordMiss(g,2,null,false,'6');
 assert.deepEqual(M.missingRebounds(g),[]);
 M.recordMiss(g,2,null,false,'5',{rebound:'offensive'});
 M.finishPossession(g,2);
 const [entry]=M.missingRebounds(g);
 assert.throws(()=>M.assignMissingRebound(g,entry,'2222'));
 g.transferLocked=true;
 assert.throws(()=>M.assignMissingRebound(g,entry,'3'));
 g.transferLocked=false;
 g.possessions.at(-1).voided=true;
 assert.deepEqual(M.missingRebounds(g),[]);
});

test('an uncredited team rebound counts, but unknown outcomes suppress a misleading perfect rate',()=>{
 const p={teamSide:'offense',period:1,points:0,offensiveRebounds:1,playEvents:[
  {type:'miss2',rebound:'offensive'},{type:'offensiveRebound',jersey:''},{type:'miss3'}]};
 const other={...p,teamSide:'defense',offensiveRebounds:0,playEvents:[{type:'miss3',rebound:'defensive'}]};
 assert.equal(B.study([p,other],'offense').orb,'Incomplete');
 assert.equal(B.study([p,other],'defense').orb,'0%');
 p.playEvents.at(-1).rebound='dead';
 assert.equal(B.study([p],'offense').orb,'100%');
 assert.equal(B.study([p],'offense').groups.find(r=>r.label==='Possessions with an offensive rebound').n,1);
});
test('stop progress uses the selected goal and respects gaps',()=>{
 const stops=Array.from({length:4},()=>({teamSide:'defense',points:0}));
 assert.equal(B.stops(stops,2).kills,2);
 assert.equal(B.stops(stops,2).doubles,1);
 stops[2].gapBefore=true;
 assert.equal(B.stops(stops,2).streak,2);
 assert.equal(B.stops(stops,2).doubles,0);
});

test('custom button order and colors survive backup without changing tag identity',()=>{
 const g=game();
 const offense=[{type:'customTag',label:'Horns',color:'purple'},{type:'cut',label:'Cut',color:'orange'}];
 M.setFocusBySide(g,{offense,defense:[{type:'deflection',color:'invalid'}]});
 const restored=M.validateImportedGame(M.clone(g));
 assert.deepEqual(M.focusForSide(restored),offense);
 assert.deepEqual(M.focusForSide(restored,'defense'),[{type:'deflection',label:'Deflection'}]);
 M.tapTag(restored,offense[0]);
 assert.equal(restored.draft.playEvents[0].label,'Horns');
});
function missedFT(side){
 const g=game();
 g.creditSettings.offense=false;
 g.draft.teamSide=side;
 g.lineup=['0','2','3','4','5'];
 M.startFreeThrows(g);
 M.recordFreeThrow(g,true);
 M.recordFreeThrow(g,false);
 return g;
}
test('a missed second FT and putback remain one possession, with one credited board',()=>{
 const g=missedFT('offense');
 M.resolveFreeThrowBoard(g,'offensive','0');
 assert.throws(()=>M.resolveFreeThrowBoard(g,'offensive','0'));
 assert.equal(g.possessions.length,0);
 M.addFreeThrowBasket(g,2);
 M.finishFreeThrows(g,g.draft.id);
 assert.equal(g.possessions[0].points,3);
 assert.deepEqual(B.reboundRows(g.possessions),[{jersey:'0',oreb:1,dreb:0}]);
});
test('FT defensive rebound switches sides even in manual mode and supports late credit',()=>{
 const g=missedFT('defense');
 g.autoSwitch=false;
 M.resolveFreeThrowBoard(g,'defensive');
 assert.equal(g.draft.teamSide,'offense');
 assert.equal(g.possessions[0].points,1);
 M.assignMissingRebound(g,M.missingRebounds(g)[0],'2');
 assert.equal(B.reboundRows(g.possessions)[0].dreb,1);
});
test('FT dead ball, undo and third shot do not award a rebound',()=>{
 const g=missedFT('offense');
 M.resolveFreeThrowBoard(g,'retain');
 assert.equal(g.draft.offensiveRebounds,0);
 M.undoDraft(g);
 assert.equal(g.draft.playEvents.at(-1).rebound,undefined);
 M.recordFreeThrow(g,true);
 assert.throws(()=>M.resolveFreeThrowBoard(g,'offensive'));
 assert.equal(M.freeThrowSummary(g.draft).points,2);
});

test('reports preserve past tracking and ignore voided observations',()=>{
 const g=game();
 M.setFocusBySide(g,{offense:[],defense:[]});
 g.tracking={reboundMode:'off',manualBoard:false,detail:false};
 assert.equal(B.coverage(g).boards,false);
 assert.equal(B.coverage(g).tag('paintTouch'),false);
 M.tapTag(g,{type:'offensiveRebound'});
 M.tapTag(g,{type:'paintTouch'});
 M.finishPossession(g,2);
 assert.equal(B.coverage(g).boards,true);
 assert.equal(B.coverage(g).tag('paintTouch','offense'),true);
 assert.equal(B.coverage(g).tag('paintTouch','defense'),false);
 g.possessions[0].voided=true;
 assert.equal(B.coverage(g).boards,false);
});

test('individual boards without a five accept our roster without assigning lineup minutes',()=>{
 const g=game();
 g.ourRoster=M.roster('0, Avery\n12, Morgan');
 g.lineup=[];
 const before=M.clone(g);
 M.recordMiss(g,2,undefined,false);
 g.revision++;
 assert.throws(()=>M.resolveBoard(g,before,'offensive','17'));
 M.resolveBoard(g,before,'offensive','0');
 assert.equal(g.draft.playEvents.at(-1).jersey,'0');
 assert.deepEqual(g.lineup,[]);
 const ft=missedFT('defense');
 ft.lineup=[];
 ft.ourRoster=g.ourRoster;
 M.resolveFreeThrowBoard(ft,'defensive','12');
 assert.equal(ft.possessions.at(-1).playEvents.at(-1).rebounder,'12');
});
