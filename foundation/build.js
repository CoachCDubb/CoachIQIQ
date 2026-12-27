import {build} from 'esbuild';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const tracker=readFileSync('../GameDayBundle.html','utf8').trim();
if(!Buffer.from(tracker,'base64').toString().includes('coachDesk'))throw Error('Missing GameDay bundle');
await build({entryPoints:['main.js'],bundle:true,minify:true,outfile:'public/app.js',define:{GAME_DAY_HTML:JSON.stringify(tracker)}});
const hash=createHash('sha256');
for(const file of ['public/app.js','public/index.html','public/style.css','worker.js'])hash.update(readFileSync(file));
writeFileSync('public/sw.js',readFileSync('worker.js','utf8').replace('CACHE_VERSION',hash.digest('hex').slice(0,16)));
