// A trip commits all attempts in one device write. Each attempted free throw
// retains its own ID for retries, school publication, correction and undo.
export function freeThrows({station,team,previous,floor,add,row,button,sheet,live,commit}){
 const g=station.game;
 const d=sheet((team?g.opponent:g.team)+' · '+(previous?'And-one free throw':'Free throws'));
 let player=previous?.player??'',results=[],count=previous?1:2;
 const options=row(d),players=row(d,'row jerseys');
 if(!previous){
  for(const n of [1,2,3])button(options,n===1?'1 shot':n+' shots',()=>{count=n;results=[];draw();});
  const numbers=team?[...new Set(g.events.filter(e=>e.side&&!e.void&&e.player).map(e=>e.player))]:floor.length?floor:g.roster;
  for(const n of ['',...numbers]){
   const pick=button(players,n?'#'+n:'Team only',()=>{player=n;draw();});
   pick.dataset.n=n;
   if(n&&!team)live.jersey(pick,station,n);
  }
 }
 const note=add(d,'p'),actions=row(d),summary=add(d,'strong'),bar=row(d);
 for(const made of [true,false])button(actions,made?'Made':'Missed',()=>{if(results.length<count)results.push(made);draw();},made?'make':'miss');
 button(bar,'Cancel',()=>d.close());
 const undo=button(bar,'Undo attempt',()=>{results.pop();draw();});
 const save=button(bar,'Save free throws',async()=>{
  if(!d.open||results.length!==count)return;
  d.close();
  await commit(results.map(made=>({side:team,kind:'ft',made,value:1,player})));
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
