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
