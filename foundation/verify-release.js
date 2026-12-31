import {readFileSync,readdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {clips} from './coach-lessons.js';
import {pilot} from './release.js';

const files=[...clips.map(([file])=>file),'CoachIQ-Football.xlsx','CoachIQ-Roster.xlsx','app.js','court-lines.svg','documents.js','index.html','ipad-check.html','style.css','sw.js'].sort();
export function inspectRelease(project,root){
 const live=project!==pilot.projectId;
 if(!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project||'')||project.startsWith('demo-'))throw Error('Check the project ID.');
 const read=file=>readFileSync(join(root,file));
 const publicDir=join(root,'public');
 if(JSON.stringify(readdirSync(publicDir).sort())!==JSON.stringify(files))throw Error('Unexpected or missing Hosting files. Use a clean build.');
 if(live){
  if(JSON.parse(read('.firebaserc')).projects.default!==project)throw Error('Wrong release project.');
  if(!read('firestore.rules').equals(readFileSync('firestore.rules')))throw Error('Rules changed. Rebuild from the reviewed checkout.');
 }
 const {hosting,firestore}=JSON.parse(read('firebase.json'));
 const base=JSON.parse(readFileSync('firebase.json'));
 if(hosting.public!=='public'||firestore.rules!=='firestore.rules'||JSON.stringify(hosting)!==JSON.stringify(base.hosting))throw Error('Check the deployment configuration.');
 const assets=new Map(files.map(name=>[name,read('public/'+name)]));
 for(const [file] of clips){
  const bytes=assets.get(file);
  if(bytes.length>3000000||bytes.length<1024||bytes.toString('ascii',4,8)!=='ftyp')throw Error('Check coach video '+file);
 }
 const label=live?'LIVE 33B':'PILOT 33B';
 for(const name of ['index.html','ipad-check.html'])if(!assets.get(name).includes(label))throw Error('Wrong build label in '+name);
 if(!assets.get('app.js').includes(project+'.firebaseapp.com')||!assets.get('ipad-check.html').includes('https://'+project+'.web.app/')||
   live&&[...assets.values()].some(bytes=>bytes.includes(pilot.projectId)))throw Error('Firebase project mismatch.');
 return assets;
}
export async function verifySite(project,assets,request=fetch,delays=[]){
 const site='https://'+project+'.web.app/';
 let failures=new Map(assets);
 for(let attempt=0;failures.size;attempt++){
  const errors=[];
  await Promise.all([...failures].map(async([name,bytes])=>{
   try{
    const response=await request(site+(name==='index.html'?'':name),{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000)});
    if(!response.ok)throw Error('HTTP '+response.status);
    if(!Buffer.from(await response.arrayBuffer()).equals(bytes))throw Error('different bytes');
    failures.delete(name);
   }catch(e){errors.push(name+' ('+e.message+')');}
  }));
  if(!errors.length)return;
  if(attempt>=delays.length)throw Error('Hosted file differs or is unavailable: '+errors.sort().join(', '));
  await new Promise(resolve=>setTimeout(resolve,delays[attempt]));
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [project,root='.',mode]=process.argv.slice(2);
 if(mode&&mode!=='--hosted')throw Error('Expected --hosted or no flag.');
 const assets=inspectRelease(project,root);
 console.log('Local build checked for '+project);
 if(mode){
  await verifySite(project,assets,fetch,[1500,3000,6000]);
  console.log('All '+assets.size+' hosted files match at https://'+project+'.web.app/ · Check login, permissions and devices separately.');
 }
}
