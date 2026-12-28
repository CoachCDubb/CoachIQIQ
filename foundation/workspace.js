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

export function navigation(page,can,requests,btn){
 const items=['Home','Game Day','History',...(can('scout')?['Scouting']:[]),...(can('practice')?['Practice']:[]),
  'Teams',...(can('results')?['Players']:[]),'Staff','Settings'];
 return '<nav aria-label="Program">'+items.map(t=>
  (t==='Teams'?'<small>Program</small>':t==='Home'?'<small>Workspace</small>':'')+
  btn(t==='Staff'&&requests.length?'Staff ('+requests.length+')':t,'nav',t,page===t?'primary':'')).join('')+'<button type="button" class="nav-toggle" aria-label="All navigation" aria-expanded="false">More</button></nav>';
}

// Draw the ball with vector seams, a pebbled surface and a soft rim light.
// Only mounted once, on the featured basketball fixture.
export const artwork=`<svg class="court-art" aria-hidden="true" viewBox="0 0 440 245" fill="none">
 <defs>
  <radialGradient id="leather" cx=".3" cy=".18" r=".84">
   <stop stop-color="#ffbc59"/><stop offset=".36" stop-color="#ff8237"/><stop offset=".7" stop-color="#e75018"/><stop offset=".95" stop-color="#8c2614"/><stop offset="1" stop-color="#d34e22"/>
  </radialGradient>
  <pattern id="grain" width="5" height="6" patternUnits="userSpaceOnUse">
   <path stroke="#602414" stroke-width="2.4" stroke-linecap="round" d="M1 1h.01m2.5 3h.01"/>
  </pattern>
  <clipPath id="sphere"><circle r="108"/></clipPath>
  <radialGradient id="shade"><stop stop-color="#03121f"/><stop offset="1" stop-color="#03121f" stop-opacity="0"/></radialGradient>
 </defs>
 <g transform="translate(62,-92) rotate(18)" stroke="#8cded6" stroke-width="1.6" opacity=".32">
  <path d="M0 0H475V420H0ZM0 198H475M0 33H107a88 88 0 0 1 0 176H0M0 75H130V166H0"/>
  <circle cx="130" cy="120" r="46"/><circle cx="244" cy="198" r="41"/>
 </g>
 <ellipse cx="273" cy="231" rx="158" ry="18" fill="url(#shade)"/>
 <g transform="translate(276,120)">
  <circle r="108" fill="url(#leather)"/>
  <g clip-path="url(#sphere)" transform="rotate(-29)">
   <circle r="108" fill="url(#grain)" opacity=".3"/>
   <path id="seams" d="M-115 2Q0 47 115 2M-24-112Q26 0-24 112M-99-53C-42-81-18-18-49 40Q-76 91-51 105M76-88C22-29 27 49 100 58" stroke="#ffb258" opacity=".55" stroke-width="7"/>
   <path d="M-115 2Q0 47 115 2M-24-112Q26 0-24 112M-99-53C-42-81-18-18-49 40Q-76 91-51 105M76-88C22-29 27 49 100 58" stroke="#271d1f" stroke-width="5.5"/>
  </g>
  <circle r="107.5" stroke="#ffbf75" stroke-opacity=".43"/>
 </g>
</svg>`;

export function fixture(g,{page,can,head,basketball,today,btn,safe},featured=false){
 const open=g.us==null,solo=!g.crew,results=can('results'),history=page==='History';
 const action=(label,key,primary=false)=>btn(label,key,g.id,primary?'primary':'');
 const date=gameDate(g.day,today);
 const primary=!solo?action(open?'Shared stats':'Box score','shared',true):
  results?open?action('Start / resume','track',true):action('Game report','report',true):
  open?action('Watch live','watch',true):'';
 const extras=history?'':[
  action('Copy staff game link','staff-game'),
  open&&solo&&results?action('Watch live','watch'):'',
  !open&&solo&&results?action('Open tracker','track'):'',
  solo&&results?action('Cloud recovery','recover'):'',
  solo&&results?action(open?'Enter score':'Edit score','score'):'',
  head&&page==='Game Day'?action('Remove','delete'):''
 ].join('');
 const actions=primary+(open&&basketball?action(head?'Assign stats':'My iPad','devices'):'')+
  (can('scout')?action('Game plan','scout'):'');
 const result=g.us>g.them?'W':g.us===g.them?'T':'L';
 const meta=safe(g.team)+' · '+safe(g.site);
 return `<div data-match-id="${safe(g.id)}" class="row fixture${featured?' featured':''}">
  ${featured&&basketball?artwork:''}
  <div class="match-line">
   ${featured?'':'<time datetime="'+safe(g.day)+'">'+date.month+'<b>'+date.number+'</b></time>'}
   <div>${featured?'<small class="eyebrow"><i></i>'+(g.day===today?'Game day':'Up next')+' &nbsp; / &nbsp; '+meta+'</small>':'<small>'+(g.day===today?'Today · ':'')+meta+' · '+safe(g.day.slice(0,4))+'</small>'}
    <strong>${featured?'<span>vs</span> ':''}${safe(g.opponent)}</strong>
    ${featured?'<div class="match-date">'+icon('Game Day')+safe(date.long)+'</div>':''}
   </div>
   ${open?'':'<strong class="final-score"><i class="mark-'+result+'">'+result+'</i> '+g.us+'–'+g.them+'</strong>'}
  </div>
  ${actions||extras?'<div class="match-actions">'+actions+(extras?'<details class="match-more"><summary aria-label="More options for '+safe(g.opponent)+'">More</summary><div>'+extras+'</div></details>':'')+'</div>':''}
 </div>`;
}

export function nextGame(next,finals,options){
 const {safe,can,btn,basketball}=options;
 const meet=headToHead(finals,next),last=meet.last;
 const detail=last?`<div class="rematch"><div><b>Previous meetings · ${meet.record}</b> &nbsp; Last final · ${safe(last.day)} · ${last.us}–${last.them} · All seasons</div>
  ${can('results')&&basketball?btn('Scout matchup','rematch',next.id):''}</div>`:'';
 return '<div class="next-match">'+fixture(next,options,true)+detail+'</div>';
}
