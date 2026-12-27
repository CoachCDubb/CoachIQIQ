import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,finishGame,finishPossession} from '../offline-app/dist/model.js';
import {validateDirectory,lineup,linkPlayers,career,summary} from './roster-data.js';
import {seasonGame} from './season-data.js';
const person=(jersey,name='Morgan')=>({id:crypto.randomUUID(),team:'JV',position:'Guard',status:'Active',year:'2028',name,jersey});
const teams=['JV','Varsity'];
function check(players){validateDirectory({version:1,players},teams);}
test('roster limits are per team, distinguish 0 from 00 and release inactive numbers',()=>{
 const squad=Array.from({length:20},(_,i)=>person(String(i)));
 check([person('00'),person('0')]);
 check([...squad,{...person('0'),team:'Varsity'},{...person('1'),status:'Graduated'}]);
 assert.throws(()=>check([...squad,person('21')]),/20 active/);
 assert.throws(()=>check([person('0'),person('0')]),/already active/);
 assert.throws(()=>check([squad[0],{...squad[0],jersey:'4'}]),/duplicate player/);
 for(const change of [{team:'Unknown'},{jersey:'1a'},{year:'?true'},{name:'Two\nNames'},{id:'abc'},{status:'Deleted'}]){
  assert.throws(()=>check([{...person('3'),...change}]));
 }
});
test('manual substitutions and inactive players stay unlinked',()=>{
 const player=person('1');
 const snapshot=lineup([player,{...person('2'),status:'Inactive'},{...person('3'),team:'Varsity'}],'JV');
 assert.deepEqual(snapshot,[{name:'Morgan',jersey:'1',playerId:player.id}]);
 const m={team:'JV',program:'p',opponent:'East',day:'2026-11-01'};
 const g={team:'JV',opponent:'East',gameDate:m.day,ourRoster:[{name:'New',jersey:'1'},{name:'Morgan',jersey:'2'}]};
 linkPlayers(g,m,snapshot);
 assert.ok(g.ourRoster.every(row=>!row.playerId));
});
function final(p,season,points){
 const m={team:p.team,opponent:'East',program:'p',day:season+'-11-01',us:points,them:0};
 const g=createGame({...m,gameDate:m.day,ourRoster:[{name:p.name,jersey:p.jersey}]},{season});
 linkPlayers(g,m,lineup([p],p.team));
 g.draft.jersey=p.jersey;
 finishPossession(g,points);
 finishGame(g,points,0);
 const payload=JSON.stringify({...g,transferLocked:true,revision:4});
 return seasonGame({source:g.id,revision:4,sport:'basketball',payload},m);
}
test('career uses frozen IDs across seasons, promotions, renames and reused jerseys',()=>{
 const p=person('00');
 const first=final(p,'2026',3);
 const next=final({...p,team:'Varsity',name:'Morgan Lee',jersey:'2'},'2027',2);
 const other=final(person('00'),'2027',2);
 const old={...first,ourRoster:[{jersey:'00',name:'Morgan'}]};
 const games=[next,other,old,first];
 const rows=career(games,'p',p.id);
 assert.deepEqual(rows.map(r=>[r.team,r.jersey]),[['Varsity','2'],['JV','00']]);
 assert.deepEqual(summary(rows).slice(0,4),[2,2,5,'2/2 · 100%']);
 assert.deepEqual(career(games,'another',p.id),[]);
 assert.equal(summary(career(games,'p',other.ourRoster[0].playerId))[2],2);
});

import {linkedPlayers} from './roster-data.js';
import {analysisHTML} from './season-view.js';
test('season program totals combine a number change but keep another player with the old name and number separate',()=>{
 const p=person('00');
 const a=final(p,'2026',2),b=final({...p,jersey:'24'},'2026',3),c=final(person('00'),'2026',2);
 const games=[b,c,a,{...a,rosterProgram:'foreign'}];
 const groups=linkedPlayers(games,'p');
 assert.equal(groups.size,2);
 assert.deepEqual(summary(groups.get(p.id)).slice(0,3),[2,2,5]);
 const html=analysisHTML(games,{team:'JV',season:'2026',program:'p',tab:'Players'});
 assert.match(html,/Program players/);
 assert.match(html,/#24, #00/);
});
test('ambiguous linked rosters cannot double credit a career',()=>{
 const p=person('00'),g=final(p,'2026',2);
 g.ourRoster.push({...g.ourRoster[0],jersey:'01'});
 assert.deepEqual(career([g],'p',p.id),[]);
 g.ourRoster[1]={...g.ourRoster[0],playerId:crypto.randomUUID()};
 assert.deepEqual(career([g],'p',p.id),[]);
});
