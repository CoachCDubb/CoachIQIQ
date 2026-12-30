import {doc,getDocFromServer} from 'firebase/firestore';
import {combine} from './growth.js';
import {mountGrowth} from './growth-view.js';
import {bindSeason} from '../offline-app/dist/season-intel.js';
import {linkedPlayers,summary} from './roster-data.js';
import {readFinal} from './continuity.js';
import {dashboard,aggregate,scout,venues,leagues} from '../offline-app/dist/season.js';
import {scheduleKey,candidates,selection,loadFinals,practiceNotes,playerWindow} from './season-data.js';

const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const unique=values=>[...new Set(values)];
function table(head,rows){
 if(!rows.length)return '<p>No recorded data for this breakdown.</p>';
 const cells=(row,tag)=>'<tr>'+row.map(x=>'<'+tag+'>'+esc(x)+'</'+tag+'>').join('')+'</tr>';
 return '<div class="scroll-table" tabindex="0"><table><thead>'+cells(head,'th')+'</thead><tbody>'+
  rows.map(r=>cells(r,'td')).join('')+'</tbody></table></div>';
}
function select(label,key,values,current,any){
 const option=(v,name)=>'<option value="'+esc(v)+'"'+(current===v?' selected':'')+'>'+esc(name)+'</option>';
 return '<label>'+esc(label)+'<select aria-label="'+esc(label)+'" data-field="'+key+'">'+(any?option('',any):'')+
  values.map(v=>option(v,v||'No season label')).join('')+'</select></label>';
}

function recentForm({recent,prior},player){
 if(!recent.length)return '';
 const windows=[['Latest',recent],['Previous',prior]].filter(([,list])=>list.length);
 if(player){
  return '<h3>'+esc(player)+' · Recent credits</h3>'+
   table(['Team games','Pts','FG','3FG','FT','REB','TO','PF'],windows.map(([k,list])=>[k+' '+list.length,...playerWindow(list,player)]))+
   '<p>Totals count stats recorded for each player. No stats does not mean the player sat out.</p>';
 }
 const rows=windows.map(([k,list])=>{
  const a=aggregate(list);
  const avg=side=>(list.reduce((n,g)=>n+g.finalScore[side],0)/list.length).toFixed(1);
  return [k+' '+list.length,a.record,avg('our'),avg('opponent'),a.attack,a.defense,a.lossRate];
 });
 return '<h3>Last 5 games compared with the 5 before them</h3>'+table(['Games','Record','Scored / game','Allowed / game','Points scored per possession','Points allowed per possession','Turnover %'],rows);
}

export function analysisHTML(all,state){
 const chosen=selection(all,state);
 const {games,previous,pool}=chosen;
 const primary=select('Season','season',unique(all.map(g=>g.season)),state.season)+
  select('Window','limit',['3','5','10'],state.limit,'All games');
 const applied=[state.opponent,state.venue,state.result,state.league].filter(Boolean).map(esc).join(' · ');
 const filters=
  select('Opponent','opponent',unique(pool.map(g=>g.opponent)).sort(),state.opponent,'All opponents')+
  select('Location','venue',venues,state.venue,'All locations')+
  select('Result','result',['Win','Loss','Tie'],state.result,'All results')+
  select('League','league',leagues,state.league,'All leagues');
 let extra='';
 if(state.tab==='Trends'&&games.length){
  const notes=practiceNotes(games);
  extra='<aside><strong>Practice priorities</strong>'+(notes.length?notes.map(n=>
   '<p><b>'+esc(n.label)+'</b> · '+(n.key==='ahead'?'Ahead':'Behind')+' in '+n.count+' of '+n.total+' comparable games. '+esc(n.action)+'</p>').join(''):
   '<p>No recurring edge yet. A suggestion needs at least three gap-free games with points on both sides in a category and the same edge in at least two thirds.</p>')+'</aside>'+recentForm(chosen);
 }
 if(state.tab==='Players'){
  const players=linkedPlayers(games,state.program);
  if(players.size){
   extra='<h2>Program players</h2><p>Changing jersey numbers does not split a linked player’s totals. Listed counts games on the roster. Credited counts games with a recorded stat.</p>'+
    table(['Player','Jerseys','Listed','Credited','Pts','FG','2FG','3FG','FT','OREB','DREB','TO','PF'],
     [...players].map(([id,rows])=>[rows[0].name+' · '+id.slice(0,8),unique(rows.map(r=>'#'+r.jersey)).join(', '),...summary(rows)]))+
    '<aside>Open Players in the program for a full career report. The breakdown below groups all credits by game-day jersey and name, including unlinked games.</aside>';
  }
  if(state.player)extra+=recentForm(chosen,state.player);
 }
 if(state.tab==='Matchups'&&games.length){
  if(state.opponent){
   const report=scout(games);
   extra='<h3>'+esc(state.opponent)+' · Scouting report</h3>'+
    table(['Scorer','Games credited','Pts','FG','3FG'],report.players)+
    '<p>'+report.unassigned+' points with no scorer named. One play can count in more than one category.</p>'+
    table(['Action','Possessions','Points','Points per possession'],report.actions);
  }else extra='<aside>Choose an opponent to see credited scorers and scoring actions.</aside>';
 }
 const html=dashboard(games,previous,state,{esc,select,table});
 return '<div class="season-filters primary-fields">'+primary+'</div>'+
  '<details data-filters><summary>Filters · '+(applied||'Opponent, location, result, league')+'</summary>'+
  '<div class="season-filters">'+filters+'</div><button data-reset>Clear filters</button></details>'+
  html.replace('<section class="surface season-body">',()=>'<section class="surface season-body">'+extra);
}

function explore(target,{games,issues},team,preferred,total,program,opponent){
 target.innerHTML='<p class="coverage">'+games.length+' of '+total+' finals with usable backups</p>'+
  (issues.length?'<details><summary>Review '+issues.length+' coverage notes</summary>'+table(['Date','Opponent','Status'],issues)+'</details>':'');
 if(!games.length){
  target.insertAdjacentHTML('beforeend','<p>Check the dates and your connection. To see detailed stats, finish a game and save its backup online.</p>');
  return;
 }
 const area=document.createElement('div');
 target.append(area);
 const state={team,program,tab:opponent?'Matchups':'Trends',season:games.some(g=>g.season===preferred)?preferred:games[0].season};
 function reset(){Object.assign(state,{opponent:'',venue:'',league:'',result:'',limit:'',player:''});}
 function draw(focus){
  const expanded=area.querySelector('[data-filters]')?.open;
  area.innerHTML=analysisHTML(games,state);
  bindSeason(area.querySelector('[data-intelligence]'),selection(games,state).games,program);
  area.querySelector('[data-filters]').open=!!expanded;
  if(focus)area.querySelector(focus)?.focus({preventScroll:true});
 }
 area.onchange=e=>{
  const key=e.target.dataset.field;
  if(!key)return;
  if(key==='season')reset();
  if(key!=='player')state.player='';
  state[key]=e.target.value;
  draw('[data-field="'+key+'"]');
 };
 area.onclick=e=>{
  if(e.target.hasAttribute('data-reset')){reset();draw('[data-reset]');}
  if(e.target.dataset.view){
   state.tab=e.target.dataset.view;
   draw('[data-view][aria-pressed=true]');
  }
 };
 reset();if(opponent)state.opponent=opponent;draw();
}

export function openSeason(db,program,schedule,initial,preferred,next){
 const opponent=next?.opponent;
 const panel=document.createElement('dialog');
 panel.className='watch season';
 panel.setAttribute('aria-label','Season analytics');
 const key=scheduleKey(schedule);
 panel.matchesSchedule=games=>scheduleKey(games)===key;
 const source=next?schedule.filter(g=>g.team===initial&&g.opponent===opponent&&g.day<=next.day):schedule;
 const teams=unique(source.filter(g=>g.us!=null).map(g=>g.team)).sort();
 panel.innerHTML='<div class="bar"><button>Close</button><strong>Season analytics</strong></div>';
 panel.querySelector('button').onclick=()=>panel.close();
 let request=0;
 panel.onclose=()=>{request++;panel.remove();};
 document.body.append(panel);
 panel.showModal();
 if(opponent){const label=document.createElement('p');label.textContent='Matchup only · '+initial+' vs '+opponent;panel.append(label);}
 if(!teams.length){
  panel.insertAdjacentHTML('beforeend','<p>Finish a scheduled game with cloud backup enabled to start a season report.</p>');
  return panel;
 }
 panel.insertAdjacentHTML('beforeend','<details open><summary>Team and date range</summary><form><div class="season-filters">'+select('Team','team',teams,initial)+
  '<label>From<input name="from" type="date"></label><label>Through<input name="until" type="date"></label></div>'+
  '<button>Load finals</button></form></details><p role="status"></p><div data-analysis></div>');
 const form=panel.querySelector('form'),status=panel.querySelector('[role=status]'),target=panel.querySelector('[data-analysis]');
 const teamSelect=form.querySelector('select'),submit=form.querySelector('button');
 function rows(){return candidates(source,teamSelect.value,form.elements.from.value,form.elements.until.value);}
 form.oninput=()=>{
  request++;
  form.previousElementSibling.textContent='Team and date range';
  target.replaceChildren();
  const count=rows().length;
  submit.disabled=!count;
  status.textContent=count?'Checks up to '+count+' final logs. Narrow the dates to limit reads.':'No finals for this team and date range.';
 };
 form.oninput();
 form.onsubmit=async e=>{
  e.preventDefault();
  const id=++request,team=teamSelect.value,list=rows();
  const active=()=>panel.open&&request===id;
  submit.disabled=true;
  target.replaceChildren();
  const progress=n=>status.textContent='Checking finals · '+n+' / '+list.length;
  progress(0);
  try{
   const result=await loadFinals(list,m=>readFinal(db,program,m),active,progress,
    m=>getDocFromServer(doc(db,'programs',program,'statBoards',m.id)).then(s=>s.data()));
   if(!active())return;
   status.textContent='';
   const from=form.elements.from.value,until=form.elements.until.value;
   const range=from&&until?from+' to '+until:from?'From '+from:until?'Through '+until:'All dates';
   form.previousElementSibling.textContent='Reload · '+team+' · '+range;
   form.parentElement.open=false;
   const rows=combine(list,result.games,result.boards,program);
   const legacy=result.games.length?document.createElement('div'):null;
   if(legacy)explore(legacy,{games:result.games,issues:[]},team,preferred,list.length,program,opponent);
   if(opponent&&legacy&&!result.boards.size)target.append(legacy);
   else mountGrowth(target,rows,team,legacy);
   const notes=[...result.issues,...rows.filter(r=>r.partial).map(r=>[r.day,r.opponent,'Partial scoring · excluded from shooting comparisons'])];
   if(notes.length)target.insertAdjacentHTML('beforeend','<details><summary>Review '+notes.length+' coverage notes</summary>'+table(['Date','Opponent','Status'],notes)+'</details>');
  }catch(err){
   if(active()){
    form.parentElement.open=true;
    target.replaceChildren();
    status.textContent=err.code==='permission-denied'?'Results access required.':'Could not load season data. Check your connection and retry.';
   }
  }finally{if(active())submit.disabled=false;}
 };
 return panel;
}
