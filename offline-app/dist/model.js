import * as C from './credit.js';
import * as O from './objectives.js';
import {cleanLiveAnalyticsPlayEvents_,buildLiveAnalyticsPlayerTotals_,cleanOfflineTrackingGaps_,offlineGapLog_,offlineTrackingQuality_,cleanOfflineTechnicalFreeThrows_,addOfflineTechnicalTotals_,cleanLiveAnalyticsPossession_,buildLiveAnalyticsSummary_,buildLiveReviewInsights_,buildLiveNextAdjustment_,buildGameScoutingComparison_} from './engine.js';
import {buildReportContext,reportFingerprint,buildHuddleBrief} from './insights.js';
import {clean as cleanProgram} from './program.js';
export const VERSION='2026.10.30.78';
export const TAGS=[['paintTouch','Paint touch'],['offensiveRebound','OREB'],['transition','Transition'],['cut','Cut'],['driveKick','Drive & kick'],['setPlay','Set play'],['ato','ATO'],['deflection','Deflection'],['putback','Putback'],['pickRoll','Pick & roll'],['postUp','Post-up'],['isolation','Isolation'],['rightHandDrive','Right-hand drive']];
export const clone=value=>structuredClone(value);
export const id=prefix=>prefix+crypto.randomUUID();
export function blankDraft(side='offense'){return{id:id('DRAFT-'),teamSide:side,paintTouch:false,transition:false,rightHandDrive:false,offensiveRebounds:0,playEvents:[],jersey:''};}
export function roster(text){const lines=String(text||'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);if(lines.length>20)throw Error('Up to twenty players per roster.');const seen=new Set();return lines.map((line,index)=>{const m=line.match(/^#?(\d{1,3})\s*[,\t ]\s*(.+)$/);if(!m)throw Error('Roster line '+(index+1)+': use “12, Player Name”.');if(seen.has(m[1]))throw Error('Duplicate jersey #'+m[1]);seen.add(m[1]);return{jersey:m[1],name:m[2].trim().slice(0,80)};});}
export const buttonColors=Object.freeze(['blue','green','orange','purple','red']);
export function cleanFocus(focus){if(!Array.isArray(focus)||focus.length>6)throw Error('Choose up to six focus tags.');const seen=new Set();return focus.map(t=>{const label=t.type==='customTag'?String(t.label||'').trim():TAGS.find(x=>x[0]===t.type)?.[1];if(!label||label.length>40||/[\x00-\x1f]/.test(label))throw Error('Choose a valid tag name.');const key=t.type+':'+label;if(seen.has(key))throw Error('Choose each focus tag once.');seen.add(key);return buttonColors.includes(t.color)?{type:t.type,label,color:t.color}:{type:t.type,label};});}
export function cleanFocusBySide(value,fallback){const shared=cleanFocus(fallback??[{type:'paintTouch'},{type:'offensiveRebound'}]);if(value==null)return{offense:cleanFocus(shared),defense:cleanFocus(shared)};if(typeof value!=='object'||Array.isArray(value)||!Array.isArray(value.offense)||!Array.isArray(value.defense))throw Error('Choose offense and defense tag lists.');return{offense:cleanFocus(value.offense),defense:cleanFocus(value.defense)};}
export function focusForSide(g,side=g.draft?.teamSide||'offense'){return cleanFocusBySide(g.focusBySide,g.focus)[side];}
export function focusCatalogForGame(g){const all=cleanFocusBySide(g.focusBySide,g.focus),seen=new Set();return [...all.offense,...all.defense].filter(t=>{const key=t.type+':'+t.label;if(seen.has(key))return false;seen.add(key);return true;});}
export function setFocusBySide(g,value){live(g);if(g.draft.situations?.length||g.draft.playEvents.length||g.draft.transition||g.draft.rightHandDrive)throw Error('Finish this possession before changing focus.');g.focusBySide=cleanFocusBySide(value,g.focus);g.focus=cleanFocus(g.focusBySide.offense);}
export function createGame(data,prepared=null){if(!data.team?.trim()||!data.opponent?.trim())throw Error('Enter our team and the opponent.');return{format:'coachiq-offline-game',schema:1,id:id('OFFGAME-'),importId:id('OFFIMPORT-'),revision:0,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),team:data.team.slice(0,200),opponent:data.opponent.trim().slice(0,80),gameDate:data.gameDate,gameFormat:data.gameFormat==='Halves'?'Halves':'Quarters',periodLength:Number(data.periodLength)||8,period:1,status:'live',ourRoster:data.ourRoster||[],opponentRoster:data.opponentRoster||[],objectives:O.clean(data.objectives??prepared?.objectives),objectiveEvents:[],focus:cleanFocus(data.focus||[{type:'paintTouch'},{type:'offensiveRebound'}]),focusBySide:cleanFocusBySide(data.focusBySide??prepared?.focusBySide,data.focus??prepared?.focus),autoSwitch:true,creditSettings:C.settings(),pendingCredit:null,pendingShotCredit:null,technicalFreeThrows:[],trackingGaps:[],draft:blankDraft(),draftHistory:[],possessions:[],markers:[],corrections:[],scoreAdjustments:[],scouting:prepared?.scouting||null,scoutingWatchlist:prepared?.scoutingWatchlist||[],season:prepared?.season||'',preparationId:prepared?.preparationId||null,quickStats:['score','ppp','paint','rebounds','kills','turnovers'],transferLocked:false,reportCheckpoints:[]};}
export function activeLog(game){return offlineGapLog_(game.possessions,game.trackingGaps);}
export function totals(game){const analytics=buildLiveAnalyticsSummary_(activeLog(game),game.period),offset={our:0,opponent:0};game.scoreAdjustments.forEach(a=>offset[a.side]+=a.delta);const technical=addOfflineTechnicalTotals_(analytics,game.technicalFreeThrows);return{analytics,technical,score:{our:analytics.offense.points+offset.our,opponent:analytics.defense.points+offset.opponent}};}
function editable(g){if(g.transferLocked)throw Error('This exported result is locked. Make later corrections in CoachSense after importing it.');}
function live(g){editable(g);if(g.pendingCredit||g.pendingShotCredit)throw Error("Finish or skip the player prompt first.");if(g.status!=='live')throw Error('This game is finished. Use Review to correct a possession.');}
function credited(type,jersey,side,label){if(jersey&&!/^\d{1,3}$/.test(jersey))throw Error('Use a jersey number of 1–3 digits.');return{type,jersey:jersey||'',label:label||'',playerSide:['deflection','foulRetained','foulFreeThrows'].includes(type)?(side==='defense'?'us':'opponent'):(side==='offense'?'us':'opponent')};}
export function tapTag(g,tag){live(g);const d=g.draft;if(tag.type==='rightHandDrive'&&d.teamSide!=='defense')return;if(d.playEvents.length>=99)throw Error('Finish this possession before adding more plays.');g.draftHistory.push(clone(d));g.draftHistory=g.draftHistory.slice(-100);if(tag.type==='transition'||tag.type==='rightHandDrive'){d[tag.type]=!d[tag.type];return;}if(tag.type==='offensiveRebound'){if(d.offensiveRebounds>=10)throw Error('Up to ten offensive rebounds per possession.');d.offensiveRebounds++;}else if(tag.type==='paintTouch')d.paintTouch=true;else{const at=d.playEvents.findIndex(e=>e.type===tag.type&&(tag.type!=='customTag'||e.label===tag.label));if(at>=0){d.playEvents.splice(at,1);return;}}d.playEvents.push(credited(tag.type,d.jersey,d.teamSide,tag.label));}
export function hasFreeThrows(d){return d.freeThrows===true||(d.playEvents||[]).some(e=>['freeThrows','ftMade','ftMiss'].includes(e.type));}
export function freeThrowSummary(d){const events=d.playEvents||[];return{made:events.filter(e=>e.type==='ftMade').length,attempted:events.filter(e=>e.type==='ftMade'||e.type==='ftMiss').length,points:events.reduce((n,e)=>n+(e.type==='ftMade'?1:/^made[123]$/.test(e.type)?Number(e.type.slice(-1)):0),0)};}
function rememberPlay(g){g.draftHistory.push(clone(g.draft));g.draftHistory=g.draftHistory.slice(-100);}
export function startFreeThrows(g){live(g);if(hasFreeThrows(g.draft))return;if(g.draft.playEvents.length>=98)throw Error('Finish this possession before adding more plays.');rememberPlay(g);g.draft.freeThrows=true;g.draft.playEvents.push(credited('freeThrows',g.draft.jersey,g.draft.teamSide));}
export function recordFoul(g,outcome,jersey=''){live(g);if(!['retained','freeThrows'].includes(outcome))throw Error('Choose keeps ball or free throws.');if(g.draft.playEvents.length>=97)throw Error('Finish this possession before adding more plays.');const foul=credited(outcome==='retained'?'foulRetained':'foulFreeThrows',jersey,g.draft.teamSide);rememberPlay(g);g.draft.playEvents.push(foul);if(outcome==='freeThrows'&&!hasFreeThrows(g.draft)){g.draft.freeThrows=true;g.draft.playEvents.push(credited('freeThrows',g.draft.jersey,g.draft.teamSide));}}
export function previousFTShooter(g){
 const last=g.draft?.playEvents.at(-1);
 return C.settings(g.creditSettings).offense&&['ftMade','ftMiss'].includes(last?.type)?last.jersey||'':'';
}
export function recordFreeThrow(g,made,repeat=''){live(g);
 if(repeat&&repeat!==previousFTShooter(g))throw Error('Free throw shooter changed. Check the last attempt.');
 if(typeof made!=='boolean')throw Error('Choose FT made or FT missed.');if(!hasFreeThrows(g.draft))throw Error('Choose Free throws first.');if(g.draft.playEvents.length>=98)throw Error('Finish this possession before adding more plays.');if(made&&freeThrowSummary(g.draft).points>=20)throw Error('Check this possession: maximum 20 points.');rememberPlay(g);g.draft.playEvents.push(credited(made?'ftMade':'ftMiss',repeat||g.draft.jersey,g.draft.teamSide));if(C.settings(g.creditSettings).offense){const index=g.draft.playEvents.length-1;g.draft.ftCreditAsked=[...(g.draft.ftCreditAsked||[]),index];if(!repeat)g.pendingShotCredit={kind:'regular',draftId:g.draft.id,index};}}
export function startAndOne(g,points,jersey=''){
 live(g);
 if(hasFreeThrows(g.draft)||![2,3].includes(points))throw Error('Choose a made 2 or 3 before starting free throws.');
 if(g.draft.playEvents.length>=94)throw Error('Finish this possession before adding more plays.');
 recordFoul(g,'freeThrows',jersey);
 appendBasket(g.draft,points);
}
function appendBasket(d,points){
 if(!freeThrowSummary(d).attempted&&!d.playEvents.some(e=>/^made[123]$/.test(e.type)))d.playEvents.push(credited('andOne',d.jersey,d.teamSide));
 d.playEvents.push(credited('made'+points,d.jersey,d.teamSide));
}
export function addFreeThrowBasket(g,points){live(g);if(!hasFreeThrows(g.draft)||![2,3].includes(points))throw Error('Choose a made 2 or made 3 during the FT possession.');if(g.draft.playEvents.length>=97||freeThrowSummary(g.draft).points+points>20)throw Error('Check this possession before adding another basket.');rememberPlay(g);appendBasket(g.draft,points);}
export function finishFreeThrows(g,draftId){return finishPossession(g,freeThrowSummary(g.draft).points,false,draftId);}
export function finishPossession(g,points,turnover=false,draftId,spot,meta={}){if(draftId&&g.draft.id!==draftId)return false;live(g);const d=g.draft,payload={...d,points:Number(points),period:g.period,possessionId:id('LAP-'),trackedTags:focusForSide(g,d.teamSide).map(t=>t.type),playEvents:clone(d.playEvents)};if(hasFreeThrows(d)){const ft=freeThrowSummary(d);if(!ft.attempted)throw Error('Record an FT make/miss, or use Undo tag to cancel Free throws.');if(Number(points)!==ft.points)throw Error('Use the counted free-throw/basket total to finish.');}else if(points>0)payload.playEvents.push({...credited('made'+points,d.jersey,d.teamSide),quality:meta.quality,spot});if(turnover)payload[d.teamSide==='offense'?'turnover':'forcedTurnover']=true;const clean=cleanLiveAnalyticsPossession_(payload,g.period);g.possessions.push({...clean,
 ...(d.extraCredits?{extraCredits:clone(d.extraCredits)}:{}),
 ...(g.tracking?.lineups&&g.lineup?.length===5?{lineup:[...g.lineup]}:{}),
 ...(d.situations?.length?{situations:[...d.situations]}:{}),
 ...(turnover&&meta.ball?{ball:meta.ball,cause:meta.cause}:{}),...(d.ftCreditAsked?.length?{ftCreditAsked:clone(d.ftCreditAsked)}:{}),sequence:g.possessions.length+1,timestamp:new Date().toISOString(),revision:0});g.pendingCredit=C.shouldPrompt(g,clean,d)?clean.possessionId:null;g.draft=blankDraft(g.autoSwitch?(d.teamSide==='offense'?'defense':'offense'):d.teamSide);g.draftHistory=[];return true;}
export function undoDraft(g){live(g);if(!g.draftHistory.length)throw Error('No tag to undo in this possession.');g.draft=g.draftHistory.pop();}
export function undoPossession(g){live(g);const latest=g.possessions.findLast(p=>!p.voided);if(!latest)throw Error('No saved possession to undo.');const before=clone(latest);latest.voided=true;
 if(g.autoSwitch&&latest.period===g.period&&!g.draft.playEvents.length&&!g.draft.situations?.length&&!g.draft.transition&&!g.draft.rightHandDrive&&!g.draft.jersey){
  g.draft=blankDraft(latest.teamSide);
  g.draftHistory=[];
 }
 g.corrections.push({id:id('EDIT-'),possessionId:latest.possessionId,kind:'void',reason:'Undo latest possession',at:new Date().toISOString(),before});}
export function switchSide(g,side){live(g);if(g.draft.situations?.length||g.draft.playEvents.length||g.draft.transition||g.draft.rightHandDrive)throw Error('Finish this possession or undo its tags before switching sides.');g.draft=blankDraft(side);g.draftHistory=[];}
export function advancePeriod(g){live(g);if(g.draft.situations?.length||g.draft.playEvents.length||g.draft.transition||g.draft.rightHandDrive)throw Error('Finish the current possession before ending the period.');if(g.period>=20)throw Error('Maximum period reached.');g.period++;}
export function addMarker(g,label,side){live(g);if(!String(label).trim())throw Error('Name the adjustment.');if(g.markers.length>=20)throw Error('Up to twenty adjustment markers per game.');g.markers.push({kind:'tactical',adjustmentId:id('TACTIC-'),label:String(label).trim().slice(0,80),side:['offense','defense','both'].includes(side)?side:'defense',boundarySequence:g.possessions.length,period:g.period,changedAt:new Date().toISOString()});}
export function correctPossession(g,pid,data,reason){editable(g);if(!reason?.trim())throw Error('A correction reason is required.');const original=g.possessions.find(p=>p.possessionId===pid&&!p.voided);if(!original)throw Error('Possession not found.');if(data.teamSide!==original.teamSide)throw Error('A correction cannot change offense/defense.');const clean=cleanLiveAnalyticsPossession_({...data,possessionId:pid,trackedTags:original.trackedTags},original.period),after={...original,...clean,revision:(original.revision||0)+1};
 if(original.extraCredits){
  after.extraCredits={...original.extraCredits};
  for(const key of Object.keys(after.extraCredits)){
   const [kind,index]=key.split('-'),event=after.playEvents[index];
   if(kind==='steal'?!(after.turnover||after.forcedTurnover):!event||event.type!==original.playEvents[index]?.type||
     (kind==='assist'&&event.jersey===after.extraCredits[key]))delete after.extraCredits[key];
  }
 }
 g.corrections.push({id:id('EDIT-'),possessionId:pid,reason:reason.trim().slice(0,240),at:new Date().toISOString(),before:clone(original),after:clone(after)});Object.assign(original,after);}
export function finishGame(g,our,opponent){live(g);if(g.draft.situations?.length||g.draft.playEvents.length||g.draft.transition||g.draft.rightHandDrive)throw Error('Finish the current possession first.');if(!Number.isInteger(our)||!Number.isInteger(opponent)||our<0||opponent<0||our>999||opponent>999||our===opponent)throw Error('Enter valid final scores with a winner.');g.status='completed';g.finalScore={our,opponent};g.completedAt=new Date().toISOString();}
export function recordReportCheckpoint(g,kind='timeout',period=g.period){if(!['timeout','period','postgame'].includes(kind)||!Number.isInteger(period)||period<1||period>20)throw Error('Choose a valid report checkpoint.');const checkpoints=g.reportCheckpoints||(g.reportCheckpoints=[]),fingerprint=reportFingerprint(g,kind,period),last=checkpoints.at(-1);if(last?.fingerprint===fingerprint&&last.kind===kind&&last.period===period){g.lastReportReused=true;return last.id;}const context=buildReportContext(g,{kind,period}),offsets={our:0,opponent:0};g.scoreAdjustments.forEach(a=>offsets[a.side]+=a.delta);const checkpoint={id:id('REPORT-'),kind,period,boundarySequence:g.possessions.length,at:new Date().toISOString(),fingerprint,correctionCount:g.corrections.length,snapshot:{...context.snapshot,offsets,objectivePlan:clone(g.objectives||[]),objectiveEventCount:(g.objectiveEvents||[]).length,technicalEventCount:(g.technicalFreeThrows||[]).length,gapCount:(g.trackingGaps||[]).length,draftPending:!!(g.draft?.playEvents?.length||g.draft?.transition||g.draft?.rightHandDrive),scoreAdjustmentCount:g.scoreAdjustments.length}};checkpoints.push(checkpoint);g.reportCheckpoints=checkpoints.slice(-200);g.lastReportReused=false;return checkpoint.id;}
export function gameReport(g,options={}){const checkpoint=options.checkpointId?(g.reportCheckpoints||[]).find(c=>c.id===options.checkpointId):null,period=options.period??checkpoint?.period??g.period,trackingGaps=checkpoint?(g.trackingGaps||[]).slice(0,checkpoint.snapshot.gapCount||0):g.trackingGaps,log=offlineGapLog_(g.possessions.filter(p=>!checkpoint||p.sequence<=checkpoint.boundarySequence),trackingGaps),analytics=buildLiveAnalyticsSummary_(log,period),offset={our:0,opponent:0};g.scoreAdjustments.forEach(a=>offset[a.side]+=a.delta);const offsets=checkpoint?.snapshot?.offsets||offset,score=g.finalScore&&(!checkpoint||checkpoint.kind==='postgame')?g.finalScore:{our:analytics.offense.points+offsets.our,opponent:analytics.defense.points+offsets.opponent},review=buildLiveReviewInsights_(log,g.markers),decision=buildLiveNextAdjustment_(analytics,g.scoutingWatchlist||[],analytics.intelligence.recommendations,[]),scout=g.scouting?buildGameScoutingComparison_(g.scouting,{analytics,finalScore:g.finalScore},'offline'):null;const technicalFreeThrows=checkpoint?(g.technicalFreeThrows||[]).slice(0,checkpoint.snapshot.technicalEventCount||0):g.technicalFreeThrows,technical=addOfflineTechnicalTotals_(analytics,technicalFreeThrows);return{analytics,technical,technicalFreeThrows,trackingGaps,quality:offlineTrackingQuality_(log,technicalFreeThrows,trackingGaps),score,review,decision,scout,objectiveGame:{...g,trackingGaps,technicalFreeThrows,possessions:log,objectives:checkpoint?(checkpoint.snapshot.objectivePlan||[]):g.objectives,objectiveEvents:checkpoint?(g.objectiveEvents||[]).slice(0,checkpoint.snapshot.objectiveEventCount||0):g.objectiveEvents},context:options.context===false?null:buildReportContext(g,{...options,period,overallDecision:decision.nextAdjustment})};}

export function validateImportedGame(value){if(!value||typeof value!=='object')throw Error('Invalid backup file.');if(!value||value.format!=='coachiq-offline-game'||value.schema!==1||!/^OFFGAME-[a-f0-9-]{36}$/i.test(value.id)||!/^OFFIMPORT-[a-f0-9-]{36}$/i.test(value.importId))throw Error('This is not a supported GameDay backup.');if(!String(value.team||'').trim()||!String(value.opponent||'').trim()||!/^\d{4}-\d{2}-\d{2}$/.test(value.gameDate||'')||!Number.isInteger(value.period)||value.period<1||value.period>20)throw Error('Invalid saved game details.');if(!Array.isArray(value.possessions)||value.possessions.length>2000||!Array.isArray(value.markers)||value.markers.length>20)throw Error('Game backup exceeds the supported limits.');value.focus=cleanFocus(value.focus);if(value.focusBySide!=null)value.focusBySide=cleanFocusBySide(value.focusBySide,value.focus);const seen=new Set();function validateExtras(p){
 if(p.extraCredits!=null&&(typeof p.extraCredits!=='object'||Array.isArray(p.extraCredits)||Object.entries(p.extraCredits).some(([k,v])=>!/^(assist|steal|block|drawn)-[0-9]{1,2}$/.test(k)||typeof v!=='string'||!/^([0-9]{1,3}|none)$/.test(v))))throw Error('Invalid extra player credits.');
 if(p.lineup!=null&&(!Array.isArray(p.lineup)||![0,5].includes(p.lineup.length)||new Set(p.lineup).size!==p.lineup.length||p.lineup.some(j=>typeof j!=='string'||!/^\d{1,3}$/.test(j))))throw Error('Invalid lineup.');
 if(p.situations!=null&&(!Array.isArray(p.situations)||p.situations.length>20||p.situations.some(t=>typeof t!=='string'||t.length>50)))throw Error('Invalid situation.');
}
validateExtras(value);
if(value.program)value.program=cleanProgram(value.program);
if(typeof value.team!=='string'||typeof value.opponent!=='string'||(value.transferLocked&&value.status!=='completed'))throw Error('Invalid team or game lock.');
if(value.alertHistory!=null&&(!Array.isArray(value.alertHistory)||value.alertHistory.some(a=>!a||typeof a!=='object')))throw Error('Invalid alerts in backup.');
function checkDraft(d){
 if(!d||typeof d.id!=='string'||!['offense','defense'].includes(d.teamSide)||!Array.isArray(d.playEvents)||!Number.isInteger(d.offensiveRebounds)||d.offensiveRebounds<0||d.offensiveRebounds>10)throw Error('Invalid saved draft.');
 validateExtras(d);
 d.playEvents=cleanLiveAnalyticsPlayEvents_(d.playEvents,d.teamSide);
 if(d.offensiveRebounds!==d.playEvents.filter(e=>e.type==='offensiveRebound').length)throw Error('Inconsistent draft rebound count.');
 if(d.ftCreditAsked!=null&&!Array.isArray(d.ftCreditAsked))throw Error('Invalid free throw history.');
}
checkDraft(value.draft);
if(Array.isArray(value.draftHistory))value.draftHistory.slice(-100).forEach(checkDraft);
value.possessions=value.possessions.map((p,i)=>{validateExtras(p);if(seen.has(p.possessionId))throw Error('Duplicate possession ID in backup.');seen.add(p.possessionId);return{...p,...cleanLiveAnalyticsPossession_(p,p.period),sequence:i+1,voided:p.voided===true,revision:Number(p.revision)||0};});if(!['live','completed'].includes(value.status))throw Error('Invalid game status.');if(value.status==='completed'&&(!Number.isInteger(value.finalScore?.our)||!Number.isInteger(value.finalScore?.opponent)||value.finalScore.our<0||value.finalScore.opponent<0||value.finalScore.our===value.finalScore.opponent))throw Error('Invalid final score.');if(!value.draft||!['offense','defense'].includes(value.draft.teamSide)||!Array.isArray(value.draft.playEvents))throw Error('Invalid saved draft.');value.draftHistory=Array.isArray(value.draftHistory)?value.draftHistory.slice(-100):[];value.corrections=Array.isArray(value.corrections)?value.corrections:[];value.scoreAdjustments=Array.isArray(value.scoreAdjustments)?value.scoreAdjustments:[];if(value.scoreAdjustments.length>200||value.scoreAdjustments.some(a=>!a||!['our','opponent'].includes(a.side)||!Number.isInteger(a.delta)||!a.delta||Math.abs(a.delta)>10))throw Error('Invalid score adjustment in backup.');if(value.markers.some((m,i)=>!m||m.kind!=='tactical'||!Number.isInteger(m.boundarySequence)||m.boundarySequence<0||m.boundarySequence>value.possessions.length||!['offense','defense','both'].includes(m.side)||(i>0&&m.boundarySequence<value.markers[i-1].boundarySequence)))throw Error('Invalid adjustment markers in backup.');if(value.transferLocked&&value.status!=='completed')throw Error('A live game cannot be export-locked.');if(value.corrections.length>2000||value.corrections.some(c=>!c||typeof c.reason!=='string'||!c.before))throw Error('Invalid correction history.');for(const players of [value.ourRoster,value.opponentRoster])if(!Array.isArray(players)||players.length>20||players.some(p=>!p||!/^\d{1,3}$/.test(String(p.jersey||''))||!String(p.name||'').trim()))throw Error('Invalid roster in backup.');if(value.reportCheckpoints!=null){if(!Array.isArray(value.reportCheckpoints)||value.reportCheckpoints.length>200||new Set(value.reportCheckpoints.map(c=>c?.id)).size!==value.reportCheckpoints.length||value.reportCheckpoints.some((c,i)=>!c||!/^REPORT-[a-f0-9-]{36}$/i.test(c.id)||!['timeout','period','postgame'].includes(c.kind)||!Number.isInteger(c.boundarySequence)||c.boundarySequence<0||c.boundarySequence>value.possessions.length||!Number.isInteger(c.period)||c.period<1||c.period>20||c.period>value.period||(i>0&&c.boundarySequence<value.reportCheckpoints[i-1].boundarySequence)||typeof c.fingerprint!=='string'||c.fingerprint.length>100||!Number.isInteger(c.correctionCount)||c.correctionCount<0||!Array.isArray(c.snapshot?.issues)||c.snapshot.issues.length>6||c.snapshot.issues.some(i=>!i||typeof i.key!=='string'||!i.key||i.key.length>200||!['offense','defense'].includes(i.side)||!Number.isFinite(i.value))||(c.snapshot.offsets&&(!Number.isFinite(c.snapshot.offsets.our)||!Number.isFinite(c.snapshot.offsets.opponent)))))throw Error('Invalid report checkpoints in backup.');}value.quickStats=Array.isArray(value.quickStats)?value.quickStats:['score','ppp','paint','rebounds','kills','turnovers'];value.trackingGaps=cleanOfflineTrackingGaps_(value.trackingGaps,value.period,value.possessions.length);O.validateGame(value);C.validateGame(value);for(const cp of value.reportCheckpoints||[])if(cp.snapshot?.gapCount!=null&&(!Number.isInteger(cp.snapshot.gapCount)||cp.snapshot.gapCount<0||cp.snapshot.gapCount>value.trackingGaps.length))throw Error('Invalid report gap boundary.');for(const cp of value.reportCheckpoints||[])if(cp.snapshot?.technicalEventCount!=null&&(!Number.isInteger(cp.snapshot.technicalEventCount)||cp.snapshot.technicalEventCount<0||cp.snapshot.technicalEventCount>value.technicalFreeThrows.length))throw Error('Invalid report technical FT boundary.');return value;}

export function cleanTeamLink(value){
  if(value?.format!=='coachiq-team-link'||value.schema!==1||!Array.isArray(value.teams)||!value.teams.length||value.teams.length>100)throw Error('Choose a CoachSense team-link file.');
  const teams=value.teams.map(team=>{if(typeof team!=='string'||!team.trim()||team.length>200||/[\x00-\x1f]/.test(team))throw Error('Invalid linked team name.');return team;});
  if(new Set(teams).size!==teams.length)throw Error('Duplicate linked team name.');
  const rosters=[];
  for(const item of value.rosters||[]){
   if(!teams.includes(item.team)||rosters.some(r=>r.team===item.team)||!Array.isArray(item.players))throw Error('Invalid linked roster.');
   const players=roster(item.players.map(p=>{
    if(!/^\d{1,3}$/.test(p.jersey)||typeof p.name!=='string'||!p.name.trim()||/[\r\n]/.test(p.name))throw Error('Invalid linked player.');
    return p.jersey+', '+p.name;
   }).join('\n'));
   rosters.push({team:item.team,players,skipped:Number.isSafeInteger(item.skipped)&&item.skipped>0?item.skipped:0});
  }
  return{format:'coachiq-team-link',schema:1,teams,rosters,season:String(value.season||'').slice(0,100),schoolName:String(value.schoolName||'').slice(0,200),exportedAt:String(value.exportedAt||'')};
}
export function copyWithLinkedTeam(original,link,team){
  const clean=cleanTeamLink(link);if(!clean.teams.includes(team))throw Error('Choose a team from the imported CoachSense names.');
  if(original.team===team&&(!clean.season||original.season===clean.season))throw Error('This game already uses that team and season.');
  const game=clone(original),ids=new Map();game.possessions.forEach(p=>{const fresh=id('LAP-');ids.set(p.possessionId,fresh);p.possessionId=fresh;});
  game.corrections.forEach(c=>{c.id=id('EDIT-');if(ids.has(c.possessionId))c.possessionId=ids.get(c.possessionId);for(const p of [c.before,c.after])if(p&&ids.has(p.possessionId))p.possessionId=ids.get(p.possessionId);});
  game.markers.forEach(m=>m.adjustmentId=id('TACTIC-'));const adjustmentIds=new Map();game.scoreAdjustments.forEach(a=>{const fresh=id('SCORE-');adjustmentIds.set(a.id,fresh);a.id=fresh;});(game.technicalFreeThrows||[]).forEach(e=>{e.id=id('TECHFT-');if(e.scoreAdjustmentId)e.scoreAdjustmentId=adjustmentIds.get(e.scoreAdjustmentId)||id('SCORE-');});game.pendingShotCredit=null;(game.trackingGaps||[]).forEach(gap=>gap.id=id('GAP-'));
  game.id=id('OFFGAME-');game.importId=id('OFFIMPORT-');game.revision=0;game.team=team;game.season=clean.season||game.season;game.teamLinkCorrection={sourceGameId:original.id,fromTeam:original.team,toTeam:team,at:new Date().toISOString()};if(game.scouting)game.scouting.team=team;delete game.exportedAt;return game;
}

export function huddleBrief(context){return buildHuddleBrief(context);}

export function recordTechnicalFreeThrow(g,side,made){live(g);if(!['our','opponent'].includes(side)||typeof made!=='boolean')throw Error('Choose the shooting team and FT make/miss.');g.technicalFreeThrows=g.technicalFreeThrows||[];if(g.technicalFreeThrows.length>=200||made&&g.scoreAdjustments.length>=200)throw Error('Technical FT / score-adjustment limit reached.');const entry={id:id('TECHFT-'),side,made,jersey:'',period:g.period,boundarySequence:g.possessions.length,at:new Date().toISOString(),scoreAdjustmentId:made?id('SCORE-'):'',voided:false};if(made)g.scoreAdjustments.push({id:entry.scoreAdjustmentId,side,delta:1,period:g.period,reason:'Technical free throw',at:entry.at});g.technicalFreeThrows.push(entry);if(C.settings(g.creditSettings).offense)g.pendingShotCredit={kind:'technical',id:entry.id};}
export function undoTechnicalFreeThrow(g){live(g);const entry=(g.technicalFreeThrows||[]).findLast(e=>!e.voided);if(!entry)throw Error('No technical FT attempt to undo.');const before=clone(entry);entry.voided=true;if(entry.scoreAdjustmentId)g.scoreAdjustments=g.scoreAdjustments.filter(a=>a.id!==entry.scoreAdjustmentId);g.corrections.push({id:id('EDIT-'),kind:'technical-ft-void',reason:'Undo technical FT attempt',at:new Date().toISOString(),before});}

export function trackingQuality(g){return offlineTrackingQuality_(g.possessions,g.technicalFreeThrows,g.trackingGaps);}
export function markTrackingGap(g,side='both',reason='Missed action · exact possessions unknown'){editable(g);if(!['offense','defense','both'].includes(side))throw Error('Choose the affected side.');const gap={id:id('GAP-'),side,reason:String(reason).trim(),period:g.period,boundarySequence:g.possessions.length,at:new Date().toISOString(),resolved:false,resolution:''};g.trackingGaps=cleanOfflineTrackingGaps_([...(g.trackingGaps||[]),gap],g.period,g.possessions.length);return gap.id;}
export function resolveTrackingGap(g,gapId,resolution){editable(g);const gap=(g.trackingGaps||[]).find(gap=>gap.id===gapId&&!gap.resolved);if(!gap)throw Error('This tracking gap is no longer open.');const note=String(resolution||'').trim();if(!note||note.length>240)throw Error('Explain how the missing action was reviewed, up to 240 characters.');const before=clone(gap);gap.resolved=true;gap.resolution=note;g.corrections.push({id:id('EDIT-'),kind:'gap-resolved',reason:note,at:new Date().toISOString(),before,after:clone(gap)});}
export function addRecoveredPossession(g,input){editable(g);if(g.pendingCredit||g.pendingShotCredit)throw Error('Finish or skip the player prompt first.');if(g.possessions.length>=2000)throw Error('Possession limit reached.');const after=Number(input.after),period=Number(input.period),side=input.teamSide,jersey=String(input.jersey||'').trim();if(!Number.isInteger(after)||after<0||after>g.possessions.length)throw Error('Choose where this possession belongs.');if(!Number.isInteger(period)||period<1||period>g.period||(g.possessions[after-1]?.period||1)>period||(g.possessions[after]?.period||g.period)<period)throw Error('Choose a position that matches the period order.');if(jersey&&!/^\d{1,3}$/.test(jersey))throw Error('Use a jersey of 1–3 digits.');const events=[];let points=Number(input.points||0);if(input.freeThrows){const made=Number(input.ftMade),attempts=Number(input.ftAttempts);if(!Number.isInteger(made)||!Number.isInteger(attempts)||made<0||attempts<1||made>attempts||attempts>20)throw Error('Enter valid FT makes and attempts.');const basket=Number(input.ftBasket||0);if(![0,2,3].includes(basket))throw Error('Choose a valid made basket.');points=made+basket;if(basket)events.push({type:'made'+basket,jersey});events.push({type:'freeThrows'});for(let i=0;i<attempts;i++)events.push({type:i<made?'ftMade':'ftMiss',jersey});}else if(points)events.push({type:'made'+points,jersey});const p=cleanLiveAnalyticsPossession_({possessionId:id('LAP-'),teamSide:side,period,points,turnover:side==='offense'&&input.turnover===true,forcedTurnover:side==='defense'&&input.turnover===true,offensiveRebounds:0,trackedTags:[],playEvents:events},period);Object.assign(p,{sequence:after+1,timestamp:new Date().toISOString(),revision:0,recovered:true});
 g.possessions.splice(after,0,p);g.possessions.forEach((p,i)=>p.sequence=i+1);
 const shift=e=>{if(e.boundarySequence>=after+1)e.boundarySequence++;};g.markers.forEach(shift);(g.alertHistory||[]).forEach(h=>{if(h.at>after)h.at++;if(h.sequence>after)h.sequence++;});(g.objectiveEvents||[]).forEach(shift);(g.technicalFreeThrows||[]).forEach(shift);(g.trackingGaps||[]).forEach(shift);(g.reportCheckpoints||[]).forEach(shift);g.corrections.push({id:id('EDIT-'),possessionId:p.possessionId,kind:'recovered',reason:'Added missed possession from remembered outcome',at:new Date().toISOString(),before:{missing:true},after:clone(p)});return p.possessionId;}
export function missingScorers(g){const entries=[];g.possessions.filter(p=>!p.voided).forEach(p=>{let shots=0;p.playEvents.forEach((e,index)=>{if(/^(made[123]|miss[23]|ftMade|ftMiss)$/.test(e.type)){if(!e.type.startsWith('miss'))shots++;if(e.jersey==null||e.jersey==='')entries.push({kind:'possession',id:p.possessionId,index,side:p.teamSide==='offense'?'us':'opponent',label:(e.type==='ftMiss'?'FT missed':e.type==='ftMade'?'FT made':(e.type.startsWith('miss')?'Missed ':'Made ')+e.type.slice(-1))+' · possession '+p.sequence+' · play '+(index+1)});}});if(!shots&&p.points>0)entries.push({kind:'legacy',id:p.possessionId,index:-1,side:p.teamSide==='offense'?'us':'opponent',label:p.points+' points · possession '+p.sequence});});(g.technicalFreeThrows||[]).filter(e=>!e.voided&&!e.jersey).forEach(e=>entries.push({kind:'technical',id:e.id,side:e.side==='our'?'us':'opponent',label:'Technical FT '+(e.made?'made':'missed')+' · period '+e.period}));return entries;}
export function assignMissingScorer(g,entry,jersey){editable(g);if(!/^\d{1,3}$/.test(String(jersey)))throw Error('Choose a jersey number.');if(!missingScorers(g).some(e=>e.kind===entry.kind&&e.id===entry.id&&e.index===entry.index))throw Error('This play already has player credit. Refresh the list.');if(entry.kind==='technical'){const e=g.technicalFreeThrows.find(e=>e.id===entry.id),before=clone(e);e.jersey=String(jersey);g.corrections.push({id:id('EDIT-'),kind:'technical-ft-credit',reason:'Assigned previously missing shooter',at:new Date().toISOString(),before,after:clone(e)});}else{const p=clone(g.possessions.find(p=>p.possessionId===entry.id));if(entry.kind==='legacy')p.playEvents.push({type:'made'+p.points,jersey:String(jersey)});else p.playEvents[entry.index].jersey=String(jersey);correctPossession(g,entry.id,p,'Assigned previously missing scorer');}}

export function livePersonalFouls(g){
 const log=activeLog(g).filter(p=>!p.voided);
 if(g.status==='live'&&g.draft)log.push(g.draft);
 return buildLiveAnalyticsPlayerTotals_(log).filter(p=>p.personalFouls);
}

export function recordMiss(g,points,spot,keep,shooter=g.draft.jersey,meta={}){
 live(g);
 const d=g.draft;
 if(![2,3].includes(points)||d.playEvents.length>=98)throw Error('Check the shot and possession length.');
 if(meta.rebound==='offensive'&&d.offensiveRebounds>=10)throw Error('Up to ten offensive rebounds per possession.');
 const miss={...meta,...credited('miss'+points,shooter,d.teamSide),spot};
 rememberPlay(g);
 d.playEvents.push(miss);
 if(meta.rebound==='offensive'){
  d.offensiveRebounds++;
  d.playEvents.push(credited('offensiveRebound','',d.teamSide));
  return;
 }
 if(keep)return;
 if(hasFreeThrows(d))finishFreeThrows(g,d.id);
 else finishPossession(g,0,false,d.id);
 // An explicit possession award takes precedence over manual side switching.
 if(meta.rebound==='defensive'||meta.rebound==='dead')
  g.draft.teamSide=d.teamSide==='offense'?'defense':'offense';
}

// A preparation belongs to its original team. Never carry a roster across teams or seasons.
export function setupRoster(team,seed,link,games){
 const season=seed.season||link?.season||'';
 if(seed.team===team&&seed.ourRoster?.length)return {players:seed.ourRoster,source:'Game preparation'};
 const linked=link?.season===season&&link.rosters?.find(r=>r.team===team);
 if(linked)return {players:linked.players,source:'CoachSense team link'+(linked.skipped?' · '+linked.skipped+' omitted · Check names, unique jerseys and the 20-player limit':'')};
 const previous=games.filter(g=>g.team===team&&(g.season||'')===season&&g.ourRoster?.length)
  .sort((a,b)=>b.createdAt.localeCompare(a.createdAt))[0];
 return previous?{players:previous.ourRoster,source:'Saved game · '+previous.gameDate}:{players:[],source:'No saved roster for this team and season'};
}

export function toggleSituation(g,label){
 live(g);
 rememberPlay(g);
 const tags=new Set(g.draft.situations);
 if(tags.has(label))tags.delete(label);else tags.add(label);
 g.draft.situations=[...tags];
}

// A miss is already saved as a completed trip. Only its immediate follow-up
// can reopen that trip, before any other edit, substitution or checkpoint.
export function reboundPlayers(g,unit){
 if(unit?.length===5)return unit;
 return [...new Set([...(g.ourRoster||[]).map(p=>String(p.jersey)),...(g.subNumbers||[])])].filter(j=>/^\d{1,3}$/.test(j));
}
export function resolveBoard(g,before,result,jersey=''){
 live(g);
 const p=g.possessions.at(-1),miss=p?.playEvents.at(-1);
 if(g.id!==before.id||g.revision!==before.revision+1||g.possessions.length!==before.possessions.length+1||
    p.voided||p.teamSide!==before.draft.teamSide||!/^miss[23]$/.test(miss?.type)||miss.rebound||
    !['offensive','defensive','retain','change'].includes(result))throw Error('This rebound is no longer available.');
 if(jersey&&(!reboundPlayers(g,p.lineup).includes(jersey)||result!==(p.teamSide==='offense'?'offensive':'defensive')))throw Error('Choose a player on the floor for this rebound.');
 if(result==='offensive'||result==='retain'){
  g.possessions.pop();
  g.draft=clone(before.draft);
  g.draftHistory=clone(before.draftHistory);
  g.alertHistory=clone(before.alertHistory||[]);
  recordMiss(g,Number(miss.type.at(-1)),miss.spot,true,miss.jersey,{quality:miss.quality,rebound:result==='retain'?'dead':'offensive'});
  if(jersey)g.draft.playEvents.at(-1).jersey=jersey;
 }else{
  miss.rebound=result==='change'?'dead':'defensive';
  if(jersey)miss.rebounder=jersey;
  g.draft.teamSide=p.teamSide==='offense'?'defense':'offense';
 }
}

// OREB credit lives on its own event. DREB credit belongs to the opponent's
// missed shot, where jersey must remain the shooter.
// A miss can be the front end of a one-and-one. Only a rebound or a
// dead-ball award confirms that there are no more attempts in this set.
export function resolveFreeThrowBoard(g,result,jersey='',revision=g.revision){
 live(g);
 const d=g.draft,miss=d.playEvents.at(-1);
 if(g.revision!==revision||miss?.type!=='ftMiss'||miss.rebound||
    !['offensive','defensive','retain','change'].includes(result))throw Error('This rebound is no longer available.');
 if(jersey&&(!reboundPlayers(g,g.lineup).includes(jersey)||result!==(d.teamSide==='offense'?'offensive':'defensive')))throw Error('Choose our rebounder on the floor.');
 if(result==='offensive'&&(d.offensiveRebounds>=10||d.playEvents.length>=99))throw Error('Check rebound count and possession length.');
 rememberPlay(g);
 miss.rebound=['retain','change'].includes(result)?'dead':result;
 if(result==='offensive'){
  d.offensiveRebounds++;
  d.playEvents.push(credited('offensiveRebound',jersey,d.teamSide));
 }else if(result!=='retain'){
  if(jersey)miss.rebounder=jersey;
  finishFreeThrows(g,d.id);
  g.draft.teamSide=d.teamSide==='offense'?'defense':'offense';
 }
}

export function missingRebounds(g){
 const entries=[];
 function scan(p,draft){
  p.playEvents.forEach((e,index)=>{
   const offensive=p.teamSide==='offense'&&e.type==='offensiveRebound';
   const defensive=p.teamSide==='defense'&&/^(miss[23]|ftMiss)$/.test(e.type)&&e.rebound==='defensive';
   if(!offensive&&!defensive)return;
   if(offensive?e.jersey:e.rebounder)return;
   const shot=offensive?p.playEvents[index-1]:e;
   entries.push({game:g.id,revision:g.revision,id:draft?p.id:p.possessionId,draft,index,
    type:offensive?'OREB':'DREB',period:draft?g.period:p.period,sequence:p.sequence,
    lineup:draft?g.lineup:p.lineup,shooter:/^(miss[23]|ftMiss)$/.test(shot?.type)?shot.jersey:''});
  });
 }
 for(const p of activeLog(g))scan(p,false);
 if(g.status==='live'&&g.draft)scan(g.draft,true);
 return entries.reverse();
}
export function assignMissingRebound(g,entry,jersey){
 editable(g);
 if(typeof jersey!=='string'||!/^\d{1,3}$/.test(jersey))throw Error('Enter a jersey number.');
 const match=missingRebounds(g).find(r=>r.game===entry.game&&r.revision===entry.revision&&r.id===entry.id&&r.index===entry.index&&r.draft===entry.draft&&r.type===entry.type);
 if(!match)throw Error('This rebound changed. Reopen the list.');
 const p=entry.draft?g.draft:clone(g.possessions.find(p=>p.possessionId===entry.id));
 const field=match.type==='OREB'?'jersey':'rebounder';
 p.playEvents[entry.index][field]=jersey;
 if(entry.draft){
  // Undoing a subsequent tag should not discard this assignment.
  for(const snapshot of g.draftHistory){
   const e=snapshot.playEvents[entry.index];
   if(snapshot.id===p.id&&e?.type===p.playEvents[entry.index].type)e[field]=jersey;
  }
 }else correctPossession(g,entry.id,p,'Assigned previously uncredited '+match.type);
}

// Keep every downloadable part within the same bounds as Import file.
export const backupLimit=8*1024*1024;
export function gameBackups(games,limit=backupLimit){
 const makePart=()=>({format:'coachiq-offline-library',schema:1,version:VERSION,games:[]});
 const size=value=>new TextEncoder().encode(JSON.stringify(value)).length;
 const parts=[],base=size(makePart());
 let part=makePart(),bytes=base;
 for(const g of games){
  const n=size(g);
  if(n+base>limit)throw Error('Game '+g.id+' exceeds the backup size limit. Export it separately.');
  if(part.games.length===100||bytes+n+1>limit&&part.games.length){
   parts.push(part);part=makePart();bytes=base;
  }
  bytes+=n+(part.games.length?1:0);
  part.games.push(g);
 }
 if(part.games.length)parts.push(part);
 return parts;
}

// Use the normal possession pipeline without changing saved tracking preferences.
export function quickOutcome(g,outcome,draftId){
 if(g.draft.id!==draftId)return false;
 if(hasFreeThrows(g.draft)||g.pendingCredit||g.pendingShotCredit)throw Error('Finish the current prompt first.');
 if(!['made2','made3','miss2','miss3','turnover'].includes(outcome))throw Error('Choose a shot or turnover.');
 const points=Number(outcome.slice(-1));
 if(outcome.startsWith('miss'))recordMiss(g,points,undefined,false);
 else finishPossession(g,outcome==='turnover'?0:points,outcome==='turnover',draftId);
 g.pendingCredit=null;
 return true;
}

// Only seed the isolated training workspace. Repeat visits keep the user's practice plays.
export function trainingGames(){
 const ourRoster=roster('0, Avery West\n3, Casey Park\n10, Alex Reed\n12, Drew Hayes\n23, Blake Morgan\n44, Riley Stone');
 const opponentRoster=roster('2, Finley Hart\n6, Jordan Dale\n8, River Banks\n14, Eden Moss\n32, Ellis Lane');
 return ['Pines','Storm','Falcons','Pines','Comets','Storm'].map((opponent,i)=>{
  const g=createGame({team:'Harbor Hawks',gameDate:'2026-01-'+(10+i),ourRoster,opponentRoster,opponent},{season:'Practice season'});
  g.practice=true;
  g.id='OFFGAME-00000000-0000-4000-8000-00000000000'+i;
  g.program=cleanProgram({to:15,ppp:1,allowed:0.9});
  g.tracking={lineups:true,chart:true,fast:true,players:true};
  g.lineup=ourRoster.slice(0,5).map(p=>p.jersey);
  for(let n=0;n<(i===5?12:96);n++){
   if(n&&n%24===0)advancePeriod(g);
   if(n%12===0)g.lineup[4]=n%24?'44':'23';
   const ours=g.draft.teamSide==='offense',j=Math.floor(n/2);
   const code=(j*7+i*3+(ours?0:4))%13;
   const make=code<(ours?5+i%3:6),three=code%3===0;
   g.draft.jersey=ours?g.lineup[(j+i)%5]:opponentRoster[(j+2)%5].jersey;
   const spot=three?{x:65+(j*63)%360,y:280+(n*7)%85}:{x:160+(j*43)%180,y:60+(n*19)%120};
   if(code===12)quickOutcome(g,'turnover',g.draft.id);
   else if(make)finishPossession(g,three?3:2,false,g.draft.id,spot);
   else recordMiss(g,three?3:2,spot,false,g.draft.jersey,{rebound:'defensive'});
   g.pendingCredit=null;
  }
  if(i<5){
   const {score}=totals(g);
   if(score.our===score.opponent)quickOutcome(g,'made2',g.draft.id);
   const final=totals(g).score;
   finishGame(g,final.our,final.opponent);
  }
  return g;
 });
}

// Technical makes already have a matching score adjustment. Include it once.
export function periodScores(g){
 const rows=Array.from({length:g.period},(_,i)=>({period:i+1,our:0,opponent:0}));
 for(const p of activeLog(g)){
  const row=rows[p.period-1];
  if(row)row[p.teamSide==='offense'?'our':'opponent']+=p.points;
 }
 for(const a of g.scoreAdjustments){
  const row=rows[a.period-1];
  if(row)row[a.side]+=a.delta;
 }
 return rows;
}

// Independent shot ledger for review. Technical makes already contribute
// via scoreAdjustments, so only manual changes belong in the last column.
export function scoringLedger(g){
 const row=()=>({credited:0,unassigned:0,adjustment:0,unexplained:0});
 const result={our:row(),opponent:row()},technical=new Set();
 for(const p of g.possessions){
  if(p.voided)continue;
  const side=result[p.teamSide==='offense'?'our':'opponent'];
  let recorded=0;
  for(const e of p.playEvents||[]){
   const n=e.type==='ftMade'?1:/^made[123]$/.test(e.type)?Number(e.type.at(-1)):0;
   side[e.jersey?'credited':'unassigned']+=n;
   recorded+=n;
  }
  side.unexplained+=Math.abs(p.points-recorded);
 }
 for(const e of g.technicalFreeThrows||[]){
  if(e.voided||!e.made)continue;
  const side=result[e.side];
  side[e.jersey?'credited':'unassigned']++;
  const match=g.scoreAdjustments.find(a=>a.id===e.scoreAdjustmentId&&a.side===e.side&&a.delta===1&&a.period===e.period);
  if(!match||technical.has(match.id))side.unexplained++;
  else technical.add(match.id);
 }
 for(const a of g.scoreAdjustments)if(!technical.has(a.id))result[a.side].adjustment+=a.delta;
 return result;
}

// Only a terminal miss can be skipped. Earlier free throws are never rebounds.
export function boardQueue(g){
 return g.possessions.filter(p=>!p.voided&&!p.turnover&&!p.forcedTurnover&&
  /^(miss[23]|ftMiss)$/.test(p.playEvents.at(-1)?.type)&&!p.playEvents.at(-1).rebound).reverse();
}
export function boardContinuation(g,p){
 const next=g.possessions.slice(g.possessions.indexOf(p)+1).find(x=>!x.voided);
 if(!next){
  const changedFive=p.lineup&&JSON.stringify(p.lineup)!==JSON.stringify(g.lineup);
  const gap=(g.trackingGaps||[]).some(x=>!x.resolved&&x.boundarySequence>=p.sequence);
  return !changedFive&&!gap&&g.status==='live'&&p.period===g.period?'live':'closed';
 }
 if(next.period!==p.period||next.teamSide!==p.teamSide)return 'closed';
 if(hasFreeThrows(p)||JSON.stringify(p.lineup||[])!==JSON.stringify(next.lineup||[])||
  (g.trackingGaps||[]).some(x=>!x.resolved&&x.boundarySequence>=p.sequence&&x.boundarySequence<next.sequence))return 'closed';
 return 'join';
}
export function reviewBoard(g,pid,result,revision){
 editable(g);
 const p=boardQueue(g).find(x=>x.possessionId===pid);
 if(!p||g.revision!==revision||!['offensive','defensive','change','retain'].includes(result))throw Error('This miss changed. Reopen rebound review.');
 const keep=result==='offensive'||result==='retain',continuation=boardContinuation(g,p);
 const copy=clone(p);
 copy.playEvents.at(-1).rebound=['retain','change'].includes(result)?'dead':result;
 if(result==='offensive'){
  copy.offensiveRebounds++;
  copy.playEvents.push(credited('offensiveRebound','',p.teamSide));
 }
 const d=g.draft;
 if(keep&&continuation!=='closed'){
  const resume=continuation==='live';
  const target=resume?d:g.possessions.slice(g.possessions.indexOf(p)+1).find(x=>!x.voided);
  if(resume&&(d.playEvents.length||d.situations?.length||d.transition||d.rightHandDrive||d.paintTouch||d.jersey||hasFreeThrows(d)||g.pendingCredit||g.pendingShotCredit))
   throw Error('Finish the current play first, then review this miss.');
  const n=copy.playEvents.length;
  const combined={...target,teamSide:p.teamSide,playEvents:[...copy.playEvents,...target.playEvents],
   offensiveRebounds:copy.offensiveRebounds+target.offensiveRebounds,
   transition:p.transition||target.transition,paintTouch:p.paintTouch||target.paintTouch,rightHandDrive:p.rightHandDrive||target.rightHandDrive,
   situations:[...new Set([...(p.situations||[]),...(target.situations||[])])],
   ftCreditAsked:[...(p.ftCreditAsked||[]),...(target.ftCreditAsked||[]).map(i=>i+n)],
   extraCredits:{...p.extraCredits}};
  for(const [key,v] of Object.entries(target.extraCredits||{})){
   const [kind,i]=key.split('-');
   combined.extraCredits[kind==='steal'?key:kind+'-'+(n+Number(i))]=v;
  }
  if(combined.playEvents.length>(resume?98:100)||combined.offensiveRebounds>10||combined.situations.length>20)throw Error('Too many events to combine these plays.');
  if(resume){
   g.draft=combined;g.draftHistory=[];
  }else{
   correctPossession(g,target.possessionId,combined,'Joined missed shot to continuation');
   for(const key of ['extraCredits','ftCreditAsked','situations'])target[key]=combined[key];
   g.corrections.at(-1).after=clone(target);
  }
  g.corrections.push({id:id('EDIT-'),possessionId:pid,kind:'void',reason:'Rebound review · continued possession',at:new Date().toISOString(),before:clone(p)});
  p.voided=true;
  return;
 }
 correctPossession(g,pid,copy,'Rebound review');
 // A historical correction never changes which team has the ball now.
 if(!keep&&continuation==='live'&&!d.playEvents.length&&!d.situations?.length&&!d.transition&&!d.rightHandDrive&&!d.paintTouch&&!d.jersey&&!hasFreeThrows(d))
  d.teamSide=p.teamSide==='offense'?'defense':'offense';
}

export function recordSteal(g,jersey,revision){
 live(g);
 const d=g.draft;
 if(g.revision!==revision||d.teamSide!=='defense'||hasFreeThrows(d)||g.pendingCredit||g.pendingShotCredit)
  throw Error('Check which team has the ball before recording a steal.');
 if(typeof jersey!=='string'||!/^\d{1,3}$/.test(jersey))throw Error('Enter a jersey number of 1–3 digits.');
 finishPossession(g,0,true,d.id,null,{ball:'Live'});
 const p=g.possessions.at(-1);
 p.extraCredits={...p.extraCredits,'steal-0':jersey};
 g.pendingCredit=null;
 g.draft.teamSide='offense';
 return true;
}

// A jersey tap can only fill the latest open slot. Rebounds take priority.
export function quickPlayerSlot(g){
 if(g.status!=='live'||g.pendingCredit||g.pendingShotCredit||g.transferLocked)return;
 const d=g.draft,during=d.playEvents.length>0;
 const p=during?d:g.possessions.at(-1);
 if(!p||p.voided||p.teamSide!=='offense'||(!during&&p.period!==g.period))return;
 const five=during?g.lineup:p.lineup;
 if(five?.length!==5)return;
 const id=during?d.id:p.possessionId;
 if(!during&&p.turnover){
  if(!p.playEvents.some(e=>e.type==='turnoverCommitted'&&e.jersey))return {id,five,label:'Our turnover',turnover:true};
  return;
 }
 const index=p.playEvents.length-(p.playEvents.at(-1)?.type==='offensiveRebound'?2:1);
 const shot=p.playEvents[index];
 if(!shot||shot.jersey||!/^(made|miss)[23]$/.test(shot.type))return;
 const assist=p.extraCredits?.['assist-'+index];
 return {id,index,during,five:five.filter(j=>j!==assist),label:(shot.type.startsWith('made')?'Made ':'Missed ')+shot.type.at(-1)};
}

export function creditQuickPlayer(g,id,revision,jersey){
 live(g);
 const slot=quickPlayerSlot(g);
 if(!slot||slot.id!==id||g.revision!==revision||!slot.five.includes(jersey))
  throw Error('Check the last play and choose a player on the floor.');
 if(slot.turnover){
  g.pendingCredit=id;
  C.apply(g,id,jersey);
 }else if(slot.during){
  const shot=g.draft.playEvents[slot.index];
  shot.jersey=jersey;
  for(const prior of g.draftHistory){
   const e=prior.playEvents[slot.index];
   if(prior.id===id&&e?.type===shot.type)e.jersey=jersey;
  }
 }else assignMissingScorer(g,{kind:'possession',id,index:slot.index},jersey);
}
