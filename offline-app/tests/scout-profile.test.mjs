import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../dist/season.js';
import * as M from '../dist/model.js';
test('automatic rematch respects season labels, team, program, date, exclusions, replacements and practice',()=>{
 const g=M.trainingGames().at(-1);
 const prior=S.library(M.trainingGames())[0];
 const match={...prior,opponent:'  storm ',gameDate:'2026-01-01',id:'a'};
 assert.equal(S.meetings([match],g).length,1);
 for(const x of [{practice:false},{id:g.id},{team:'JV'},{season:'Prior'},{excluded:true},{gameDate:'2099-12-30'},{trackingProgram:'Other'}]){
  assert.equal(S.meetings([{...match,...x}],g).length,0);
 }
 const corrected={...match,id:'b',teamLinkCorrection:{sourceGameId:match.id}};
 assert.deepEqual(S.meetings(S.library([match,corrected]),g).map(x=>x.id),['b']);
 assert.equal(S.meetings([match],{...g,season:''}).length,0);
});
test('scout separates reassigned jerseys and unknown points and ignores voids and duplicate tags',()=>{
 const game=name=>({id:name,opponentRoster:[{jersey:'0',name}],possessions:[
  {teamSide:'defense',points:3,playEvents:[{type:'made3',jersey:'0',spot:{x:10,y:12}},{type:'cut'},{type:'cut'}]},
  {teamSide:'defense',points:2,playEvents:[{type:'made2'}]},
  {teamSide:'defense',points:2,voided:true,playEvents:[{type:'made2'}]}]});
 const scout=S.scout([game('A'),game('B')]);
 assert.equal(scout.players.length,2);
 assert.equal(scout.spots.length,2);
 assert.equal(scout.unassigned,4);
 assert.deepEqual(scout.actions,[['Cut',2,6,'3.00']]);
});
test('season change compares two complete three-game windows',()=>{
 const finals=S.library(M.trainingGames());
 assert.deepEqual(S.formChange(finals),[]);
 assert.ok(S.formChange([...finals,...finals]).length>=3);
 assert.deepEqual(S.formChange([...finals,{...finals[0],trackingGaps:[{}]}]),[]);
});
