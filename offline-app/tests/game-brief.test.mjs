import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../dist/basketball.js';
import * as M from '../dist/model.js';
import * as A from '../dist/alerts.js';

const game=()=>M.createGame({team:'Blue',opponent:'White',gameDate:'2026-10-30'});
const play=(g,result)=>M.quickOutcome(g,result,g.draft.id);
test('one transition three after a turnover appears under three overlapping categories',()=>{
 const g=game();
 play(g,'turnover');
 g.draft.transition=true;
 play(g,'made3');
 const edges=()=>B.scoringEdges(M.activeLog(g));
 assert.deepEqual(edges().map(r=>[r.label,r.diff]),[['Off turnovers',-3],['Three-pointers',-3],['Transition · tagged',-3]]);
 g.trackingGaps=[{boundarySequence:1}];
 assert.equal(edges().length,2);
 g.possessions[1].voided=true;
 assert.deepEqual(edges(),[]);
});
test('paint requires location, second chance requires prior board, technical FT is counted once',()=>{
 const log=[{teamSide:'offense',sequence:1,period:1,points:2,playEvents:[{type:'offensiveRebound'},{type:'made2',spot:{x:250,y:100}}]}];
 const edges=B.scoringEdges(log,[{side:'our',made:true},{side:'our',made:true,voided:true}]);
 assert.deepEqual(edges.map(x=>x.us),[2,2,1]);
 delete log[0].playEvents[1].spot;
 assert.equal(B.scoringEdges(log).length,1);
});
test('recent opponent sample resets after open gaps and preserves unassigned points',()=>{
 const g=game();
 for(let i=0;i<5;i++){
  M.switchSide(g,'defense');
  g.draft.jersey=i<3?'23':'';
  play(g,'made3');
 }
 assert.deepEqual(B.opponentRead(g.possessions).map(r=>r.text),['#23 scored 9 of 15 points','5 of 5 shots from three · 5 made']);
 assert.deepEqual(B.opponentRead(g.possessions,[{boundarySequence:1}]),[]);
});
test('timeout reports compare completed trips against the previous timeout, even on re-open',()=>{
 const g=game();
 for(let i=0;i<5;i++){play(g,'made2');play(g,'made2');}
 const first=M.recordReportCheckpoint(g);
 assert.equal(B.sinceTimeout(g,first),null);
 for(let i=0;i<5;i++){play(g,'made3');play(g,'turnover');}
 const second=M.recordReportCheckpoint(g);
 assert.equal(second,M.recordReportCheckpoint(g));
 play(g,'made3');
 const read=B.sinceTimeout(g,second);
 assert.deepEqual(read.ppp,[2,0]);
 assert.equal(read.stops,5);
 assert.equal(read.us,15);
 assert.equal(B.sinceTimeout(g).us,3);
 g.trackingGaps=[{boundarySequence:g.possessions.length}];
 assert.deepEqual(B.sinceTimeout(g),{gap:true});
 assert.equal(B.sinceTimeout(g,second).us,15);
});
test('an opponent reaching the configured limit takes priority over a run',()=>{
 const g=game();
 g.program={limit:2};
 for(let i=0;i<3;i++){play(g,'turnover');play(g,'made2');}
 M.recordFoul(g,'retained','12');
 M.recordFoul(g,'retained','12');
 assert.equal(A.snapshot(g).live[0].key,'foul:defense:12:2');
});
test('technical points respect checkpoint order even with no intervening trip',()=>{
 const g=game();
 g.technicalFreeThrows=[{made:true,side:'our',boundarySequence:0}];
 g.reportCheckpoints=[{id:'first',kind:'timeout',boundarySequence:0,snapshot:{technicalEventCount:1}}];
 g.technicalFreeThrows.push({made:true,side:'opponent',boundarySequence:0});
 assert.equal(B.sinceTimeout(g).them,1);
 assert.equal(B.sinceTimeout(g).us,0);
});
