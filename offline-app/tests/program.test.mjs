import test from 'node:test';
import assert from 'node:assert/strict';
import {clean,foulWindow,standards} from '../dist/program.js';
import {court,shotValue,shotConflicts} from '../dist/court.js';
import {evaluate} from '../dist/alerts.js';
import {createGame,validateImportedGame} from '../dist/model.js';

test('preset snapshots survive restore with validated inputs',()=>{
 const g=createGame({team:'A',opponent:'B',gameFormat:'Halves',periodLength:20,gameDate:'2026-01-01'});
 g.program=clean({name:'NCAA men',to:12,limit:-1,shot:'  Open  ',dreb:101});
 assert.equal(g.program.limit,5);
 assert.equal(g.program.shot,'Open');
 assert.equal(g.program.dreb,null);
 assert.deepEqual(validateImportedGame(structuredClone(g)).program,g.program);
});
test('arc at the top and corners drives shot value, drawing and review',()=>{
 const spot={x:250,y:260};
 assert.equal(shotValue(spot),3);
 assert.equal(shotValue(spot,'College'),2);
 assert.equal(shotValue({x:30,y:20},'College'),3);
 assert.equal(shotValue({x:30,y:20},'FIBA'),2);
 assert.match(court([],'FIBA'),/a225 225/);
 assert.equal(shotConflicts([{playEvents:[{type:'made2',spot}]}],'College').length,0);
});
test('team fouls use final half plus overtime, include draft and skip voids',()=>{
 const foul=period=>({period,teamSide:'defense',playEvents:[{type:'foulRetained'}]});
 const g={status:'live',period:3,gameFormat:'Halves',program:clean({name:'NCAA men'}),
 possessions:[foul(1),{...foul(2),voided:true},...Array(5).fill(foul(2))],draft:foul(3)};
 assert.deepEqual(foulWindow(g),[{n:6,next:'1+1'},{n:0,next:''}]);
 g.possessions.push(foul(3),foul(3),foul(3));
 assert.equal(foulWindow(g)[0].next,'2 FT');
});
test('only enough complete rebound opportunities yield a custom cue',()=>{
 const g=createGame({team:'A',opponent:'B'});
 g.program=clean({dreb:75,drebCue:'Hit, find, get'});
 for(let i=1;i<=5;i++)g.possessions.push({teamSide:'defense',period:1,sequence:i,points:0,offensiveRebounds:i<=2?1:0,playEvents:[{type:'miss2',rebound:i<=2?'offensive':'defensive'}]});
 assert.equal(standards(g)[0].status,'Off target');
 assert.equal(evaluate(g).find(a=>a.key==='standard:dreb').tip,'Hit, find, get');
 g.possessions[4].playEvents.push({type:'miss3'});
 assert.equal(standards(g)[0].status,'Pending');
 g.possessions.pop();
 assert.equal(standards(g)[0].status,'Pending');
});
