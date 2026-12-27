import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';

// Compile the existing GameDay UI with an observer confined to the Firebase frame.
export async function trackerBundle(){
 const dir=resolve('../offline-app/dist');
 const read=file=>readFileSync(resolve(dir,file),'utf8');
 const hook=`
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
  .replace('</head>',()=>'<style>'+read('style.css')+'</style></head>')
  .replace(/<script type="module"[^>]*><\/script>/,()=>'<script>'+js+'</script>');
 return Buffer.from(html).toString('base64');
}
