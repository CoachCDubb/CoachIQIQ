import test from 'node:test';
import assert from 'node:assert/strict';
import {aggregate,library,selectGames,seasonUnits,recurringEdges} from '../dist/season.js';
import * as M from '../dist/model.js';

function game(day=1,team='A'){
 const g=M.createGame({team,opponent:'Visitors',gameDate:'2026-11-'+String(day).padStart(2,'0')});
 M.finishGame(g,40,30);
 g.season='26';
 return g;
}
const trip=(points,props={})=>({teamSide:'offense',period:1,playEvents:[],points,...props});

test('season isolates teams and seasons, filters before slicing and ignores practice games',()=>{
 const games=Array.from({length:10},(_,i)=>game(i+1));
 const labels={[games[9].id]:{excluded:true},[games[8].id]:{season:'25'}};
 const list=library([...games,game(11,'B'),{...game(12),status:'live'}],labels);
 const f={team:'A',season:'26',limit:'3'};
 const {games:selected,previous}=selectGames(list,f);
 assert.deepEqual(selected.map(g=>g.id),games.slice(5,8).reverse().map(g=>g.id));
 assert.equal(previous[0].id,games[4].id);
 assert.equal(selectGames(list,{...f,limit:'10'}).games.length,8);
 assert.equal(selectGames(list,{...f,limit:'5'}).previous.length,3);
 assert.equal(selectGames(list,{...f,venue:'Home'}).games.length,0);
});
test('locked originals are untouched and a corrected copy supersedes its source',()=>{
 const a=game(),b=game(2);
 a.transferLocked=true;
 b.teamLinkCorrection={sourceGameId:a.id};
 const list=library([a,b],{[b.id]:{venue:'Home',league:'Conference'}});
 assert.equal(list.length,1);
 assert.equal(selectGames(list,{team:'A',season:'26',venue:'Home',league:'Conference',result:'Win'}).games.length,1);
 assert.equal(b.venue,undefined);
});
test('PPP and turnovers pool trips, ignore voids and never use a final score as PPP',()=>{
 const a=game(),b=game();
 a.possessions=[trip(3),trip(2,{voided:true})];
 b.possessions=[trip(0,{turnover:true}),trip(0),trip(0)];
 b.finalScore={our:20,opponent:22};
 const x=aggregate([a,b]);
 assert.equal(x.attack,'0.75');
 assert.equal(x.defense,'—');
 assert.equal(x.lossRate,'25%');
 assert.equal(x.record,'1–1');
});
test('jersey reassignment separates players and five-player totals, court rules split charts',()=>{
 const a=game(),b=game();
 for(const [g,name] of [[a,'Taylor'],[b,'Morgan']]){
  g.ourRoster=[{jersey:'0',name}];
  g.possessions=[trip(2,{lineup:['0','00','3','4','5'],playEvents:[{type:'made2',jersey:'0'}]})];
 }
 b.program={line:'FIBA'};
 b.technicalFreeThrows=[{side:'our',jersey:'0',made:true}];
 const x=aggregate([a,b]);
 assert.equal(x.players.get('#0 · Taylor').points,2);
 assert.equal(x.players.get('#0 · Morgan').points,3);
 assert.equal(x.shots.length,3);
 assert.equal(x.charts.size,2);
 assert.equal(seasonUnits([a,b]).units.length,2);
});
test('gaps and incomplete boards stay visible and game targets use their own thresholds',()=>{
 const a=game(),b=game();
 for(const g of [a,b]){
  g.possessions=Array.from({length:10},()=>trip(1));
  g.program={ppp:g===a?0.85:1.2};
 }
 b.possessions.push(trip(0,{teamSide:'defense',playEvents:[{type:'miss2'}]}));
 assert.deepEqual(aggregate([a,b]).goals.map(x=>[x.met,x.missed]),[[1,1]]);
 b.trackingGaps=[{boundarySequence:2}];
 const x=aggregate([a,b]);
 assert.equal(x.unknown,1);
 assert.equal(x.boards,'—');
 assert.equal(x.gaps,1);
 assert.equal(x.goals[0].pending,1);
});
test('recurring patterns require repeated two-sided evidence and skip open gaps',()=>{
 const list=[game(1),game(2),game(3),game(4)];
 for(const g of list)g.possessions=[trip(3,{playEvents:[{type:'made3'}]}),trip(3,{playEvents:[{type:'made3'}]}),trip(3,{teamSide:'defense',playEvents:[{type:'made3'}]})];
 list[3].trackingGaps=[{boundarySequence:1}];
 assert.deepEqual(recurringEdges(list),[{label:'Three-pointers',key:'ahead',count:3,total:3}]);
 assert.deepEqual(recurringEdges(list.slice(1)),[]);
});
