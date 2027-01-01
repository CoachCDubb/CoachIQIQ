import {visitors} from './bench.js';
// A trip commits all attempts in one device write. Each attempted free throw
// retains its own ID for retries, school publication, correction and undo.
export function freeThrows({station,team,previous,foul,floor,add,row,button,sheet,live,commit}){
 const g=station.game;
 const d=sheet((team?g.opponent:g.team)+' · '+(previous?'And-one free throw':'Free throws'));
 let player=previous?.player??'',results=[],count=previous?1:2;
 let offender='';
 if(foul){
  add(d,'strong','Personal foul · '+(team?g.team:g.opponent));
  add(d,'small','Records one new foul with the free throws. If already counted, cancel and use Free throws.');
  const list=row(d,'row jerseys');
  for(const n of ['',...(team?(floor.length?floor:g.roster):visitors(g))]){
   const b=button(list,n?'#'+n:'Team only',()=>{
    offender=n;
    for(const other of list.children)other.setAttribute('aria-pressed',String(b===other));
   });
   if(n&&team)live.jersey(b,station,n);
   b.setAttribute('aria-label','Foul · '+(n?'#'+n:'Team only'));
   b.setAttribute('aria-pressed',String(!n));
  }
  add(d,'strong','Shooter · '+(team?g.opponent:g.team));
 }
 const options=row(d),players=row(d,'row jerseys');
 if(!previous){
  for(const n of [1,2,3])button(options,n===1?'1 shot':n+' shots',()=>{count=n;results=[];draw();});
  const numbers=team?visitors(g):floor.length?floor:g.roster;
  for(const n of ['',...numbers]){
   const pick=button(players,n?'#'+n:'Team only',()=>{player=n;draw();});
   pick.dataset.n=n;
   if(n&&!team)live.jersey(pick,station,n);
   if(foul)pick.setAttribute('aria-label','Shooter · '+(n?'#'+n:'Team only'));
  }
 }
 const note=add(d,'p'),actions=row(d),summary=add(d,'strong'),bar=row(d);
 for(const made of [true,false])button(actions,made?'Made':'Missed',()=>{if(results.length<count)results.push(made);draw();},made?'make':'miss');
 button(bar,'Cancel',()=>d.close());
 const undo=button(bar,'Undo attempt',()=>{results.pop();draw();});
 const save=button(bar,foul?'Save foul and free throws':'Save free throws',async()=>{
  if(!d.open||results.length!==count)return;
  d.close();
  const plays=results.map(made=>({side:team,kind:'ft',made,value:1,player}));
  if(foul)plays.unshift({kind:'foul',side:1-team,player:offender});
  await commit(plays);
 },'primary');
 function draw(){
  for(const [i,b] of [...options.children].entries())b.setAttribute('aria-pressed',String(count===i+1));
  for(const b of players.children)b.setAttribute('aria-pressed',String(player===b.dataset.n));
  note.textContent=(player?'#'+player:'Team only')+' · '+(count===results.length?'Check attempts before saving':'Attempt '+(results.length+1)+' of '+count);
  summary.textContent=results.map((made,i)=>(i+1)+'. '+(made?'Made':'Missed')).join('   ·   ');
  for(const b of actions.children)b.disabled=results.length===count;
  undo.disabled=!results.length;save.disabled=results.length!==count;
 }
 draw();
}
