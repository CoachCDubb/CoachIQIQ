import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../dist/model.js';
import * as B from '../dist/basketball.js';

const game=()=>M.createGame({team:'A',opponent:'B',gameDate:'2026-10-12'});
test('optional credits never add prompts or alter scoring, survive backups and ignore voided plays',()=>{
 const g=game();
 for(const preset of ['Basic','Standard','Advanced']){
  for(const k of Object.keys(B.creditNames))assert.equal(B.preset(preset)[k],false);
 }
 B.apply(g,{...B.preset('Basic'),assist:true});
 g.draft.jersey='5';
 M.quickOutcome(g,'made3',g.draft.id);
 assert.equal(g.pendingCredit,null);
 const p=g.possessions[0],play=B.creditPlays(p)[0];
 assert.throws(()=>B.setExtra(g,play.pid,play.key,'5',0),/teammate/);
 assert.throws(()=>B.setExtra(g,play.pid,play.key,'2',1),/changed/);
 B.setExtra(g,play.pid,play.key,'0',0);
 const copy=M.validateImportedGame(M.clone(g));
 assert.equal(B.playerImpact(copy.possessions,'offense').find(r=>r.jersey==='0').assist,1);
 assert.equal(copy.possessions[0].points,3);
 B.setExtra(g,play.pid,play.key,'none',0);
 assert.equal(B.creditPlays(p)[0].value,'none');
 B.setExtra(g,play.pid,play.key,'2',0);
 M.undoPossession(g);
 assert.deepEqual(B.playerImpact(g.possessions,'offense'),[]);
 assert.throws(()=>B.setExtra(g,play.pid,play.key,'7',0));
});
test('blocks and steals belong to defenders while fouls drawn belong to shooters',()=>{
 const p={teamSide:'defense',forcedTurnover:true,playEvents:[{type:'miss2'},{type:'foulFreeThrows'},{type:'ftMiss'}]};
 assert.deepEqual(B.creditPlays(p).map(x=>[x.kind,x.side]),[['block','offense'],['drawn','defense'],['steal','offense']]);
 assert.equal(B.playerImpact([p],'offense').length,0);
 p.extraCredits={'block-0':'11','steal-0':'11','drawn-1':'6'};
 assert.equal(B.playerImpact([p],'defense')[0].drawn,1);
 assert.equal(B.playerImpact([p],'offense')[0].block,1);
 assert.equal(B.playerImpact([p],'offense')[0].steal,1);
 p.ball='Dead';
 assert.equal(B.playerImpact([p],'offense')[0].steal,0);
});
test('TS, AST/TO and lineup margin use the selected possessions and assigned attempts',()=>{
 const lineup=['1','2','3','4','5'];
 const log=[
  {teamSide:'offense',points:3,lineup,playEvents:[{type:'made3',jersey:'1'}]},
  {teamSide:'defense',points:2,lineup,playEvents:[{type:'made2',jersey:'1'}]},
  {teamSide:'offense',points:2,playEvents:[{type:'made2',jersey:'2'}],extraCredits:{'assist-0':'1'}},
  {teamSide:'offense',points:0,turnover:true,playEvents:[{type:'turnoverCommitted',jersey:'1'}]}];
 const r=B.playerImpact(log,'offense',[{side:'our',jersey:'1',made:true}])[0];
 assert.equal(r.margin,1);
 assert.equal(r.trips,2);
 assert.equal(r.ts,'139%');
 assert.equal(r.ratio,'1.00');
 assert.equal(B.playerImpact(log,'defense')[0].trips,0);
});
test('zone shares only count located field goals and respect saved values',()=>{
 const rows=B.zones([{type:'made2',spot:{x:250,y:52}},{type:'miss2',spot:{x:240,y:60}},
  {type:'made3',spot:{x:40,y:70}},{type:'ftMade'},{type:'miss3'}]);
 assert.deepEqual(rows.map(r=>[r.label,r.fg,r.share,r.pps]),[['Rim','50%','67%','1.00'],['Left corner 3','100%','33%','3.00']]);
});
test('scoring breakdown avoids inferring half court from untracked trips',()=>{
 const profile=B.scoringProfile([
  {teamSide:'defense',points:0,forcedTurnover:true,period:1,playEvents:[]},
  {teamSide:'offense',period:1,transition:true,points:2,playEvents:[{type:'made2',spot:{x:250,y:76}}]},
  {teamSide:'offense',points:2,playEvents:[{type:'ato'},{type:'offensiveRebound'},{type:'made2'}]},
  {teamSide:'offense',points:0,trackedTags:['transition'],playEvents:[]}
 ],'offense');
 assert.equal(profile.half.n,1);
 assert.equal(profile.transition.ppp,'2.00');
 assert.equal(profile.ato.ppp,'2.00');
 assert.equal(profile.second,2);
 assert.equal(profile.paint,2);
 assert.equal(profile.after,2);
});
test('removing a basket on correction removes its assist and invalid imported numbers fail',()=>{
 const g=game();
 B.apply(g,B.preset('Basic'));
 M.quickOutcome(g,'made2',g.draft.id);
 const p=g.possessions[0];
 B.setExtra(g,p.possessionId,'assist-0','7',0);
 const bad=M.clone(g);
 bad.possessions[0].extraCredits['assist-0']='bad';
 assert.throws(()=>M.validateImportedGame(bad),/Invalid extra/);
 M.correctPossession(g,p.possessionId,{...p,points:0,playEvents:[]},'No basket');
 assert.deepEqual(p.extraCredits,{});
 assert.equal(B.creditPlays(p).length,0);
});
