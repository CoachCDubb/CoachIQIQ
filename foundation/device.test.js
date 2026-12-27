import {test} from 'node:test';
import assert from 'node:assert/strict';
import {preset,presets,issue,available,decode,limit} from './device-data.js';

const p={owner:'head',members:['head','stat','viewer'],staff:{
 stat:{role:'Statistician',results:true},viewer:{role:'Read only',results:true}
}};
test('solo and staff presets require exactly one eligible scorer',()=>{
 for(const count of Object.values(presets)){
  const rows=preset(count,p,'head');
  assert.equal(rows.length,count);
  if(count>1){
   assert.match(issue(rows,p),/results/);
   rows[0].user='stat';
   assert.equal(available(rows[1],p,'head'),true);
   assert.equal(available(rows[1],p,'viewer'),false);
  }
  assert.equal(issue(rows,p),'');
  assert.deepEqual(decode(JSON.stringify(rows)),rows);
  assert.match(issue([...rows,...rows],p),/scorer|valid/);
  rows[0].role='coach';
  assert.match(issue(rows,p),/scorer/);
 }
});
test('roles never grant account access and revocation takes effect',()=>{
 const rows=preset(4,p,'head');
 rows[0].user='stat';
 assert.ok(available(rows[0],p,'stat'));
 assert.ok(!available(rows[0],p,'head'));
 assert.ok(available(rows[2],p,'viewer'));
 assert.ok(!available(rows[2],p,'stranger'));
 const revoked={...p,members:['head','viewer']};
 assert.ok(!available(rows[0],revoked,'stat'));
 assert.match(issue(rows,revoked),/former/);
 rows[0].user='viewer';
 assert.ok(!available(rows[0],p,'viewer'));
 assert.match(issue(rows,p),/results/);
});
test('malformed plans and ambiguous labels cannot be published',()=>{
 for(const raw of ['{','[]','{}','[null]',JSON.stringify(preset(limit+1,p,'head')),JSON.stringify([{role:'constructor',name:'x',user:''}])])
  assert.equal(decode(raw),null);
 const rows=preset(2,p,'head');
 rows[0].user='head';rows[1].name=' IPAD 1 ';
 assert.match(issue(rows,p),/different/);
});
