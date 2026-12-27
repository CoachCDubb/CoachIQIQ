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

import {grantMap,split,summarize,categories} from './shared-data.js';
test('split entry is exclusive, requires an eligible operator and covers scoring',()=>{
 const rows=split(preset(2,p,'head'));
 rows[0].user='stat';
 assert.equal(issue(rows,p),'');
 assert.deepEqual(decode(JSON.stringify(rows)),rows);
 const map=grantMap(rows,8);
 assert.equal(map.fg,'stat');assert.equal(map.sub,'stat');
 assert.equal(map.foul,'head');assert.equal(map.oreb,'head');
 assert.ok(Object.keys(categories).every(k=>map[k]));
 rows[1].stats.push('fg');
 assert.match(issue(rows,p),/only one/);
 rows[1].stats.pop();rows[1].user='viewer';
 assert.match(issue(rows,p),/active role/);
 rows[1].user='stat';
 assert.match(issue(rows,p),/separate/);
 rows[1].user='head';rows[0].stats=['sub'];
 assert.match(issue(rows,p),/free throws/);
});
test('combined entries, corrections, jerseys, lineups and shot attribution',()=>{
 let i=0;
 const events={};
 function record(kind,extra={}){
  const id=String(++i);
  return events[id]={id,kind,time:i,side:0,period:1,player:'00',...extra};
 }
 record('sub',{out:''});
 record('sub',{out:'00',player:'4'});
 record('fg',{made:true,value:3});
 record('spot',{shot:'3',x:25,y:46});
 record('ft',{value:1,made:false});
 record('ast',{player:'4'});record('oreb');
 record('foul');record('teamFoul',{player:''});
 record('period',{period:2});
 record('fg',{side:1,made:true,value:2,period:2});
 const state=summarize(events);
 assert.equal(state.period,2);assert.equal(state.spots.get('3').x,25);
 assert.deepEqual(state.teams.map(t=>t.total.pts),[3,2]);
 assert.equal(state.teams[0].fouls[1],2);
 assert.equal(state.teams[0].players.get('00').foul,1);
 assert.equal(state.teams[0].players.get('00').fta,1);
 assert.deepEqual([...state.teams[0].five],['4']);
 events['3'].void=true;
 assert.equal(summarize(events).teams[0].total.pts,0);
});

import {managerContacts,managerRoute} from './manager-data.js';
test('game manager names are assignable without putting private emails in the shared plan',()=>{
 const rows=split(preset(2,p,'head'));
 const id='manager-'+crypto.randomUUID();
 rows[0].user='head';rows[1].user=id;rows[1].manager='Riley';
 assert.equal(issue(rows,p),'');
 assert.deepEqual(decode(JSON.stringify(rows)),rows);
 const contacts=managerContacts(rows,{[id]:' Riley@School.org '});
 assert.equal(contacts['riley@school.org'],id);
 assert.equal(grantMap(rows,1).foul,id);
 assert.equal(grantMap(rows,1).managers[id],'Riley');
 assert.throws(()=>managerContacts(rows,{}));
 assert.throws(()=>managerContacts([...rows,rows[1]],{[id]:'riley@school.org'}));
 rows[0].user=id;
 assert.ok(issue(rows,p));
 assert.equal(managerRoute('#manager=short/id/'+id),undefined);
 assert.equal(managerRoute('#manager='+'a'.repeat(20)+'/'+'b'.repeat(20)+'/'+id)[2],id);
});
