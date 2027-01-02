import test from 'node:test';
import assert from 'node:assert/strict';
import {replay,timeoutsUsed} from '../../foundation/gridiron.js';
import {footballCheck} from '../../foundation/grid-check.js';
import {boxScore} from '../../foundation/grid-players.js';
import {nativeMatch} from '../../foundation/court-launch.js';
import {confirmations,seatStatus} from '../Web/crew.js';
import {createBook,update,readCopy,protocol} from '../Web/field-book.js';

test('basketball game check never calls a stale, wrong-game or unconfirmed helper synced',()=>{
 const game={id:'scrimmage',rev:3};
 const peer={online:true,at:1000,ack:{game:game.id,rev:3,pending:0,ready:true}};
 const peers=new Map([[2,peer]]);
 assert.equal(seatStatus(game,peer,18999),'Ready for final');
 assert.ok(confirmations(game,peers,18999).ready);
 for(const now of [999,19000,50000]){
  assert.equal(seatStatus(game,peer,now),'No recent reply');
  assert.equal(confirmations(game,peers,now),null);
 }
 peer.ack.game='other';
 assert.equal(seatStatus(game,peer,1200),'Syncing');
 peer.ack.game=game.id;peer.ack.pending=1;
 assert.equal(seatStatus(game,peer,1200),'1 waiting');
 assert.equal(confirmations(game,peers,1200).pending,1);
});

test('search follows the native scorer and keeps online crew games and finals on their original routes',()=>{
 const game={id:'game',us:null};
 assert.equal(nativeMatch(game,'football','other')[1],'fb-field');
 assert.equal(nativeMatch(game,'football','game')[1],'fb-resume');
 assert.equal(nativeMatch(game,'basketball')[1],'show-game');
 assert.equal(nativeMatch({...game,crew:{ipad:'lead'}},'basketball')[1],'ipad-game');
 assert.equal(nativeMatch({...game,crew:{}},'basketball'),null);
 for(const sport of ['football','basketball'])assert.equal(nativeMatch({...game,us:0},sport),null);
});

test('football competition book · four quarters, OT, defensive scores, timeouts, restore and final',()=>{
 let book=createBook('a'.repeat(32),'Pine Harbor','Lake Union','2027-09-03');
 function add(type,fields={}){
  book=update(book,{...book,log:[...book.log,{type,...fields}]});
 }
 const kick=()=>add('Kickoff',{spot:25});
 const run=yards=>add('Run',{yards,credit:{runner:'7'}});
 const pass=yards=>add('Complete',{yards,credit:{qb:'12',target:'80'}});
 function verify(expected){
  book=readCopy(JSON.stringify({format:protocol,role:'lead',book})).book;
  const s=replay(book.log),audit=footballCheck(s,boxScore(book.log,s));
  assert.ok(audit.balanced);
  assert.deepEqual(s.scores,expected);
  assert.deepEqual(audit.changes.reduce(([a,b],{delta})=>[a+delta[0],b+delta[1]],[0,0]),expected);
  return s;
 }
 add('Start',{side:0,spot:25});
 // Four complete exchanges in each regulation quarter before scoring drives.
 for(let q=1;q<=4;q++){
  if(q>1)add('Period',{reset:q===3,side:0});
  if(q===3)kick();
  for(let i=0;i<4;i++){
   run(3);add('Incomplete',{credit:{qb:'12'}});pass(4);add('Punt',{spot:25});
  }
  if(q===1){
   pass(75);add('PAT good');kick();add('Timeout',{side:1});run(10);add('Field goal');kick();
   assert.deepEqual(timeoutsUsed(verify([7,3])),[0,1]);
  }else if(q===2){
   add('Interception',{td:true,credit:{qb:'12',pick:'8'}});add('PAT good');kick();run(38);add('Field goal');kick();
   verify([10,10]);
  }else if(q===3){
   add('Fumble lost',{spot:45,credit:{lost:'7',recovery:'6'}});pass(55);add('Two good');kick();
   assert.deepEqual(timeoutsUsed(verify([10,18])),[0,0]);
  }else{
   run(75);add('Two good');kick();
   verify([18,18]);
  }
 }
 add('Period',{reset:true,side:1});add('OT possession',{spot:75});add('Field goal');
 add('OT possession',{side:0,spot:75});run(25);add('No try');
 book=update(book,{...book,final:true});
 assert.deepEqual(verify([24,21]).quarters,[[7,3],[3,7],[0,8],[8,0],[6,3]]);
});

test('football corrections show both signed adjustments and disappear on undo',()=>{
 const edit=scores=>({type:'Correction',scores,side:1,spot:85,down:2,distance:4});
 const log=[{type:'Start',side:0,spot:25},edit([7,3]),edit([6,6])];
 function audit(){
  const s=replay(log);
  return footballCheck(s,boxScore(log,s));
 }
 assert.deepEqual(audit().changes.map(c=>c.delta),[[7,3],[-1,3]]);
 assert.ok(audit().adjusted&&audit().balanced);
 log.pop();
 assert.deepEqual(audit().changes.map(c=>c.delta),[[7,3]]);
 log.pop();
 assert.equal(audit().adjusted,false);
});
