import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';

// Compile the existing GameDay UI with an observer confined to the Firebase frame.
export async function trackerBundle(){
 const dir=resolve('../offline-app/dist');
 const read=file=>readFileSync(resolve(dir,file),'utf8');
 const hook=`
 // Attach approved photos by frozen player ID, never by jersey alone.
 const devicePortrait=portrait;
 portrait=function(j){
  const local=devicePortrait(j);
  const id=current?.ourRoster?.find(p=>String(p.jersey)===String(j))?.playerId;
  if(!desk.headshot||current.rosterProgram!==desk.boardScope[1]||!id)return local;
  return local.replace('<img ',()=>'<img data-school-face="'+esc(id)+'" ');
 };
 function loadFaces(node){
  if(!desk.headshot||node.nodeType!==1||!node.isConnected)return;
  for(const button of [node,...node.querySelectorAll('[data-starter]')]){
   if(!button.matches('[data-starter]')||button.querySelector('img'))continue;
   const row=desk.prep.ourRoster.find(p=>String(p.jersey)===button.dataset.starter&&button.textContent==='#'+p.jersey+' '+p.name);
   if(!row?.playerId)continue;
   const face=new Image();face.alt='';face.hidden=true;face.className='player-photo';face.dataset.schoolFace=row.playerId;button.prepend(face);
  }
  for(const img of [node,...node.querySelectorAll('img[data-school-face]')]){
   if(!img.matches('img[data-school-face]')||img.getAttribute('src'))continue;
   desk.headshot(img.dataset.schoolFace).then(src=>{
    if(src&&img.isConnected&&!img.getAttribute('src')){img.src=src;img.hidden=false;}
   }).catch(()=>{});
  }
 }
 new MutationObserver(events=>events.forEach(e=>e.addedNodes.forEach(loadFaces))).observe(document.body,{childList:true,subtree:true});
 const configureGame=loadTracking;
 loadTracking=async function(game,level){
  await configureGame(game,level);
  desk.linkPlayers(game);
 };
 const drawGame=renderLive;
 renderLive=function(){
  drawGame();
  if(current)desk.backup(current);
  try{
   if(current?.status==='live'&&!current.practice){
    const {analytics,score}=M.totals(current);
    desk.observe(current,periodName(current),score,analytics,liveShotLog(current),A.snapshot(current).live);
   }else desk.observe(null);
  }catch(error){console.warn('Staff view unavailable',error);}
 };
 const drawHome=renderHome;
 renderHome=function(){desk.observe(null);drawHome();};
 `;
 const output=await build({stdin:{contents:read('app.js')+hook,resolveDir:dir},bundle:true,write:false,
  platform:'browser',format:'iife',target:'safari16',minify:true,define:{COACHIQ_DESK:'true'}});
 const js=output.outputFiles[0].text;
 const hash=createHash('sha256').update(js).digest('base64');
 const html=read('index.html').replace(/<link[^>]*>/g,'')
  .replace("script-src 'self'", "script-src 'sha256-"+hash+"'")
  .replace("connect-src 'self'", "connect-src 'none'")
  .replace('</head>',()=>'<style>'+read('style.css')+' .unit-grid .player-photo,#preFive .player-photo{width:56px;height:56px;border-radius:14px;object-position:center 32%;margin:0 auto 4px}.unit-bar .player-photo{width:42px;height:42px}#preFive .player-photo:not([hidden]){display:block}.unit-grid .player-photo:not([data-school-face]){clip-path:circle(40%);transform:scale(1.22)}</style></head>')
  .replace(/<script type="module"[^>]*><\/script>/,()=>'<script>'+js+'</script>');
 return Buffer.from(html).toString('base64');
}
