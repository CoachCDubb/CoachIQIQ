import {test} from 'node:test';
import assert from 'node:assert/strict';
import {rehearsal,blank,previous,series,validate,outcome,rematch} from './scout-data.js';

const game={id:'x',team:'JV',day:'2027-01-03',opponent:'East High',us:0,them:2};
test('prior meetings isolate team and opponent and exclude ambiguous same-day results',()=>{
 const row={...game,id:'a',day:'2027-01-01',opponent:' EAST  High '};
 const win={...row,id:'b',day:'2027-01-02',us:6};
 const rows=previous([game,row,{...row,id:'x'},{...row,us:null},{...row,team:'V'},win,
  {...row,opponent:'East'},{...row,day:game.day},{...row,day:'2028-01-01'}],game);
 assert.deepEqual(rows,[win,row]);
 assert.deepEqual(series(rows),{record:'1–1–0',us:'3.0',them:'2.0'});
 assert.equal(series([]).them,'—');
 assert.equal(series([{us:1,them:1}]).record,'0–0–1');
});
const goal={metric:'Coach tracked',label:'Stops',direction:'At least',target:4,actual:0};
test('score corrections update objective grades and zero is a real value',()=>{
 assert.equal(outcome({...game,us:null},goal),'Pending');
 assert.equal(outcome(game,goal),'0 · Missed');
 assert.equal(outcome(game,{...goal,actual:null}),'Needs review');
 assert.equal(outcome(game,{...goal,metric:'Margin',target:-2}),'-2 · Met');
 assert.equal(outcome(game,{...goal,metric:'Points allowed',direction:'At most'}),'2 · Met');
 assert.equal(outcome({...game,us:5},{...goal,metric:'Points scored'}),'5 · Met');
});
test('rematch resets roster, owners, readings and private notes',()=>{
 const source=validate({...blank(),focus:'Box out',review:'Film',notes:'Staff',goals:[goal],
  matchups:[{player:'2',defender:'1',coverage:'Switch'}],tasks:[{task:'Film',lead:'a',done:true}]});
 const copy=validate(rematch(source));
 assert.deepEqual(copy.tasks,[{task:'Film',lead:'',done:false}]);
 assert.equal(copy.goals[0].actual,null);
 assert.equal(source.goals[0].actual,0);
 assert.deepEqual([copy.matchups,copy.review,copy.notes],[[],'','']);
});
test('reject malformed rows and excessive inputs',()=>{
 for(const patch of [{focus:' '},{tasks:Array(13).fill({})},{goals:[{...goal,target:1.5}]},
  {matchups:[{player:'',defender:'a',coverage:'b'}]},{notes:'x'.repeat(801)}])
  assert.throws(()=>validate({...blank(),focus:'Press',...patch}));
});

test('practice draft includes on-court strategy only',()=>{
 const draft=rehearsal(game,{...blank(),focus:'Press',defense:'Switch',
  tasks:[{task:'private'}],matchups:[{player:'private'}],notes:'private',review:'private'});
 assert.deepEqual(draft.blocks.map(b=>b.cue).slice(1),['Switch','Press']);
 assert.ok(!JSON.stringify(draft).includes('private'));
});
