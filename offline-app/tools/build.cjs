const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..'),out=path.join(root,'offline-app/dist');fs.mkdirSync(out,{recursive:true});
const ctx={};vm.createContext(ctx);for(const file of ['AnalyticsService.gs','ScoutingService.gs','GameReviewService.gs','OfflineGameService.gs'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),ctx);
const names=['cleanOfflineTrackingGaps_','offlineGapLog_','offlineTrackingQuality_','cleanOfflineTechnicalFreeThrows_','addOfflineTechnicalTotals_','cleanOfflineObjectives_','offlineObjectiveAutomatic_','cleanOfflineObjectiveEvents_','buildOfflineObjectiveRows_','liveAnalyticsPlayPoints_','livePaintTouchCount_','cleanLiveAnalyticsPossession_','cleanLiveAnalyticsTrackedTags_','cleanLiveAnalyticsPlayEvents_','buildLiveAnalyticsPlayerTotals_','buildLiveScoringTagSummary_','buildLivePossessionIntelligence_','buildLiveAnalyticsSummary_','emptyLiveAnalyticsSide_','liveAnalyticsRate_','roundLiveAnalytics_','addLiveAnalyticsRates_','buildLiveNextAdjustment_','buildLiveReviewInsights_','scoutingComparisonMetrics_','scoutingMetricForLabel_','scoutingGameEvidence_','scoutingSectionGameContext_','buildGameScoutingComparison_'];
const engine='// Generated from CoachIQ canonical analytics. Run node offline-app/tools/build.cjs.\nconst Utilities={getUuid:()=>crypto.randomUUID()};\n'+names.map(n=>ctx[n].toString()).join('\n\n')+'\nexport {'+names.join(',')+'};\n';fs.writeFileSync(path.join(out,'engine.js'),engine);
for(const file of fs.readdirSync(path.join(root,'offline-app/src')))fs.copyFileSync(path.join(root,'offline-app/src',file),path.join(out,file));
fs.writeFileSync(path.join(out,'build.json'),JSON.stringify({version:'2026.10.30.78',schema:1,app:'CoachSense GameDay'}));
console.log('Built standalone offline GameDay app in offline-app/dist');

// The signed-in Apps Script workspace loads the same UI without network assets.
// Only the static build is embedded. Staff data travels via authorized RPCs.
const bundle=require('esbuild').buildSync({
 entryPoints:[path.join(out,'app.js')],bundle:true,write:false,platform:'browser',
 format:'iife',target:'safari16',minify:true,define:{COACHIQ_DESK:'true'}
}).outputFiles[0].text;
const digest=require('node:crypto').createHash('sha256').update(bundle).digest('base64');
const embedded=fs.readFileSync(path.join(out,'index.html'),'utf8')
 .replace(/<link[^>]*>/g,'')
 .replace("script-src 'self'", "script-src 'sha256-"+digest+"'")
 .replace("connect-src 'self'", "connect-src 'none'")
 .replace('</head>',()=>'<style>'+fs.readFileSync(path.join(out,'style.css'),'utf8')+'</style></head>')
 .replace(/<script type="module"[^>]*><\/script>/,()=>'<script>'+bundle+'</script>');
fs.writeFileSync(path.join(root,'GameDayBundle.html'),Buffer.from(embedded).toString('base64')+'\n');

// Keep Apps Script installation to one service file even on older deployments.
const service=path.join(root,'OfflineGameService.gs');
const marker='// Generated GameDay client below. Rebuild via offline-app/tools/build.cjs.';
const original=fs.readFileSync(service,'utf8').split(marker)[0].trimEnd();
const packed=require('node:zlib').gzipSync(Buffer.from(embedded),{level:9}).toString('base64');
const parts=packed.match(/.{1,160}/g).map(s=>JSON.stringify(s)).join(',\n');
fs.writeFileSync(service,original+'\n\n'+marker+'\nfunction packedGameDay_(){\n  return [\n'+parts+'\n  ].join("");\n}\n');
