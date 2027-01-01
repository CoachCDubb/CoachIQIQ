import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,age,retryApproved} from '../Web/link.js';

test('silent and backward clocks cannot leave a stale green indicator',()=>{
 for(const limit of [15000,18000]){
  assert.equal(fresh(100,limit,100+limit-1),true);
  assert.equal(fresh(100,limit,100+limit),false);
  assert.equal(fresh(100,limit,99),false);
 }
 assert.equal(age(200,150),'Waiting for a reply');
 assert.equal(age(1000,4000),'3 seconds ago');
});
test('only a confirmed same-room retry keeps discovery alive',async()=>{
 for(const reply of ['retrying','',null,'unknown',Error()]){
  const calls=[];
  const result=await retryApproved(async op=>{
   calls.push(op);
   if(reply instanceof Error)throw reply;
   return reply;
  });
  assert.equal(result,reply==='retrying');
  assert.deepEqual(calls,reply==='retrying'?['reconnect']:['reconnect','stop']);
 }
});
