import {test} from 'node:test';
import assert from 'node:assert/strict';
import {week,timeline,blankPlan,templateOf,captureRoll,attendanceSummary,progress,validate,library,suggestedBlocks} from './practice-data.js';

const plan=()=>({...blankPlan('Varsity','2027','2027-01-01'),title:'Friday'});
test('gym calendar handles year, leap day and clock boundaries',()=>{
 assert.deepEqual(week('2027-01-01'),['2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01','2027-01-02','2027-01-03']);
 assert.equal(week('2028-03-01')[1],'2028-02-29');
 const rows=timeline('23:50',[{minutes:10},{minutes:5}]);
 assert.equal(rows[0].to,rows[1].from);
 assert.equal(rows[1].to,'00:05 +1');
});
test('templates and duplicates reset work without losing assignments',()=>{
 const d=plan();
 Object.assign(d,{state:'Completed',roll:[{name:'private'}],recap:'recap'});
 Object.assign(d.blocks[0],{lead:'coach',done:true});
 const t=templateOf(d);
 validate('template',t);
 assert.ok(!('roll' in t||'day' in t||'recap' in t));
 for(const source of [d,t]){
  const copy=blankPlan('JV','2028','2028-02-29',source);
  validate('plan',copy);
  assert.deepEqual([copy.team,copy.state,copy.roll,copy.recap,copy.blocks[0].done,copy.blocks[0].lead],['JV','Scheduled',[],'',false,'coach']);
  copy.blocks[0].title='Edit';
  assert.notEqual(d.blocks[0].title,'Edit');
 }
});
test('attendance preserves identity and jersey, excludes inactive and non-counting days',()=>{
 const player={name:'Alex',id:'a',team:'JV',jersey:'3',extra:[{team:'Varsity',jersey:'9'}],status:'Active'};
 const roll=captureRoll([player,{...player,id:'b',status:'Graduated'}],'Varsity');
 assert.equal(roll.length,1);
 assert.equal(roll[0].jersey,'9');
 const next=captureRoll([{...player,name:'New name'},{...player,id:'c'}],'Varsity',roll);
 assert.deepEqual(next.map(x=>x.playerId),['a','c']);
 assert.equal(next[0].name,'Alex');
 const sessions=['Present','Late','Limited','Absent','Excused','Unmarked'].map(mark=>({state:'Completed',roll:[{...roll[0],mark}]}));
 assert.equal(attendanceSummary([...sessions,{state:'Cancelled',roll},{state:'Scheduled',roll}])[0].rate,'75%');
 assert.equal(attendanceSummary(sessions.slice(4))[0].rate,'—');
});
test('progress handles increasing and decreasing goals, including zero',()=>{
 const g={baseline:10,target:0,log:[{value:5}]};
 assert.equal(progress(g).percent,50);
 assert.equal(progress({...g,log:[...g.log,{value:0}]}).achieved,true);
 assert.equal(progress({...g,target:12,log:[{value:13}]}).percent,150);
});
test('invalid dates, agendas, attendance and goals cannot be saved',()=>{
 const row={playerId:'a',name:'Alex',jersey:'3',mark:'Late'};
 const d=plan();
 for(const change of [{day:'2027-02-29'},{start:'24:00'},{roll:[row,row]},{blocks:[]},{blocks:d.blocks.map(b=>({...b,minutes:180}))},{state:'Unknown'}])
  assert.throws(()=>validate('plan',{...d,...change}));
 const g={...d,playerId:'a',skill:'Shooting',target:10,baseline:1,action:'Shoot',unit:'makes',log:[]};
 validate('goal',g);
 assert.throws(()=>validate('goal',{...g,target:1}));
 assert.throws(()=>validate('evaluation',{...g,rating:6,strength:'Form',priority:'Feet'}));
});
test('recommendations preserve the game cue without mutating the library',()=>{
 for(const drill of library)validate('drill',drill);
 const [b]=suggestedBlocks([{label:'Second chance',action:'Rebound.'}]);
 assert.equal(b.title,'Box out and outlet');
 assert.ok(b.cue.startsWith('Rebound.'));
 assert.ok(!library[4].cue.startsWith('Rebound.'));
});
