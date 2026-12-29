import {test} from 'node:test';
import assert from 'node:assert/strict';
import {audit,allowed,capacity,validShortcut,shortcutAllowed,summary,diagnosticReport,readChecks,checklist} from './pilot-data.js';

test('only recognized roles with explicit grants appear in effective access',()=>{
 const p={owner:'o',members:['o','a','b','c','d','e'],staff:{
  a:{role:'Manager',development:true},b:{role:'Assistant coach',practice:true,development:true},
  c:{role:'Read only',results:true},d:{role:'Legacy',schedule:true},e:{role:'Manager',results:'false'},
  former:{role:'Manager',results:true}}};
 assert.deepEqual(audit(p).map(r=>r.enabled.length),[5,0,2,0,0,0]);
 assert.equal(audit(p).filter(r=>r.review).length,4);
 assert.equal(allowed(p,'former','results'),false);
 assert.equal(allowed(null,'o','practice'),false);
});
test('shortcut only survives if offline before first snapshot or authorized for that program',()=>{
 const m={program:'a',id:'one',team:'JV',opponent:'East',day:'2027-01-01'};
 assert.ok(shortcutAllowed(m,[],false));
 assert.ok(!shortcutAllowed(m,[],true));
 assert.ok(!shortcutAllowed(m,[{id:'b',results:true}],true));
 assert.ok(!shortcutAllowed(m,[{id:'a',results:false}],false));
 assert.ok(shortcutAllowed(m,[{id:'a',results:true}],true));
 for(const broken of [null,{},false,{...m,id:'x/y'},{...m,team:0}])assert.ok(!validShortcut(broken));
});
test('headroom separates missing estimates from low space',()=>{
 const mb=1048576;
 assert.equal(capacity({quota:0}),null);
 assert.equal(capacity({quota:100*mb,usage:50*mb}).low,false);
 assert.deepEqual(capacity({quota:mb,usage:2*mb}),{free:0,low:true});
});
test('invalid manual results never complete a rehearsal',()=>{
 assert.deepEqual(readChecks('bad',2),[0,0]);
 assert.deepEqual(readChecks(JSON.stringify([1,'2',Date.now()+3600000]),3),[1,0,0]);
 assert.equal(checklist(false).length,4);
 assert.equal(checklist(true).length,7);
 const ok=[{name:'Storage',state:'Passed',details:'Jordan Lee'}];
 assert.equal(summary(ok,[1,0]),'Review needed');
 assert.equal(summary(ok,[1,1]),'Rehearsal complete');
 assert.equal(summary([{state:'Unknown'}],[1]),'Review needed');
 assert.equal(summary([{state:'Needs attention'}],[1]),'Needs attention');
 assert.doesNotMatch(diagnosticReport(ok,[1],'8F'),/Jordan/);
});

import {pilot,productionConfig} from './release.js';
import {pendingCounts} from './launch.js';
test('production binds the selected project, rejects pilot, demo and privileged config',()=>{
 const id='school-1234';
 const config={projectId:id,apiKey:'AIza'+'a'.repeat(35),authDomain:id+'.firebaseapp.com',appId:'1:123:web:abc',messagingSenderId:'123'};
 assert.deepEqual(productionConfig(id,{...config,measurementId:'unused'}),config);
 for(const change of [{private_key:'secret'},{projectId:'other'},{authDomain:pilot.authDomain},{appId:pilot.appId},{apiKey:pilot.apiKey},{messagingSenderId:'xx'}])
  assert.throws(()=>productionConfig(id,{...config,...change}));
 for(const projectId of ['demo-club',pilot.projectId,'../bad'])assert.throws(()=>productionConfig(projectId,{...config,projectId,authDomain:projectId+'.firebaseapp.com'}));
});
test('sign out checks pending plays beyond the selected program without mixing users',()=>{
 const storage={'shared-stat:["p","g","staff"]:1':1,'shared-stat:["q","h","staff"]:1':1,'shared-stat:["p","i","other"]:1':1};
 assert.deepEqual([...pendingCounts(storage,null,'staff').keys()],['g','h']);
 assert.deepEqual([...pendingCounts(storage,'p','staff').keys()],['g']);
});

import {verifySite} from './verify-release.js';
test('hosted check reads the site root and rejects wrong bytes and unavailable assets',async()=>{
 const assets=new Map([['index.html',Buffer.from('ok')],['sw.js',Buffer.from('worker')]]);
 const urls=[];
 await verifySite('school-123',assets,async url=>{
  urls.push(url);
  return new Response(url.endsWith('/')?'ok':'worker');
 });
 assert.deepEqual(urls,['https://school-123.web.app/','https://school-123.web.app/sw.js']);
 await assert.rejects(verifySite('school-123',assets,async()=>new Response('ok')),/sw.js/);
 await assert.rejects(verifySite('school-123',assets,async()=>new Response('',{status:403})));
});

import {schoolConfig} from './school.js';
test('school check reads only the approved app and native database, rejects pilot before CLI access',()=>{
 const project='school-hoops';
 const sdkConfig={projectId:project,authDomain:project+'.firebaseapp.com',apiKey:'AIza'+'z'.repeat(35),messagingSenderId:'255',appId:'1:255:web:abc123',locationId:'unused'};
 const db={name:'projects/'+project+'/databases/(default)',locationId:'us-central1',type:'FIRESTORE_NATIVE'};
 const calls=[];
 const read=(id,command,key)=>{
  calls.push([id,command,key]);
  return key==='WEB'?{sdkConfig}:db;
 };
 assert.throws(()=>schoolConfig(pilot.projectId,read));
 assert.equal(calls.length,0);
 const result=schoolConfig(project,read);
 assert.equal(result.location,'us-central1');
 assert.equal(result.config.locationId,undefined);
 assert.deepEqual(calls,[[project,'apps:sdkconfig','WEB'],[project,'firestore:databases:get','(default)']]);
 for(const change of [{type:'DATASTORE_MODE'},{name:'other'}, {locationId:''}])
  assert.throws(()=>schoolConfig(project,(id,cmd,key)=>key==='WEB'?{sdkConfig}:{...db,...change}));
 assert.throws(()=>schoolConfig('other-school',read));
});

import {brand,contrast,palettes,gameColors} from './branding.js';
test('school colors remain readable across palette extremes and light and dark surfaces',()=>{
 for(const [color,secondary,accent] of [...Object.values(palettes),['#ffffff','#000000','#ffffff'],['#000000','#ffffff','#000000'],['#ff0fff','#757575','#dddddd']]){
  const t=brand({color,secondary,accent});
  for(const [a,b] of [[t.action,'#ffffff'],[t.ink,'#ffffff'],[t.light,t.deep],[t.night,'#182D41'],[t.secondary,t.onSecondary]])
   assert.ok(contrast(a,b)>=4.5,a+' on '+b);
 }
});
test('legacy programs retain their school color and branding ignores unsafe values',()=>{
 const p=brand({name:'West',color:'#abcDEF',secondary:'red',accent:'url(x)',logo:'https://example.org/badge'});
 assert.equal(p.primary,'#ABCDEF');
 assert.equal(p.mark,'WE');
 assert.equal(p.secondary,'#FFFFFF');
 assert.equal(p.accent,'#102942');
 assert.equal(p.logo,'');
 assert.equal(brand({monogram:'mhs'}).mark,'MHS');
});

test('paired stations receive only validated palette fields',()=>{
 const colors=gameColors({color:'#4169e1',secondary:'bad',accent:'#383E42',name:'private',staff:{team:'secret'},logo:'data:image/png;base64,AAAA'});
 assert.deepEqual(colors,{color:'#4169E1',secondary:'#FFFFFF',accent:'#383E42'});
});
test('Hosting propagation retries transient failures but never accepts stale data',async()=>{
 const assets=new Map([['index.html',Buffer.from('ok')],['app.js',Buffer.from('new')]]);
 let root=0,app=0;
 await verifySite('school-123',assets,async url=>{
  if(url.endsWith('/')){root++;return new Response('ok');}
  if(++app===1)throw Error('temporary failure');
  return new Response(app===2?'stale':'new');
 },[0,0]);
 assert.equal(app,3);assert.equal(root,1);
 await assert.rejects(verifySite('school-123',assets,async()=>new Response('stale'),[0]),/app.js .*index.html/);
});
