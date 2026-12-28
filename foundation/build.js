import {build} from 'esbuild';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

import {trackerBundle} from './tracker.js';
const tracker=Buffer.from(await trackerBundle(),'base64').toString('utf8');
if(!tracker.includes('coachDesk'))throw Error('Missing GameDay bundle');
await build({entryPoints:['main.js'],bundle:true,minify:true,outfile:'public/app.js',define:{GAME_DAY_HTML:JSON.stringify(tracker)}});
const hash=createHash('sha256');
for(const file of ['public/app.js','public/index.html','public/style.css','public/court-lines.svg','public/CoachIQ-Roster.xlsx','public/ipad-check.html','worker.js'])hash.update(readFileSync(file));
writeFileSync('public/sw.js',readFileSync('worker.js','utf8').replace('CACHE_VERSION',hash.digest('hex').slice(0,16)));
