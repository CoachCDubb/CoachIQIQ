// Replay the same chronological log as the box score. A jersey is a string:
// 0 and 00 are different players. Never stitch together hypothetical lineups.
function group(rows,five){
 if(five?.length!==5||new Set(five).size!==5||five.some(n=>!/^\d{1,3}$/.test(n)))return;
 const players=[...five].sort((a,b)=>Number(a)-Number(b)||String(a).localeCompare(String(b)));
 const id=players.join('/');
 if(!rows.has(id))rows.set(id,{id,players,points:[0,0],production:[0,0],samples:[0,0],boards:[0,0]});
 return rows.get(id);
}
export function sharedFives(log){
 const rows=new Map();
 let floor=new Set();
 for(const e of [...log].reverse()){
  if(e.void)continue;
  if(e.kind==='sub'&&e.side===0){
   if(e.five)floor=new Set(e.five);
   else {floor.delete(e.out);floor.add(e.player);}
   continue;
  }
  if(!['fg','ft','oreb','dreb'].includes(e.kind))continue;
  const row=group(rows,[...floor]);
  if(!row)continue;
  if(e.kind==='fg'){
   row.samples[e.side]++;
   if(e.made)row.production[e.side]+=e.value;
  }
  if(e.kind==='oreb'||e.kind==='dreb')row.boards[e.side]++;
  if(e.made)row.points[e.side]+=e.value;
 }
 return [...rows.values()];
}
export function trackerFives(trips){
 const rows=new Map();
 for(const p of trips){
  if(p.voided)continue;
  const row=group(rows,p.lineup);
  if(!row)continue;
  const i=p.teamSide==='offense'?0:1;
  row.samples[i]++;
  row.points[i]+=p.points;
  row.production[i]+=p.points;
  row.boards[i]+=p.offensiveRebounds||0;
  for(const event of p.playEvents||[])if(event.rebound==='defensive')row.boards[1-i]++;
 }
 return [...rows.values()];
}
const sum=a=>a[0]+a[1];
export function rankFives(rows,key){
 const side=key==='defense'?1:0;
 return rows.map(r=>{
  const n=key==='margin'?Math.min(...r.samples):key==='rebounds'?sum(r.boards):r.samples[side];
  const score=key==='margin'?r.points[0]-r.points[1]:key==='rebounds'?r.boards[0]/n:r.production[side]/n;
  return {r,n,score};
 }).filter(x=>x.n>0||key==='margin'&&(sum(x.r.points)>0||sum(x.r.samples)>0)).sort((a,b)=>Number(b.n>=5)-Number(a.n>=5)||
   (side?a.score-b.score:b.score-a.score)||b.n-a.n||a.r.id.localeCompare(b.r.id));
}
const titles={offense:'Best offense',defense:'Best defense',margin:'Scoring margin',rebounds:'Rebounding'};
export function bestFivePanel(parent,rows,{tracker=false,five=[],roster=[],ui={}}={}){
 function add(root,tag,text,cls){
  const el=document.createElement(tag);if(cls)el.className=cls;
  if(text!=null)el.textContent=text;root.append(el);return el;
 }
 const box=add(parent,'details',null,'best-five');
 const summary=add(box,'summary','Best five · Compare lineups');
 summary.setAttribute('aria-label','Best five · Compare lineups');
 box.open=!!ui.open;
 box.ontoggle=()=>{if(box.isConnected)ui.open=box.open;};
 const body=add(box,'div');
 add(body,'p','Full game · Only groups that played together. '+(tracker?'Uses completed possessions. Excludes technical free throws and manual score adjustments.':'Offense and defense compare field goal points per shot. Margin includes free throws.'));
 if(!rows.length){
  add(body,'strong',tracker?'Select five players, then record a possession.':'Confirm five in Rotation, then record shots or rebounds.');
  return;
 }
 const tabs=add(body,'div',null,'five-tabs'),list=add(body,'div');
 const choices=Object.entries(titles).map(([key,title])=>{
  const b=add(tabs,'button',title);b.type='button';
  b.onclick=()=>{ui.key=key;draw();};return [key,b];
 });
 const sample=tracker?'possessions':'shots';
 function draw(){
  const key=ui.key||'offense',i=key==='defense'?1:0;
  for(const [k,b] of choices)b.setAttribute('aria-pressed',String(k===key));
  list.replaceChildren();
  const ranked=rankFives(rows,key);
  const target=key==='margin'?'5 '+sample+' for each team':key==='rebounds'?'5 recorded rebounds': '5 '+sample+(i?' by the opponent':' by us');
  const note=key==='defense'?'Lower is better. ':key==='rebounds'?'Share of all recorded rebounds won by us. ':'';
  add(list,'p',note+(ranked[0]?.n>=5?'Minimum to rank · ':'Too early to rank. Each group needs ')+target+'.');
  if(!ranked.length)add(list,'strong','No results yet for this category.');
  let rank=0;
  ranked.forEach(({r,n,score},index)=>{
   if(!index||ranked[index-1].score!==score)rank=index+1;
   const row=add(list,'div',null,'five-row');
   const active=five.length===5&&r.players.every(j=>five.includes(j));
   add(row,'small',(n<5?'Small sample':(index&&rank===1?'Tied · ':'')+'Rank '+rank)+(active?' · On court':''));
   add(row,'strong',r.players.map(j=>'#'+j).join('  '));
   const names=r.players.map(j=>roster.find(p=>p.jersey===j)?.name||'#'+j);
   if(names.some(s=>!s.startsWith('#')))add(row,'span',names.join(' · '));
   const value=key==='margin'?(score>0?'+':'')+score+' · Us '+r.points[0]+' to '+r.points[1]+' · '+r.samples.join(' / ')+' '+sample:
    key==='rebounds'?Math.round(score*100)+'% · Won '+r.boards[0]+' of '+n:
    score.toFixed(2)+' per '+(tracker?'possession':'shot')+' · '+r.production[i]+' points '+(i?'allowed':'scored')+' on '+n+' '+(n===1?sample.slice(0,-1):sample);
   add(row,'b',value);
  });
 }
 draw();
}
