import {tip,byTip} from './tip.js';

// Links identify a schedule entry only. Membership and the game list must
// both be confirmed by the server before resolving a link.
export function staffRoute(hash){
 const match=/^#game=([A-Za-z0-9]{20})\/([A-Za-z0-9]{20})$/.exec(hash);
 return match?{program:match[1],game:match[2]}:null;
}
// Match calendar days in UTC so a late game never moves to the next day.
const dayLabel=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
export function matchupTime(g){
 return [dayLabel.format(new Date(g.day)),tip(g.time)].filter(Boolean).join(' · ');
}
const monthName=new Intl.DateTimeFormat('en-US',{month:'long',timeZone:'UTC'});
export function gameFilter(query,day){
 const terms=query.toLowerCase().replace(/,/g,' ').trim();
 const tokens=terms.split(/\s+/);
 const named=/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})\b/.exec(terms);
 const today=Date.parse(day);
 return g=>{
  const date=new Date(g.day),m=date.getUTCMonth()+1,d=date.getUTCDate(),y=date.getUTCFullYear();
  if(!Number.isFinite(+date))return false;
  if(named&&(d!==+named[2]||!monthName.format(date).toLowerCase().startsWith(named[1])))return false;
  const delta=(date-today)/86400000;
  const relative=delta===0?'today':delta===1?'tomorrow':delta===-1?'yesterday':'';
  const value=[g.day,g.opponent,g.team,g.site,g.crew?'shared':'',g.us!=null?'final':'scheduled',relative,monthName.format(date)].join(' ').toLowerCase();
  return tokens.every(t=>{
   const numeric=/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?$/.exec(t);
   if(numeric)return +numeric[1]===m&&+numeric[2]===d&&(!numeric[3]||+numeric[3]===(numeric[3].length===2?y%100:y));
   return value.includes(t);
  });
 };
}
export function searchGames(games,query,day){
 const group=g=>g.us!=null?2:g.day<day?1:0;
 return games.filter(gameFilter(query,day)).sort((a,b)=>group(a)-group(b)||(group(a)===0?byTip(a,b):byTip(b,a))||a.id.localeCompare(b.id));
}
export function connection(status,online){
 if(!online)return {label:'Offline',note:'Keep this tab open. Reconnect before changing assignments or posting a final.'};
 if(status.games?.startsWith('Could not'))return {label:'Schedule unavailable',note:'Check your connection and program access. Games may be missing.',retry:true};
 if(status.requests?.startsWith('Could not'))return {label:'Staff requests unavailable',note:'Check your connection and access.',retry:true};
 if(Object.values(status).includes('Saving…'))return {label:'Saving',note:'Wait for confirmation before leaving.'};
 if(status.programs||status.games!==''||status.requests)return {label:'Connecting',note:'Checking the latest schedule. Saved games may take a moment to appear.'};
 return {label:'Connected',note:''};
}

// Normalize questions only for tool labels. Game names and dates keep their own search.
export function toolWords(query){
 const filler=new Set('how do does can i we my the our a an to is where what please find me for want need get on in'.split(' '));
 const aliases={uploading:'upload',importing:'import',load:'import',sheet:'sheets',pictures:'picture',photos:'photos',logos:'logo',rosters:'roster',schedules:'schedule',players:'player',ipads:'ipad',devices:'device',substitutions:'substitution',managers:'manager',bigger:'larger',connect:'pair',pairing:'pair',syncing:'sync',recover:'recovery',backups:'backup',games:'game'};
 return query.toLowerCase().replace(/\bwi[ -]?fi\b/g,'wifi').replace(/\bback up\b/g,'backup').replace(/\blog in\b/g,'sign in').split(/[^a-z0-9]+/).filter(w=>w&&!filler.has(w)).map(w=>Object.hasOwn(aliases,w)?aliases[w]:w);
}

export function finder(program,rows,day,open,links=()=>[],go=()=>{},quick=()=>null){
 const modal=document.createElement('dialog');
 modal.className='game-finder';
 modal.setAttribute('aria-label','Find a game');
 modal.innerHTML='<div class="finder-title"><div><small></small><h2>Find a game or tool</h2></div><button>Close</button></div><input type="search" aria-label="Search all teams" placeholder="Try a team, tomorrow, 3/14 or a task" autocomplete="off"><div class="finder-links"></div><p role="status"></p><div class="finder-results"></div>';
 modal.querySelector('small').textContent=program+' · All teams';
 const input=modal.querySelector('input'),list=modal.querySelector('.finder-results');
 // The close event is queued. Remove now so reopening with Ctrl+K never
 // leaves two search fields in the document during the same frame.
 const dismiss=()=>{modal.close();modal.remove();};
 modal.querySelector('button').onclick=dismiss;
 const shortcuts=modal.querySelector('.finder-links');
 let limit=16;
 function render(){
  const found=searchGames(rows(),input.value,day);
  const words=toolWords(input.value);
  shortcuts.replaceChildren();
  const tools=links().filter(([label,act,id,hints])=>input.value.trim()?
   words.length>0&&words.every(word=>(label+' '+hints).toLowerCase().includes(word)):
   ['Players','Scouting','Practice','Settings','Device checks','Roster','Depth chart','Playbook','Schedule'].includes(label));
  for(const [label,act,id] of tools){
   const jump=document.createElement('button');jump.textContent=label;
   jump.onclick=()=>{dismiss();go(act,id);};shortcuts.append(jump);
  }
  modal.querySelector('p').textContent=found.length?found.length+(found.length===1?' game':' games')+' · Tap a game to open it':tools.length?'Tap a matching tool to open it':'No matches. Try a date, opponent or tool name. Your staff permissions control which tools appear.';
  list.replaceChildren();
  for(const g of found.slice(0,limit)){
   const button=document.createElement('button');
   const name=document.createElement('strong'),meta=document.createElement('small'),state=document.createElement('b');
   name.textContent=g.opponent;
   meta.textContent=[g.team,matchupTime(g),g.site].filter(Boolean).join(' · ');
   state.textContent=g.us!=null?g.us+'–'+g.them:g.day===day?'Today':g.day<day?'No final':'Scheduled';
   button.append(name,meta,state);
   button.onclick=()=>{dismiss();open(g.id);};
   const action=quick(g);
   if(!action){list.append(button);continue;}
   const row=document.createElement('div'),jump=document.createElement('button');
   row.className='found-actions';
   jump.className='primary';
   jump.textContent=action.label;
   jump.setAttribute('aria-label',action.label+' · '+g.team+' vs '+g.opponent+' · '+matchupTime(g));
   jump.onclick=()=>{dismiss();action.run();};
   row.append(button,jump);
   list.append(row);
  }
  if(found.length>limit){
   const more=document.createElement('button');
   more.textContent='Show more games · '+(found.length-limit)+' remaining';
   more.onclick=()=>{const next=limit;limit+=16;render();const row=list.children[next];(row?.querySelector('button')||row||input).focus();};
   list.append(more);
  }
 }
 input.oninput=()=>{limit=16;render();};
 input.onkeydown=e=>{
  if(e.isComposing)return;
  if(e.key==='Escape'){e.preventDefault();dismiss();return;}
  if(e.key==='Enter')(list.querySelector('button')||shortcuts.querySelector('button'))?.click();
 };
 modal.onclose=()=>modal.remove();
 document.body.append(modal);
 modal.refresh=render;render();modal.showModal();input.focus();
 return modal;
}

// Inspect keys only, never play contents. Exclude archived entries and
// keep each program and operator isolated on borrowed devices.
export function pendingCounts(storage,program,uid){
 const counts=new Map();
 const prefix='shared-stat:';
 for(const key of Object.keys(storage)){
  if(!key.startsWith(prefix))continue;
  const end=key.lastIndexOf(']:');
  if(end<0)continue;
  try{
   const scope=JSON.parse(key.slice(prefix.length,end+1));
   if(!Array.isArray(scope)||scope.length!==3||(program!==null&&scope[0]!==program)||scope[2]!==uid)continue;
   counts.set(scope[1],(counts.get(scope[1])||0)+1);
  }catch{}
 }
 return counts;
}
