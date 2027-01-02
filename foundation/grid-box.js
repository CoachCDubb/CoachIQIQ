import {categories,labels,slots,jersey,identity} from './grid-players.js';
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const keyFor=p=>p.local?p.number:p.number+'@'+p.id;
function playerName(key,roster){
 const p=roster.find(p=>p.local?p.number===key:p.id===identity(key));
 return '#'+jersey(key)+(p?' '+p.name:key.includes('@')?' · '+identity(key).slice(-4):'');
}
export function creditsText(e,roster,side){
 const ours=slots(e.type,side)[0];
 return Object.entries(e.credit||{}).map(([k,v])=>labels[k]+' '+playerName(v,ours.includes(k)?roster:[])).join(' · ');
}
export function bindPlayers(d,type,side,roster,names,log,state,prior={}){
 const groups=slots(type,side),values=[];
 const host=d.querySelector('.gd-credit');
 if(!groups.flat().length)return ()=>({});
 const recent=new Map();
 for(let i=log.length-1;i>=0;i--){
  const e=log[i],ours=slots(e.type,state.history[i].before.side)[0];
  for(const [k,v] of Object.entries(e.credit||{})){
   const key=(ours.includes(k)?0:1)+k;
   if(!recent.has(key))recent.set(key,[]);
   const list=recent.get(key);
   if(list.length<3&&!list.includes(v))list.push(v);
  }
 }
 for(const team of [0,1]){
  if(!groups[team].length)continue;
  const block=document.createElement(team===0?'div':'details');
  if(team===1&&groups[team].some(k=>prior[k]))block.open=true;
  block.innerHTML=team===0?'<b>'+esc(names[team])+' · optional</b>':'<summary>'+esc(names[team])+' · optional</summary>';
  host.append(block);
  for(const role of groups[team]){
   const picks=recent.get(team+role)||[];
   const line=document.createElement('div');line.className='gd-credit-line';
   line.innerHTML='<label>'+labels[role]+'<input type="text" inputmode="numeric" pattern="[0-9]{1,3}" maxlength="3" placeholder="#" name="'+role+'"></label><div></div>';
   const input=line.querySelector('input'),sideBox=line.querySelector('div');
   const list=team?[]:roster;
   let selected=prior[role]||'';
   function show(){
    const matches=list.filter(p=>p.number===input.value);
    if(selected&&jersey(selected)!==input.value)selected='';
    if(!selected&&matches.length===1)selected=keyFor(matches[0]);
    sideBox.innerHTML='';
    if(list.length){
     const options=matches.length>1?matches:list;
     const sel=document.createElement('select');sel.setAttribute('aria-label',labels[role]+' roster');
     const text=selected&&(selected.includes('@')||list[0]?.local)?'Clear player':matches.length>1?'Choose player':input.value?'Number only':'Choose player';
     sel.add(new Option(text,''));
     for(const p of options)sel.add(new Option('#'+p.number+' '+p.name+(p.local?'':' · '+[p.offense,p.defense,p.special].filter(Boolean).join('/')),keyFor(p)));
     if(selected.includes('@')&&!options.some(p=>keyFor(p)===selected))sel.add(new Option(playerName(selected,list),selected));
     sel.value=selected.includes('@')||list[0]?.local?selected:'';
     sel.onchange=()=>{selected=sel.value;input.value=jersey(selected);show();};
     sideBox.append(sel);
    }
    if(input.value){
     const clear=document.createElement('button');clear.type='button';
     clear.textContent='Clear '+playerName(selected||input.value,list);
     clear.onclick=()=>{selected='';input.value='';show();};sideBox.append(clear);
    }else for(const [i,rec] of picks.entries()){
     const b=document.createElement('button');b.type='button';b.textContent=(i?'':'Last · ')+playerName(rec,list);
     b.onclick=()=>{selected=rec;input.value=jersey(selected);show();};sideBox.append(b);
    }
   }
   input.value=jersey(selected);input.oninput=()=>{selected='';show();};input.onfocus=()=>input.select();
   show();block.append(line);
   values.push(()=>{
    if(!input.value)return {};
    if(!selected&&list.filter(p=>p.number===input.value).length>1)throw Error('Choose which player wears #'+input.value+' for '+labels[role]+'.');
    return {[role]:selected||input.value};
   });
  }
 }
 return ()=>Object.assign({},...values.map(f=>f()));
}
export function boxView(box,side,names,roster,line,history,button,canEdit){
 const rows=box.teams[side];
 const controls='<div class="gd-row">'+names.map((name,i)=>button('team'+i,name,i===side?'gd-active':'')).join('')+'</div>';
 const leaders=[
  ['Passing','passing','att','yd'],['Rushing','rush','carries','yd'],['Receiving','receiving','rec','yd'],['Tackles','tackles','tackles','total']
 ].map(([title,key,flag,unit])=>{
  const qualified=rows.filter(a=>a[flag]).sort((a,b)=>(b[key]||0)-(a[key]||0));
  if(!qualified.length)return '';
  const best=qualified[0],tied=qualified.filter(a=>a[key]===best[key]).length;
  return button('focus'+rows.indexOf(best),title+' · '+(best[key]||0)+' '+unit+'\n'+playerName(best.key,roster)+(tied>1?' · tied':''),'gd-star41');
 }).join('');
 const summary='<div class="gd-stars41">'+leaders+'</div><h3>'+esc(names[side])+' · Player stats</h3><p>Totals include credited plays only. Tap a player to review their plays.</p>';
 const tables=categories.map(([title,flag,cols])=>{
  const active=rows.filter(a=>a[flag]).sort((a,b)=>(b[cols[0][0]]||0)-(a[cols[0][0]]||0)||jersey(a.key).localeCompare(jersey(b.key)));
  if(!active.length)return '';
  return '<h3>'+title+'</h3><div class="gd-table"><table><thead><tr><th>Player</th>'+cols.map(([,name])=>'<th>'+name+'</th>').join('')+'</tr></thead><tbody>'+
   active.map(a=>'<tr><th>'+button('focus'+rows.indexOf(a),playerName(a.key,roster))+'<span>'+esc(playerName(a.key,roster))+'</span></th>'+cols.map(([key])=>'<td>'+(a[key]??0)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 }).join('')||'<p>No player credits for this team yet.</p>';
 const missing=box.missing.filter(({roles,index})=>roles.some(role=>slots(history[index].type,history[index].before.side)[side].includes(role)));
 const missingLabel=missing.length+(missing.length===1?' play needs a player':' plays need a player');
 const review=missing.length?'<details class="gd-missing"><summary>'+missingLabel+' · '+esc(names[side])+'</summary>'+missing.map(({index,roles})=>'<b class="gd-needs41">Missing · '+roles.filter(r=>slots(history[index].type,history[index].before.side)[side].includes(r)).map(r=>labels[r]).join(' · ')+'</b>'+line(history[index])).join('')+'</details>':'';
 const gaps=missing.length&&!canEdit?'<p>'+missingLabel+' for this team.</p>':'';
 return controls+summary+(canEdit?review:gaps)+tables+'<p>TFL = tackles for loss. Two tacklers each get an assist and split any loss. Shared sacks count as half each. Sacks are separate from passing attempts.</p>';
}
export function playerDetail(a,roster,history,line,button,team){
 const fields=[
  ['Passing','passer',(a.cmp||0)+' / '+(a.att||0)+' · '+(a.passing||0)+' yd · '+(a.passTD||0)+' TD · '+(a.int||0)+' INT · '+(a.taken||0)+' sacks taken'],
  ['Rushing','carries',a.carries+' carries · '+a.rush+' yd · '+a.avg+' per carry · '+a.rushTD+' TD'],
  ['Receiving','targets',a.rec+' catches on '+a.targets+' targets · '+a.receiving+' yd · '+a.recTD+' TD']
 ];
 const cards=fields.filter(([,k])=>a[k]).map(([name,k,text])=>{
  const key={passer:'pass',carries:'rush',targets:'rec'}[k];
  return '<div class="gd-line"><b>'+name+'</b>'+text+'<span>'+(a[key+'First']||0)+' first downs · '+(a[key+'Conversions']||0)+' third or fourth down conversions</span></div>';
 }).join('');
 const other=categories.slice(3).filter(([,k])=>a[k]).map(([name,,cols])=>'<div class="gd-line"><b>'+name+'</b>'+cols.filter(([k])=>a[k]).map(([k,title])=>title+' '+a[k]).join(' · ')+'</div>').join('');
 return button('Players','All players')+'<h3>'+esc(team)+' · '+esc(playerName(a.key,roster))+'</h3>'+cards+other+'<h3>Credited plays</h3>'+[...a.entries].reverse().map(i=>line(history[i])).join('');
}
