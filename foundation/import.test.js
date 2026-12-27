import {test} from 'node:test';
import assert from 'node:assert/strict';
import {previewRoster,columns} from './roster-import.js';
const row=(...values)=>({line:6,values:[...values,...Array(7-values.length).fill('')]});
const plan=(rows,players=[])=>previewRoster(rows,players,['Varsity','JV'],'Varsity');
test('repeat upload preserves identities, zero jerseys and omitted players',()=>{
 const rows=[row('00','Jordan Lee'),row('0','Ana Reyes','jv','guard','2028')];
 const {players}=plan(rows);
 assert.equal(players[0].jersey,'00');
 assert.equal(players[1].team,'JV');
 const second=plan(rows.slice(0,1),players);
 assert.deepEqual(second.players,players);
 assert.equal(second.changes[0].action,'Keep');
});
test('exported IDs allow a jersey swap and preserve secondary assignments',()=>{
 const {players}=plan([row('5','Alex'),row('7','Taylor')]);
 players[0].extra=[{team:'JV',jersey:'9'}];
 const next=players.map(p=>row(...columns(p)));
 next[0].values[0]='7';next[1].values[0]='5';
 const result=plan(next,players);
 assert.deepEqual(result.players[0],{...players[0],jersey:'7'});
 assert.equal(result.changes[1].action,'Update');
});
test('ambiguous edits, foreign IDs and directory conflicts never partially save',()=>{
 const {players}=plan([row('1','Alex')]);
 const original=structuredClone(players);
 for(const rows of [[row('2','Alex')],[row('1','Taylor')],[row('3','Bo','X')],[row('3','Bo','JV','Center','20')],
  [row('2','Bo','','','','','unknown')],[row('1','Alex'),row('1','Alex')],[],[row('1','Alex','','Guard')]])
  assert.throws(()=>plan(rows,players));
 assert.deepEqual(players,original);
});

import {formStrip,gameGroups,headToHead,scoreWindow,coachHome} from './dashboard.js';
test('today comes before overdue games and recent results keep ties',()=>{
 const games=[{id:1,day:'2027-01-01'},{id:2,day:'2027-01-02'},{id:3,day:'2027-01-03',us:0,them:0}];
 const {past,future,finals}=gameGroups(games,'2027-01-02');
 assert.deepEqual(past,[games[0]]);
 assert.deepEqual(future,[games[1]]);
 assert.deepEqual(formStrip(finals),{record:'0–0–1',marks:['T'],scored:'0.0',allowed:'0.0'});
 assert.equal(formStrip([]).scored,'—');
});
test('dashboard uses newest posted games, includes ties and scopes rematches to the same team',()=>{
 const finals=[5,3,1,0,-6,-2].map((n,i)=>({day:'2026-01-0'+(6-i),id:String(i),team:i?'A':'JV',opponent:'Blue',us:60+n,them:60}));
 const form=scoreWindow(finals,'5');
 assert.deepEqual([form.record,form.streak,form.close,form.margin],['3–1–1','W3','3–0–1',.6]);
 assert.deepEqual(form.chart,finals.slice(0,5).reverse());
 assert.deepEqual(headToHead(finals,{team:'A',day:'2026-01-04',opponent:'Blue'}),{count:4,last:finals[2],record:'1–2–1'});
 assert.equal(coachHome([],'all',String),'');
});
