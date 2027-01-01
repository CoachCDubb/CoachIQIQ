import test from 'node:test';
import assert from 'node:assert/strict';
import {create,request,apply,board} from '../Web/game.js';
import {recoverGame} from '../Web/recover.js';
import {rosterRows} from '../Web/rosters.js';
import {reportData} from '../Web/report.js';

test('import previews names and number strings without guessing duplicates',()=>{
 const result=rosterRows([['Jersey','First name','Last name'],['0','Taylor','Lane'],['00','Jules','Adams'],['Staff']]);
 assert.deepEqual(result.numbers,['0','00']);
 assert.equal(result.names['00'],'Jules Adams');
 assert.equal(result.ignored.length,1);
 assert.equal(rosterRows([['#4 Jay Ellis PG']]).names['4'],'Jay Ellis');
 assert.throws(()=>rosterRows([['4','Pat'],['4','Lee']]),/Two players/);
 assert.throws(()=>rosterRows(Array.from({length:21},(_,i)=>[String(i),'Player'])),/20/);
});
const start=()=>({...create('demo','Home','Away',['00'],[]),solo:true});
const score=(g,side,player)=>apply(g,request(g,'play'+g.events.length,{side,kind:'fg',value:2,made:true,player}));
test('team-only points reconcile, opposing jerseys stay distinct and PDF names default off',()=>{
 const g=score(score(score(start(),0,'00'),1,'00'),1,'');
 const data=reportData(g,board(g),[],side=>side?'T. Lane':'J. Davis');
 assert.deepEqual(data.scores,[2,4]);
 assert.deepEqual(data.sections.find(s=>s.side===1).rows.map(x=>x.slice(0,2)),[['#00 T. Lane','2'],['Team only','2']]);
 assert.equal(data.sections.find(s=>s.side===0).rows[0][0],'#00 J. Davis');
 assert.ok(!JSON.stringify(reportData(g,board(g))).includes('Lane'));
});
test('only a complete lead game restores as a new standalone book',()=>{
 const file={format:'CoachIQ Nearby 1',role:'lead',pending:[],game:score(start(),0,'00'),published:3,names:[{'00':'Private'}]};
 const copy=recoverGame(JSON.stringify(file),'fresh');
 assert.equal(copy.game.id,'fresh');
 assert.equal(copy.game.solo,true);
 assert.equal(board(copy.game).teams[0].total.pts,2);
 assert.ok(!copy.binding&&!copy.names&&!copy.published);
 for(const patch of [{role:'manager'},{binding:{}},{pending:[{}]},{game:{}}])assert.throws(()=>recoverGame(JSON.stringify({...file,...patch}),'new'));
});
