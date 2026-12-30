import test from 'node:test';
import assert from 'node:assert/strict';
import {lesson} from '../Web/rehearsal.js';
import {apply,create,repair,request} from '../Web/game.js';

test('Practice cannot skip a mistake or count the same action twice',()=>{
 const guide=lesson();
 const start=create('sample','Emberbay','Flintvale',['00','0','2','3','4'],[]);
 const show=g=>guide.update(g,'Entry');
 const sub={kind:'sub',five:start.roster};
 assert.equal(show(start).number,1);
 const bad=apply(start,request(start,'wrong',{kind:'to'}));
 assert.ok(show(bad).retry);
 assert.ok(show(apply(bad,request(bad,'five',sub))).retry);
 assert.equal(guide.checkpoint,start);
 const five=apply(start,request(start,'five',sub));
 assert.equal(show(five).number,2);
 const basket={kind:'fg',value:3,made:true,side:0,player:'00'};
 assert.ok(show(apply(five,request(five,'zero',{...basket,player:'0'}))).retry);
 const scored=apply(five,request(five,'basket',basket));
 assert.equal(show(scored).number,3);
 assert.equal(show(scored).number,3);
 assert.ok(show({...scored,final:true}).retry);
 const fixed=repair(scored,scored.events[1],{...basket,value:2});
 assert.equal(show(fixed).number,4);
 assert.equal(show(fixed).retry,false);
});
