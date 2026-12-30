import {add,group,button} from './practice-ui.js';
import {gameCheck} from './game-check.js';

export function bookRows(state){
 const pair=fn=>state.teams.map(fn);
 return [
  ...Array.from({length:state.period},(_,i)=>({label:'Period '+(i+1),values:pair(t=>t.periods[i+1]||0),required:true})),
  {label:'Score',values:pair(t=>t.total.pts),required:true},
  {label:'Fouls',values:pair(t=>t.total.foul+t.total.teamFoul)},
  {label:'Rebounds',values:pair(t=>t.total.oreb+t.total.dreb)},
  {label:'Turnovers',values:pair(t=>t.total.to)},
  {label:'FT made',values:pair(t=>t.total.ft)}
 ];
}
export function compareBook(rows,inputs){
 const differences=[],missing=[],checked=[];
 for(const row of rows){
  const values=inputs.get(row.label)||['',''];
  const optional=!row.required&&values.every(v=>v==='');
  if(optional)continue;
  row.values.forEach((actual,i)=>{
   const label=row.label+' · '+(i?'Opponent':'Us');
   const text=values[i];
   if(!/^\d{1,3}$/.test(text))missing.push(label);
   else if(Number(text)!==actual)differences.push(label+' · Book '+text+' / App '+actual);
   else checked.push(label);
  });
 }
 return {differences,missing,checked};
}
export function bookStatus(state,game,source,online){
 if(!source?.data||!online||source.failed||source.cached||source.pending.length||source.busy)return 'Reconnect and sync this device before confirming.';
 if(game.us!=null&&(source.data.revision!==game.revision||state.teams[0].total.pts!==game.us||state.teams[1].total.pts!==game.them))return 'Posted final and board disagree. Review the play log.';
 if(gameCheck(state,game.crew).issues.length)return 'Resolve game warnings in Game settings.';
 return '';
}
export function bookReminder(state,draft){
 if(![...draft.values()].some(pair=>pair.some(Boolean)))return '';
 const result=compareBook(bookRows(state),draft);
 if(result.differences.length)return 'Scorebook differs · '+result.differences.join('\n')+'\nCancel to review in Box score.';
 return result.missing.length?'Scorebook check incomplete. Cancel to finish in Box score.':'';
}
export function openBook(panel,read,draft=new Map(),onDone=()=>{},review=false){
 const sheet=add(panel,'dialog',null,'book-sheet');
 sheet.setAttribute('aria-label','Compare scorebook');
 const head=group(sheet,'book-head');
 add(head,'strong','Compare scorebook');
 button(head,'Done',()=>sheet.close());
 const {game}=read();
 add(sheet,'p','Use the official book. Enter points for each period separately, then the final running score. The last four rows are optional. Fill both teams or leave the whole row blank.');
 const grid=group(sheet,'book-grid');
 const status=add(sheet,'div',null,'book-result');
 status.setAttribute('role','status');
 const details=add(sheet,'div');
 const jump=button(sheet,'Go to first issue',()=>{
  const target=grid.querySelector('[aria-invalid=true]')||grid.querySelector('[data-missing]');
  target?.focus();target?.select();
 });
 const save=button(sheet,'Download comparison',()=>{
  const report=refresh();
  const a=add(sheet,'a');
  a.href=URL.createObjectURL(new Blob([report],{type:'text/plain'}));
  a.download='GameDay-scorebook.txt';a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 });
 add(sheet,'p','Only this device is checked. Verify Synced on every iPad. Correct plays in Play log before posting. Entries stay on this iPad until you close the board or switch assignments.');
 const cells=new Map();
 button(sheet,'Clear entries',()=>{
  if(!confirm('Clear these comparison numbers? Recorded plays will stay unchanged.'))return;
  draft.clear();
  for(const pair of cells.values())for(const input of pair)input.value='';
  refresh();
 });
 let count=0;
 function refresh(){
  const {game,state,source}=read();
  const rows=bookRows(state);
  if(count!==state.period){
   count=state.period;
   grid.replaceChildren();
   for(const label of ['Book',game.team,game.opponent])add(grid,'strong',label);
   for(const row of rows){
    add(grid,'b',row.label);
    if(!cells.has(row.label))cells.set(row.label,['Us','Opponent'].map(side=>{
     const input=document.createElement('input');
     input.setAttribute('aria-label',row.label+' '+side);
     input.maxLength=3;input.inputMode='numeric';input.placeholder='–';input.value=draft.get(row.label)?.[side==='Us'?0:1]??'';
     input.oninput=()=>{
      draft.set(row.label,cells.get(row.label).map(i=>i.value));
      refresh();
     };
     return input;
    }));
    for(const input of cells.get(row.label))grid.append(input);
   }
  }
  const inputs=new Map([...cells].map(([k,v])=>[k,v.map(i=>i.value)]));
  const result=compareBook(rows,inputs);
  for(const row of rows){
   const values=inputs.get(row.label);
   cells.get(row.label).forEach((input,i)=>{
    const entered=values[i]!=='';
    const wrong=entered&&(!/^\d{1,3}$/.test(values[i])||Number(values[i])!==row.values[i]);
    input.setAttribute('aria-invalid',String(wrong));
    input.toggleAttribute('data-missing',!entered&&(row.required||values.some(Boolean)));
   });
  }
  jump.hidden=!result.differences.length&&!result.missing.length;
  const warning=bookStatus(state,game,source,navigator.onLine);
  const clear=!warning&&!result.differences.length&&!result.missing.length;
  status.dataset.match=String(clear);
  status.textContent=warning|| (result.differences.length?'Review '+result.differences.length+(result.differences.length===1?' difference':' differences'):result.missing.length?'Complete '+result.missing.length+(result.missing.length===1?' field':' fields'):result.checked.length+' values match this board');
  details.replaceChildren();
  for(const line of result.differences)add(details,'p',line);
  save.disabled=!result.checked.length&&!result.differences.length;
  return ['GameDay · Scorebook comparison',new Date().toISOString(),'Board revision '+(source.data?.revision??'unknown'),status.textContent,
   'Us / Opponent · Book vs app',...rows.map(row=>row.label+' · '+inputs.get(row.label).map(v=>/^\d{1,3}$/.test(v)?v:'—').join(' / ')+' vs '+row.values.join(' / ')),
   'Check each station separately.'].join('\n');
 }
 sheet.refresh=refresh;
 window.addEventListener('offline',refresh);
 sheet.onclose=()=>{window.removeEventListener('offline',refresh);sheet.remove();onDone();};
 panel.addEventListener('close',()=>sheet.close(),{once:true,signal:cleanupSignal(sheet)});
 refresh();sheet.showModal();
 if(review&&!jump.hidden)jump.click();
}
function cleanupSignal(sheet){
 const controller=new AbortController();
 sheet.addEventListener('close',()=>controller.abort(),{once:true});
 return controller.signal;
}
