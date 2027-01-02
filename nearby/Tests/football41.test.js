import {test} from 'node:test';
import assert from 'node:assert/strict';
import {localPlayers} from '../Web/field-roster.js';
import {replay} from '../../foundation/gridiron.js';
import {boxScore} from '../../foundation/grid-players.js';
import {creditsText} from '../../foundation/grid-box.js';
test('football local roster preserves leading zeros, refuses ambiguity and scopes names to the right team',()=>{
 const roster=localPlayers('Jersey,Name\n00,Jay North\n#0 Casey Fields\n7\tT. Holt');
 assert.equal(roster[0].number,'00');
 assert.throws(()=>localPlayers('7 Taylor\n7 Riley'));
 assert.throws(()=>localPlayers('No number'));
 const snap={type:'Run',credit:{runner:'00',tackle:'7'}};
 assert.equal(creditsText(snap,roster,0),'Runner #00 Jay North · Tackle #7');
 assert.equal(creditsText(snap,roster,1),'Runner #00 · Tackle #7 T. Holt');
});
test('period stats preserve log indexes and recalculate after a midfield correction',()=>{
 const log=[{type:'Start',side:0,spot:47},{type:'Incomplete',credit:{qb:'7',target:'1'}},
 {type:'Period',reset:false},{type:'Complete',yards:12,credit:{qb:'7',target:'1',tackle:'7'}},
 {type:'Sack',yards:-4,credit:{qb:'7',sack:'7',split:'9'}}];
 const state=replay(log),[home,away]=boxScore(log,state).teams;
 assert.equal(home[0].ypa,'6.0');assert.equal(home[1].catchRate,'50.0');
 assert.equal(away[0].tackles,2);assert.equal(away[1].sacks,.5);
 const second=boxScore(log,state,2);
 assert.deepEqual([...second.teams[0][0].entries],[3,4]);
 assert.equal(second.teams[0][1].catchRate,'100.0');
 log[3].yards=8;
 const corrected=replay(log);
 assert.equal(corrected.down,4);
 assert.equal(boxScore(log,corrected).teams[0][0].passing,8);
});
