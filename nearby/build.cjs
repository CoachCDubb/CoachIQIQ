const fs=require('node:fs'),path=require('node:path');
process.chdir(__dirname);
const js=require('../foundation/node_modules/esbuild').buildSync({entryPoints:['Web/app.js'],bundle:true,write:false,platform:'browser',target:'safari16',format:'iife',minify:true}).outputFiles[0].text;
const css=fs.readFileSync('Web/style.css','utf8')+fs.readFileSync('../offline-app/src/style.css','utf8').split('\n.best-five{').slice(-1).map(t=>'\n.best-five{'+t).join('');
const hash=require('node:crypto').createHash('sha256').update(js).digest('base64');
fs.writeFileSync('App/Court.html',`<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; connect-src 'none'; base-uri 'none'; form-action 'none'"><title>CoachIQ Nearby</title><style>${css}</style><main></main><script>${js}</script></html>`);
