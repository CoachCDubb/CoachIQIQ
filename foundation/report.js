import {mast} from './identity.js';
import {mountRecap} from '../offline-app/dist/recap-view.js';
import {singleData} from '../offline-app/dist/recap.js';
import {mountAnalytics} from '../offline-app/dist/analytics.js';
import {doc,getDocFromServer} from 'firebase/firestore';
import {coverage} from '../offline-app/dist/basketball.js';
import {gameReport,TAGS} from '../offline-app/dist/model.js';
import {decode} from './recovery.js';
import {validateFinal} from './result.js';
import {snapshot,renderStats} from './live.js';

export function lockedGame(saved,match){
 const game=decode(saved,match);
 if(game.transferLocked!==true||!Number.isSafeInteger(saved.revision)||saved.revision<1)
  throw Error('Missing locked final');
 validateFinal(game,match);
 return game;
}

export function postgame(saved,match){
 const game=lockedGame(saved,match);
 const {our:us,opponent:them}=game.finalScore;
 const {objectiveGame,analytics,score,review,quality}=gameReport(game,{context:false});
 const log=objectiveGame.possessions;
 const stats=snapshot(game,'Final',score,analytics,log);
 const {boards,tag}=coverage(game);
 stats.teams.forEach((team,i)=>{
  if(!boards)team.boards='—';
  if(!tag('paintTouch',i?'defense':'offense'))team.paint='—';
 });
 const regulation=game.gameFormat==='Halves'?2:4;
 const periods=Array.from({length:game.period},(_,i)=>({
  label:i>=regulation?'OT '+(i+1-regulation):(regulation===2?'H':'Q')+(i+1),
  our:0,opponent:0
 }));
 const extra={label:'Other',our:0,opponent:0};
 for(const p of log)(periods[p.period-1]||extra)[p.teamSide==='offense'?'our':'opponent']+=p.points;
 // Technical makes already have linked score adjustments.
 for(const a of game.scoreAdjustments)(periods[a.period-1]||extra)[a.side]+=a.delta;
 if(extra.our||extra.opponent)periods.push(extra);
 const reconciled=periods.reduce((n,p)=>n+p.our,0)===us&&periods.reduce((n,p)=>n+p.opponent,0)===them;
 return {game,log,stats,review,quality,periods,reconciled,changed:us!==match.us||them!==match.them};
}

function add(parent,tag,text){
 const el=document.createElement(tag);
 if(text!=null)el.textContent=text;
 parent.append(el);
 return el;
}

export const isTurnover=p=>p.turnover||p.forcedTurnover;

function possessions(parent,{game,log,periods}){
 const filters=add(parent,'div');
 filters.className='play-filters';
 function filter(label,options){
  const select=add(filters,'select');
  select.setAttribute('aria-label',label);
  options.forEach((name,i)=>select.add(new Option(name,String(i))));
  select.onchange=draw;
  return select;
 }
 const period=filter('Period',['All periods',...periods.slice(0,game.period).map(p=>p.label)]);
 const side=filter('Possessing team',['Both teams',game.team,game.opponent]);
 const outcome=filter('Outcome',['All plays','Scoring','Turnovers','Empty trips']);
 const count=add(parent,'p');
 count.setAttribute('role','status');
 const list=add(parent,'div');
 const more=add(parent,'button','Show more plays');
 const tags=new Map(TAGS);
 let limit=40;
 function draw(event){
  if(event)limit=40;
  const rows=log.filter(p=>(!+period.value||p.period===+period.value)&&
   (!+side.value||p.teamSide===(+side.value===1?'offense':'defense'))&&
   [true,p.points>0,isTurnover(p),p.points===0][+outcome.value]);
  count.textContent=rows.length+' of '+log.length+' possessions · Technical shots and score adjustments are separate.';
  list.replaceChildren();
  for(const p of rows.slice(0,limit)){
   const row=add(list,'article');
   add(row,'small','#'+p.sequence+' · '+periods[p.period-1]?.label+' · '+(p.teamSide==='offense'?game.team:game.opponent));
   add(row,'strong',isTurnover(p)?'Turnover':p.points+' pts');
   const events=(p.playEvents||[]).map(e=>(e.jersey!=null&&e.jersey!==''?'#'+e.jersey+' ':'')+
    (tags.get(e.type)||String(e.type).replace(/([A-Z0-9])/g,' $1').toLowerCase()));
   add(row,'div',events.join(' · ')||'No play details recorded');
  }
  more.hidden=rows.length<=limit;
 }
 more.onclick=()=>{limit+=40;draw();};
 draw();
}

function render(body,match,data){
 const {game,stats,periods,changed,reconciled,quality,review}=data;
 const {our,opponent}=game.finalScore;
 mast(body,game.team);
 const hero=add(body,'div');
 hero.className='hero';
 const title=add(hero,'div');
 add(title,'small',match.day+' · FINAL · REV '+game.revision);
 add(title,'h2',game.team+' '+our+' – '+opponent+' '+game.opponent);
 if(changed)add(body,'aside','The posted score is now '+match.us+'–'+match.them+'. This report uses the original tracked final.');
 if(!reconciled)add(body,'aside','The period scores don’t add up to the final score. Check for score corrections or missing plays.');
 if(quality.gaps)add(body,'aside','Tracking gaps remaining: '+quality.gaps+'. Possession statistics may be incomplete.');
 const nav=add(body,'nav'),content=add(body,'div');
 const tabs={
  'Final report'(){
   mountRecap(content,singleData(game,data.log,changed?'The posted score changed to '+match.us+'–'+match.them+'. This report uses the original tracked final.':''),match.branding);
  },
  Overview(){
   const strip=add(content,'div');
   strip.className='periods';
   for(const p of periods){
    const box=add(strip,'div');
    add(box,'small',p.label);
    add(box,'b',p.our+'–'+p.opponent);
   }
   for(const [label,items] of [['Keep doing',review.keepDoing],['Address',review.address],['Player alerts',review.playerAlerts.map(p=>p.text)]]){
    if(!items.length&&label==='Player alerts')continue;
    add(content,'h3',label);
    if(!items.length)add(content,'p','No clear pattern in the recorded plays.');
    else for(const item of items)add(content,'div','• '+item);
   }
   for(const adjustment of review.adjustments){
    add(content,'h3',adjustment.label);
    for(const row of adjustment.rows)add(content,'p',row.text);
    add(content,'small',adjustment.note);
   }
  },
  Analytics(){mountAnalytics(add(content,'div'),game);},
  'Box score & shots'(){
   renderStats(content,stats,[game.team,game.opponent],[game.ourRoster,game.opponentRoster]);
   add(content,'p','A dash marks untracked or unavailable data. Player points come from recorded shots. Score adjustments and unassigned shots can cause differences.');
  },
  Possessions(){possessions(content,data);}
 };
 for(const [name,draw] of Object.entries(tabs)){
  const button=add(nav,'button',name);
  button.onclick=()=>{
   for(const b of nav.children){
    b.classList.toggle('primary',b===button);
    b.setAttribute('aria-pressed',String(b===button));
   }
   content.replaceChildren();
   draw();
  };
 }
 nav.firstChild.click();
}

export function openReport(db,match){
 const panel=add(document.body,'dialog');
 panel.className='watch postgame';
 panel.dataset.game=match.id;
 panel.setAttribute('aria-label','Game report');
 const bar=add(panel,'div');
 bar.className='bar';
 add(bar,'button','Close').onclick=()=>panel.close();
 add(bar,'strong','Game report · Read only');
 const status=add(panel,'p','Loading final backup…');
 status.setAttribute('role','status');
 panel.onclose=()=>panel.remove();
 panel.showModal();
 // Deliberately avoid tracker initialization, local storage and device ownership.
 getDocFromServer(doc(db,'programs',match.program,'recovery',match.id)).then(snap=>{
  if(!panel.open)return;
  if(!snap.exists()){
   status.textContent='Score only. No cloud backup was saved. Check the original tracking device for game details.';
   return;
  }
  const body=document.createElement('div');
  render(body,match,postgame(snap.data(),match));
  status.replaceWith(body);
 }).catch(err=>{
  status.textContent=err.code?'Unable to load the report. Check your connection and results access, then reopen.':
   'No valid locked final for this matchup. Check Cloud recovery or the original tracking device.';
 });
 return panel;
}
