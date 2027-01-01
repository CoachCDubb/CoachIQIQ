import {nativeScoring,launchLabels} from './court-launch.js';
import {tip} from './tip.js';
import {daysOut} from './identity.js';
import {headToHead,icon} from './dashboard.js';

const weekday=new Intl.DateTimeFormat('en-US',{weekday:'long',timeZone:'UTC'});
const month=new Intl.DateTimeFormat('en-US',{month:'short',timeZone:'UTC'});
const calendar=new Intl.DateTimeFormat('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'});

// All dates in the schedule are local calendar dates, independent of device time zone.
export function gameDate(day,today){
 const date=new Date(day+'T12:00:00Z');
 if(!Number.isFinite(date.getTime()))return {month:'—',number:'—',long:'Invalid Date'};
 return {month:month.format(date),number:day.slice(-2),
  long:(day===today?'Today':weekday.format(date))+' · '+calendar.format(date)};
}

export function navigation(page,can,requests,btn,hidden=[],owner=false){
 const prepare=[...(can('results')?['Players']:[]),...(can('scout')?['Scouting']:[]),...(can('practice')?['Practice']:[])];
 const items=['Home','Game Day','History',...prepare,'Teams',...(owner?['PlayerIQ']:[]),'Staff','Settings'].filter(t=>
   t===page||!['Teams','Players','Practice','Scouting','Staff'].includes(t)||!hidden.includes('nav:'+t)||(t==='Staff'&&requests.length));
 const prep=items.find(t=>prepare.includes(t));
 const manage=items.find(t=>['Teams','PlayerIQ','Staff','Settings'].includes(t));
 return '<nav aria-label="Program">'+items.map(t=>
  (t===manage?'<small>Program</small>':t===prep?'<small>Prepare</small>':t==='Home'?'<small>Compete</small>':'')+
  btn(t==='Staff'&&requests.length?'Staff ('+requests.length+')':t,'nav',t,page===t?'primary':'')).join('')+'<button type="button" class="nav-toggle" aria-label="All navigation" aria-expanded="false">More</button></nav>';
}

// Project two sets of crossing cords around the rim. Generate once per module.
function net(){
 const rings=[[105,0],[98,22],[87,44],[74,67],[63,90],[59,114],[63,141],[70,168]];
 const point=(i,j)=>{
  const [radius,y]=rings[j],a=i*Math.PI/6;
  return Math.round(radius*Math.cos(a))+','+Math.round(y+radius*.24*Math.sin(a));
 };
 return [6,0].map(start=>{
  let d='';
  for(let j=1;j<rings.length;j++){
   for(let i=start;i<start+6;i++){
    const k=i+(j%2?0:-.5);
    d+='M'+point(k,j-1)+'L'+point(k+.5,j)+' '+point(k+1,j-1);
   }
  }
  return '<path d="'+d+'" stroke="'+(start?'#adc9ff':'white')+'" opacity="'+(start ? .5 : .96)+'" stroke-width="2.6" stroke-linejoin="round"/>';
 }).join('');
}

export const artwork=`<svg class="court-art" aria-hidden="true" viewBox="0 0 440 260" fill="none">
 <defs>
  <linearGradient id="iron"><stop stop-color="#cc390d"/><stop offset=".3" stop-color="#ff6329"/><stop offset=".8" stop-color="#ff9c4c"/><stop offset="1" stop-color="#ff501c"/></linearGradient>
  <pattern id="dimple" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1" fill="white" opacity=".24"/></pattern>
 </defs>
 <path fill="url(#dimple)" d="M174 0H440V260H0Z"/>
 <g transform="rotate(-13 255 115)">
  <path d="M87-120H530V106H87Z" stroke="white" stroke-opacity=".5" stroke-width="7" fill="#09162b" fill-opacity=".26"/>
  <path d="M212 84V-45H430V84Z" stroke="white" stroke-width="8" opacity=".82"/>
  <path d="M288 71h57v42h-57z" fill="#b43718"/>
  <path d="M288 71h57v8h-57z" fill="#ff9d5a"/>
  <g transform="translate(248 98)">
   <ellipse rx="106" ry="26" stroke="#cb3611" stroke-width="10"/>
   ${net()}
   <path d="M-106 0a106 26 0 0 0 212 0" stroke="#7a250e" stroke-width="13"/>
   <ellipse rx="106" ry="26" stroke="url(#iron)" stroke-width="9"/>
   <ellipse cy="-3" rx="106" ry="26" stroke="#ffc88c" stroke-width="1.6"/>
  </g>
 </g>
</svg>`;

export function gameAction(g,results){
 if(g.crew)return [g.us==null?'Shared stats':'Box score','shared'];
 if(results)return g.us==null?['Start / resume','track']:['Game report','report'];
 return g.us==null?['Watch live','watch']:null;
}

export function fixture(g,{page,can,head,basketball,today,btn,safe,opponentLogo},featured=false){
 const open=g.us==null,solo=!g.crew,results=can('results'),history=page==='History';
 const action=(label,key,primary=false)=>btn(label,key,g.id,primary?'primary':'');
 const date=gameDate(g.day,today),days=daysOut(today,g.day);
 const first=gameAction(g,results);
 const ipad=!!globalThis.webkit?.messageHandlers?.program&&head&&results&&basketball&&open;
 const nativeCourt=ipad&&nativeScoring();
 const primary=ipad&&g.crew?.ipad?action(nativeCourt?launchLabels.resume:'Resume on lead iPad','ipad-game',true):
  ipad&&solo?action(nativeCourt?launchLabels.solo:'One iPad',nativeCourt?'ipad-solo':'track',true)+action(nativeCourt?launchLabels.crew:'Two iPads','ipad-game',true):first?action(...first,true):'';
 const remove=head?action('Remove game','delete'):'';
 const tuckRemove=nativeCourt&&!history;
 const extras=history?'':[
  open&&basketball&&!featured?action('Pregame check','pregame'):'',
  open&&basketball&&solo&&results?action('Tracker options','tracker-options'):'',
  action('Copy staff game link','staff-game'),
  nativeCourt&&solo?action('Original tracker · Start / resume','track'):'',
  ipad&&solo?action('Online staff setup','devices'):'',
  open&&basketball&&solo&&results&&!ipad?action('Save for nearby iPads','nearby-file'):'',
  open&&solo&&results?action('Watch live','watch'):'',
  !open&&solo&&results?action('Open tracker','track'):'',
  solo&&results?action('Cloud recovery','recover'):'',
  solo&&results?action(open?'Enter score':'Edit score','score'):'',
  tuckRemove?remove:''
 ].join('');
 const actions=primary+(!open&&results&&basketball?action('Film Room','film'):'')+(!open&&results&&basketball?action('Score graphic','graphic'):'')+(open&&basketball&&!ipad&&!g.crew?.ipad?action(head?'Assign stats':'My iPad','devices'):'')+
  (can('scout')?action('Game plan','scout'):'');
 const result=g.us>g.them?'W':g.us===g.them?'T':'L';
 const mark=opponentLogo?.(g);
 const meta=[safe(g.team),safe(g.site),tip(g.time)].filter(Boolean).join(' · ');
 return `<div data-match-id="${safe(g.id)}" class="row fixture${featured?' featured':''}">
  ${featured&&mark?'<div class="rival-crest"><img alt="" src="'+mark+'"></div>':featured&&basketball?artwork:''}
  <div class="match-line">
   ${featured?'':'<time datetime="'+safe(g.day)+'">'+date.month+'<b>'+date.number+'</b></time>'}
   ${!featured&&mark?'<img class="level-mark" alt="" src="'+mark+'">':''}
   <div>${featured?'<small class="eyebrow"><i></i>'+(g.day===today?'Game day':'Up next')+' &nbsp; / &nbsp; '+meta+'</small>':'<small>'+(g.day===today?'Today · ':'')+meta+' · '+safe(g.day.slice(0,4))+'</small>'}
    <strong>${featured?'<span>vs</span> ':''}${safe(g.opponent)}</strong>
    ${featured?'<div class="match-date">'+icon('Game Day')+safe(date.long)+(days>0?' · '+days+' day'+(days===1?'':'s')+' away':'')+'</div>':''}
   </div>
   ${open?'':'<strong class="final-score"><i class="mark-'+result+'">'+result+'</i> '+g.us+'–'+g.them+'</strong>'}
  </div>
  ${actions||extras||remove?'<div class="match-actions">'+actions+(extras?'<details class="match-more"><summary aria-label="More options for '+safe(g.opponent)+'">More</summary><div>'+extras+'</div></details>':'')+(tuckRemove?'':remove)+'</div>':''}
 </div>`;
}

export function nextGame(next,finals,options){
 const {safe,can,btn,basketball}=options;
 const meet=headToHead(finals,next),last=meet.last;
 const detail=last?`<div class="rematch"><div><b>Previous meetings · ${meet.record}</b> &nbsp; Last final · ${safe(last.day)} · ${last.us}–${last.them} · All seasons</div>
  ${can('results')&&basketball?btn('Scout matchup','rematch',next.id):''}</div>`:'';
 return '<div class="next-match">'+fixture(next,options,true)+detail+'</div>';
}
