const fs=require('node:fs'),path=require('node:path');
function buildCourt(practice=false){
const js=require('../foundation/node_modules/esbuild').buildSync({absWorkingDir:__dirname,define:{COURT_REHEARSAL:String(practice)},entryPoints:['Web/app.js'],bundle:true,write:false,platform:'browser',target:'safari16',format:'iife',minify:true}).outputFiles[0].text;
// Keep the offline document parser inert until a coach chooses a roster.
const parser=require('../foundation/node_modules/esbuild').buildSync({absWorkingDir:__dirname,entryPoints:['../foundation/document-worker.js'],bundle:true,write:false,platform:'browser',format:'iife',minify:true,charset:'ascii'}).outputFiles[0].text;
const site=fs.readFileSync(__dirname+'/../foundation/public/style.css','utf8');
const chart=site.match(/\.shot-layout\{[\s\S]*?(?=\.shot-areas p\{)/);
if(!chart)throw Error('Missing website shot chart styles');
const scorebook=site.match(/\/\* GameDay scorebook \*\/[\s\S]*?\/\* End GameDay scorebook \*\//);
if(!scorebook)throw Error('Missing scorebook styles');
const css=fs.readFileSync(__dirname+'/Web/link.css','utf8')+scorebook[0]+chart[0]+fs.readFileSync(__dirname+'/Web/style.css','utf8')+fs.readFileSync(__dirname+'/../offline-app/src/style.css','utf8').split('\n.best-five{').slice(-1).map(t=>'\n.best-five{'+t).join('');
const hash=require('node:crypto').createHash('sha256').update(js).digest('base64');
return `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${hash}'; img-src data:; style-src 'unsafe-inline'; connect-src 'none'; worker-src blob:; base-uri 'none'; form-action 'none'"><title>CoachSense Game Day</title><style>${css}</style><main></main><script id="reader39" type="text/plain">${parser.replace(/<\/script/gi,t=>t.replace("/", "\\/"))}</script><script>${js}</script></html>`;
}
module.exports=buildCourt;
if(require.main===module)fs.writeFileSync(path.join(__dirname,'App/Court.html'),buildCourt());

if(require.main===module){
 const js=require('../foundation/node_modules/esbuild').buildSync({absWorkingDir:__dirname,entryPoints:['Web/field.js'],bundle:true,write:false,platform:'browser',target:'safari16',format:'iife',minify:true}).outputFiles[0].text;
 const css=fs.readFileSync(__dirname+'/Web/link.css','utf8')+fs.readFileSync(__dirname+'/../foundation/public/style.css','utf8')+fs.readFileSync(__dirname+'/Web/field.css','utf8');
 const hash=require('node:crypto').createHash('sha256').update(js).digest('base64');
 fs.writeFileSync(path.join(__dirname,'App/Football.html'),`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; connect-src 'none'; img-src data:; base-uri 'none'; form-action 'none'"><title>CoachSense Football</title><style>${css}</style><main id="field"></main><script>${js}</script></html>`);
}
