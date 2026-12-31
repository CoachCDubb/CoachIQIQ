import buildCourt from '../nearby/build.cjs';
import {clips} from './coach-lessons.js';
import {build} from 'esbuild';
import {readFileSync,writeFileSync,mkdirSync,copyFileSync,mkdtempSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {schoolConfig} from './school.js';
import {inspectRelease} from './verify-release.js';
import {pilot,productionConfig} from './release.js';
import {trackerBundle} from './tracker.js';

const [, ,mode,project,path]=process.argv;
if(mode!==undefined&&!['--production','--school'].includes(mode))throw Error('Unknown build mode');
const production=mode!==undefined;
const school=mode==='--school'?schoolConfig(project):null;
if(production&&!school&&!path)throw Error('Supply a project ID and Firebase Web config JSON path.');
const config=school?.config??(production?productionConfig(project,JSON.parse(readFileSync(path,'utf8'))):pilot);
const tracker=Buffer.from(await trackerBundle(),'base64').toString('utf8');
if(!tracker.includes('coachDesk'))throw Error('Missing GameDay bundle');
const root=production?mkdtempSync('release-'+project+'-'):'.';
const out=root+'/public';
const assets=[...clips.map(([file])=>file),'index.html','style.css','court-lines.svg','CoachIQ-Football.xlsx','CoachIQ-Roster.xlsx','ipad-check.html'];
if(production){
 mkdirSync(out);
 for(const asset of assets){
  if(asset.endsWith('.html')){
   const html=readFileSync('public/'+asset,'utf8').replaceAll('PILOT 25C','LIVE 25C')
    .replaceAll(pilot.projectId,project)
    .replace('Test programs only. Use fictional players and notes during the pilot.','Authorized staff only. Follow your school’s privacy and retention policy.');
   writeFileSync(out+'/'+asset,html);
  }else copyFileSync('public/'+asset,out+'/'+asset);
 }
}
await build({entryPoints:['main.js'],bundle:true,minify:true,outfile:out+'/app.js',define:{
 PRACTICE_HTML:JSON.stringify(buildCourt(true)),
 GAME_DAY_HTML:JSON.stringify(tracker),FIREBASE_WEB:JSON.stringify(config),IS_PRODUCTION:String(production)
}});
await build({entryPoints:['document-worker.js'],bundle:true,minify:true,outfile:out+'/documents.js',format:'iife'});
const hash=createHash('sha256');
for(const file of ['app.js','documents.js',...assets])hash.update(readFileSync(out+'/'+file));
const worker=readFileSync('worker.js','utf8');
writeFileSync(out+'/sw.js',worker.replace('CACHE_VERSION',hash.update(worker).digest('hex').slice(0,16)));
if(production){
 const {hosting,firestore}=JSON.parse(readFileSync('firebase.json','utf8'));
 copyFileSync(firestore.rules,root+'/'+firestore.rules);
 writeFileSync(root+'/firebase.json',JSON.stringify({hosting,firestore}));
 writeFileSync(root+'/.firebaserc',JSON.stringify({projects:{default:project}}));
 inspectRelease(project,root);
 if(school)console.log('Web app and default Firestore Native database verified · '+school.location+'. Check sign-in providers, access and backups separately.');
 console.log('Production candidate for '+project+' in '+root+' (no deployment)');
}
