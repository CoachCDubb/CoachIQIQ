// Links identify a schedule entry only. Membership and the game list must
// both be confirmed by the server before resolving a link.
export function staffRoute(hash){
 const match=/^#game=([A-Za-z0-9]{20})\/([A-Za-z0-9]{20})$/.exec(hash);
 return match?{program:match[1],game:match[2]}:null;
}
export function searchGames(games,query,day){
 const tokens=query.toLowerCase().trim().split(/\s+/);
 const group=g=>g.us!=null?2:g.day<day?1:0;
 return games.filter(g=>{
  const value=[g.day,g.opponent,g.team,g.site,g.crew?'shared':'',g.us!=null?'final':'scheduled',g.day===day?'today':''].join(' ').toLowerCase();
  return tokens.every(t=>value.includes(t));
 }).sort((a,b)=>group(a)-group(b)||(group(a)===0?a.day.localeCompare(b.day):b.day.localeCompare(a.day))||a.id.localeCompare(b.id));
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

export function finder(program,rows,day,open,links=()=>[],go=()=>{}){
 const modal=document.createElement('dialog');
 modal.className='game-finder';
 modal.setAttribute('aria-label','Find a game');
 modal.innerHTML='<div class="finder-title"><div><small></small><h2>Find a game</h2></div><button>Close</button></div><input type="search" aria-label="Search all teams" placeholder="Team, opponent, date or tool" autocomplete="off"><div class="finder-links"></div><p role="status"></p><div class="finder-results"></div>';
 modal.querySelector('small').textContent=program+' · All teams';
 const input=modal.querySelector('input'),list=modal.querySelector('.finder-results');
 modal.querySelector('button').onclick=()=>modal.close();
 const shortcuts=modal.querySelector('.finder-links');
 let limit=16;
 function render(){
  const found=searchGames(rows(),input.value,day);
  const words=toolWords(input.value);
  shortcuts.replaceChildren();
  const tools=links().filter(([label,act,id,hints])=>input.value.trim()?
   words.length>0&&words.every(word=>(label+' '+hints).toLowerCase().includes(word)):
   ['Players','Scouting','Practice','Settings','Device checks'].includes(label));
  for(const [label,act,id] of tools){
   const jump=document.createElement('button');jump.textContent=label;
   jump.onclick=()=>{modal.close();go(act,id);};shortcuts.append(jump);
  }
  modal.querySelector('p').textContent=found.length?found.length+(found.length===1?' game':' games')+' · Tap a game to open it':tools.length?'Tap a matching tool to open it':'No matches. Try a date, opponent or tool name. Your staff permissions control which tools appear.';
  list.replaceChildren();
  for(const g of found.slice(0,limit)){
   const button=document.createElement('button');
   const name=document.createElement('strong'),meta=document.createElement('small'),state=document.createElement('b');
   name.textContent=g.opponent;
   meta.textContent=g.team+' · '+g.day+' · '+g.site;
   state.textContent=g.us!=null?g.us+'–'+g.them:g.crew?'Shared stats':g.day===day?'Today':'Scheduled';
   button.append(name,meta,state);
   button.onclick=()=>{modal.close();open(g.id);};
   list.append(button);
  }
  if(found.length>limit){
   const more=document.createElement('button');
   more.textContent='Show more games · '+(found.length-limit)+' remaining';
   more.onclick=()=>{const next=limit;limit+=16;render();list.children[next]?.focus();};
   list.append(more);
  }
 }
 input.oninput=()=>{limit=16;render();};
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)(list.querySelector('button')||shortcuts.querySelector('button'))?.click();};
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
