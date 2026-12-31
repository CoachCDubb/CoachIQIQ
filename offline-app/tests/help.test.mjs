import test from 'node:test';import assert from 'node:assert/strict';import {ARTICLES,TOURS,searchHelp} from '../dist/help-content.js';
test('help articles and tours have unique IDs, valid cross-links and read-only instructions',()=>{assert.equal(new Set(ARTICLES.map(a=>a.id)).size,ARTICLES.length);assert.equal(new Set(TOURS.map(t=>t.id)).size,TOURS.length);for(const a of ARTICLES){assert.ok(a.title&&a.answer&&a.path);assert.ok(TOURS.some(t=>t.id===a.tour));}for(const t of TOURS){assert.ok(t.steps.length>=3);for(const s of t.steps)assert.ok(s.title&&s.text&&s.path);}});
test('common courtside and setup questions find the relevant instructions',()=>{for(const[q,id]of [['I missed a possession','missed'],['Where are my players?','rosters'],['How do I prepare for airplane mode?','offline'],['How do I assign skipped player points?','missing-credit'],['Where is the technical foul button?','technical'],['How do I add game plan objectives?','objectives'],['delete a game','delete'],['How do I back up to my laptop?','backup'],['How do I customize no help and bad closeout?','defense-credit']])assert.equal(searchHelp(q)[0]?.id,id,q);});
test('FT questions include make/miss and scorer instructions',()=>{const results=searchHelp('How do I choose who shot the free throw?');assert.ok(results.some(a=>a.id==='scorer'));assert.ok(results.some(a=>a.id==='free-throws'));assert.match(ARTICLES.find(a=>a.id==='free-throws').answer,/FT missed/);});
test('empty, vague and unrelated questions do not manufacture an answer',()=>{for(const q of ['',null,'how do I','win a national title','upload video'])assert.deepEqual(searchHelp(q),[]);});
test('search is bounded, deterministic and returns original curated answers',()=>{const input='turnover '.repeat(1000);assert.deepEqual(searchHelp(input),searchHelp(input));assert.ok(searchHelp(input).length<=3);for(const a of searchHelp(input))assert.equal(a.answer,ARTICLES.find(x=>x.id===a.id).answer);});
test('coaches can ask about stats and choose the right way to save a game',()=>{
 assert.equal(searchHelp('What does PPP mean?')[0].id,'stat-words');
 assert.equal(searchHelp('How do I customize my Coach Board?')[0].id,'board');
 const backup=searchHelp('download a backup')[0].answer;
 assert.match(backup,/Download game backup/);
 assert.match(backup,/Cloud recovery/);
 assert.match(backup,/Standalone GameDay/);
 const final=ARTICLES.find(x=>x.id==='finish');
 assert.match(final.answer,/Finish on this iPad/);
 assert.match(final.answer,/Send final to CoachSense/);
 assert.match(final.answer,/Export final result & lock/);
});
