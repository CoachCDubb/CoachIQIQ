/** File-based bridge for the separate offline GameDay app. No public write endpoint. */
const OFFLINE_GAMEDAY_URL = "https://coachcdubb.github.io/CoachIQIQ/";
function exportCoachIQOfflineTeams(includeRosters){
  requireStaffCapability_("run_sessions");const settings=getCoachIQSettings(),teams=(settings.teams||[]).filter(function(team){try{requireLiveGameTeamAccess_(team);return true;}catch(error){return false;}});
  if(!teams.length)throw new Error("No accessible teams are configured in CoachIQ settings.");
  const rosters=[];
  if(includeRosters===true){
    const rows=filterPlayersForCurrentStaff_(getPlayers());
    teams.forEach(function(team){
      const players=[],seen=new Set();
      let skipped=0;
      rows.filter(function(row){return row[5]===team&&row[7]!=="Archived";}).forEach(function(row){
        const jersey=String(row[3]==null?"":row[3]).trim().replace(/^#/,"");
        const name=[row[1],row[2]].filter(Boolean).join(" ").replace(/\s+/g," ").trim();
        if(!name||!/^\d{1,3}$/.test(jersey)||seen.has(jersey)||players.length>=20)
          {skipped++;return;}
        seen.add(jersey);
        players.push({jersey:jersey,name:name});
      });
      rosters.push({team:team,players:players,skipped:skipped});
    });
  }
  return{rosters:rosters,format:"coachiq-team-link",schema:1,teams:teams,season:getCoachIQCurrentSeason_(),schoolName:String(settings.schoolName||""),exportedAt:new Date().toISOString()};
}
function exportCoachIQOfflinePreparation(gameId){
  requireStaffCapability_("run_sessions");const record=requireLiveReviewGame_(gameId),tracker=getLiveGameTracker(gameId);
  if(String(record.game.Status)==="Completed"||(tracker.recordedPossessionIds||[]).length||(tracker.recordedEventIds||[]).length)throw new Error("Create a fresh, unused game setup before downloading a GameDay preparation file. Existing game records will not be copied or overwritten.");
  const mode=parseLiveGameObject_(record.game["Tracker Mode"],{});let scouting=null;if(mode.scoutingSnapshotId){scouting=readGameReportSnapshot_(gameId,"scouting",mode.scoutingSnapshotId);if(!scouting)throw new Error("The linked scouting snapshot is unavailable.");}
  return{format:"coachiq-offline-preparation",schema:1,preparationId:"PREP-"+Utilities.getUuid(),exportedAt:new Date().toISOString(),team:tracker.game.team,opponent:tracker.game.opponent,gameDate:tracker.game.gameDate,gameFormat:tracker.game.format,periodLength:tracker.game.periodLength,ourRoster:(tracker.players||[]).filter(function(p){return /^\d{1,3}$/.test(String(p.jersey));}).map(function(p){return{jersey:String(p.jersey),name:[p.firstName,p.lastName].filter(Boolean).join(" ")};}),opponentRoster:(tracker.opponentRoster||[]).filter(function(p){return /^\d{1,3}$/.test(String(p.jersey));}).map(function(p){return{jersey:String(p.jersey),name:String(p.name||"")};}),objectives:exportOfflineObjectives_(tracker),focus:tracker.possessionFocus,focusBySide:tracker.possessionFocusBySide,scouting:scouting,scoutingWatchlist:tracker.scoutingWatchlist||[],season:getCoachIQCurrentSeason_()};
}
function cleanOfflineGameResult_(input){
  if(!input||input.format!=="coachiq-offline-game"||input.schema!==1||input.status!=="completed"||input.transferLocked!==true)throw new Error("Choose a finished, exported-and-locked CoachIQ GameDay result file.");
  if(!/^OFFGAME-[a-f0-9-]{36}$/i.test(String(input.id))||!/^OFFIMPORT-[a-f0-9-]{36}$/i.test(String(input.importId)))throw new Error("Invalid offline game identifiers.");
  const team=String(input.team||"").trim(),opponent=String(input.opponent||"").trim().slice(0,80),settings=getCoachIQSettings();requireLiveGameTeamAccess_(team);if((settings.teams||[]).indexOf(team)<0)throw new Error("The file's team is not in CoachIQ settings. Match the team name before importing.");
  if(input.season&&String(input.season)!==String(getCoachIQCurrentSeason_()))throw new Error("This result belongs to a different season. Select the matching season before importing.");
  const date=String(input.gameDate||"");if(!opponent||!/^\d{4}-\d{2}-\d{2}$/.test(date)||isNaN(new Date(date+"T12:00:00Z").getTime())||new Date(date+"T12:00:00Z").toISOString().slice(0,10)!==date)throw new Error("The game needs a valid opponent and game date.");
  const period=Number(input.period);if(!Number.isInteger(period)||period<1||period>20)throw new Error("Invalid final period.");
  const score=input.finalScore||{};if(!Number.isInteger(score.our)||!Number.isInteger(score.opponent)||score.our<0||score.opponent<0||score.our>999||score.opponent>999||score.our===score.opponent)throw new Error("Confirm valid final scores with a winner.");
  if(!Array.isArray(input.possessions)||input.possessions.length>2000)throw new Error("Unsupported possession history.");
  const ids=Object.create(null),possessions=input.possessions.map(function(p,index){if(!/^LAP-[a-f0-9-]{36}$/i.test(String(p.possessionId))||ids[p.possessionId])throw new Error("Invalid or duplicate possession ID.");ids[p.possessionId]=true;const clean=cleanLiveAnalyticsPossession_(p,period);if(clean.period>period)throw new Error("A possession has a period after the final period.");if(isNaN(new Date(p.timestamp).getTime()))throw new Error("Invalid possession timestamp.");return Object.assign(clean,{sequence:index+1,timestamp:new Date(p.timestamp).toISOString(),voided:p.voided===true});});
  const cleanRoster=function(rows){if(!Array.isArray(rows)||rows.length>20)throw new Error("Up to twenty players per roster are supported.");const seen={};return rows.map(function(p,i){const jersey=String(p.jersey||"").trim(),name=String(p.name||"").trim().slice(0,80);if(!/^\d{1,3}$/.test(jersey)||!name||seen[jersey])throw new Error("Invalid or duplicate roster jersey.");seen[jersey]=true;return{id:"GUEST-OFF-"+(i+1),jersey:jersey,name:name};});};
  const ours=cleanRoster(input.ourRoster||[]),opponentRoster=cleanRoster(input.opponentRoster||[]),markers=input.markers||[];if(!Array.isArray(markers)||markers.length>20)throw new Error("Up to twenty tactical markers are supported.");
  const markerIds={};const cleanedMarkers=markers.map(function(m){const boundary=Number(m.boundarySequence);if(!/^TACTIC-[a-f0-9-]{36}$/i.test(String(m.adjustmentId))||markerIds[m.adjustmentId]||!Number.isInteger(boundary)||boundary<0||boundary>possessions.length||["offense","defense","both"].indexOf(m.side)<0||!String(m.label||"").trim())throw new Error("Invalid tactical marker.");markerIds[m.adjustmentId]=true;return{kind:"tactical",adjustmentId:String(m.adjustmentId),label:String(m.label).trim().slice(0,80),side:m.side,boundarySequence:boundary,period:Math.max(1,Math.min(period,Number(m.period)||1)),changedAt:String(m.changedAt||"").slice(0,80),changedBy:"Imported from offline GameDay"};});
  if(cleanedMarkers.some(function(m,i){return i>0&&m.boundarySequence<cleanedMarkers[i-1].boundarySequence;}))throw new Error("Adjustment markers are out of order.");
  const adjustments=input.scoreAdjustments||[];if(!Array.isArray(adjustments)||adjustments.length>200)throw new Error("Unsupported score-adjustment history.");const scoreIds={};const scoreAdjustments=adjustments.map(function(a){if(!/^SCORE-[a-f0-9-]{36}$/i.test(String(a.id))||scoreIds[a.id]||["our","opponent"].indexOf(a.side)<0||!Number.isInteger(a.delta)||!a.delta||Math.abs(a.delta)>10||!String(a.reason||"").trim())throw new Error("Invalid score-only adjustment.");scoreIds[a.id]=true;return{id:String(a.id),side:a.side,delta:a.delta,reason:String(a.reason).trim().slice(0,120),period:Math.max(1,Math.min(period,Number(a.period)||1))};});
  let scouting=null;if(input.scouting){const s=input.scouting;scouting={reportId:String(s.reportId||"SCOUT-OFFLINE-"+input.id).slice(0,80),team:team,opponent:opponent,gameDate:date,status:"Ready",identity:String(s.identity||"").slice(0,1200),keysToVictory:String(s.keysToVictory||"").slice(0,1200),sections:cleanScoutingSections_(s.sections||[]),capturedAt:String(s.capturedAt||s.updatedAt||input.createdAt||"").slice(0,80)};}
  if(isNaN(new Date(input.completedAt).getTime()))throw new Error("Invalid completion timestamp.");
  const periodLength=Number(input.periodLength);if(!Number.isInteger(periodLength)||periodLength<1||periodLength>60)throw new Error("Invalid period length.");
  const corrections=input.corrections||[];if(!Array.isArray(corrections)||corrections.length>2000||JSON.stringify(corrections).length>2000000)throw new Error("Unsupported offline correction history.");
  const result={id:String(input.id),importId:String(input.importId),team:team,opponent:opponent,gameDate:date,gameFormat:input.gameFormat==="Halves"?"Halves":"Quarters",periodLength:periodLength,period:period,finalScore:{our:score.our,opponent:score.opponent},completedAt:new Date(input.completedAt).toISOString(),ourRoster:ours,opponentRoster:opponentRoster,focus:cleanLivePossessionFocus_(input.focus),possessions:possessions,markers:cleanedMarkers,scoreAdjustments:scoreAdjustments,scouting:scouting,corrections:corrections};
  const trackingGaps=cleanOfflineTrackingGaps_(input.trackingGaps,period,possessions.length);if(trackingGaps.length)result.trackingGaps=trackingGaps;
  const technicalFreeThrows=cleanOfflineTechnicalFreeThrows_(input.technicalFreeThrows,scoreAdjustments,period,possessions.length);if(technicalFreeThrows.length)result.technicalFreeThrows=technicalFreeThrows;
  if(input.objectives!=null||input.objectiveEvents!=null){const objectives=cleanOfflineObjectives_(input.objectives),objectiveEvents=cleanOfflineObjectiveEvents_(input.objectiveEvents,objectives,period,possessions.length);if(objectives.length||objectiveEvents.length){result.objectives=objectives;result.objectiveEvents=objectiveEvents;}}
  if(input.focusBySide!=null)result.focusBySide=cleanLivePossessionFocusBySide_(input.focusBySide,input.focus);return result;
}
function offlineResultHash_(value){return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,JSON.stringify(value)));}
function importCoachIQOfflineResult(input){
  requireStaffCapability_("run_sessions");if(JSON.stringify(input||{}).length>8000000)throw new Error("The result file exceeds the 8 MB limit.");initializeLiveGameSheets_();const data=cleanOfflineGameResult_(input),hash=offlineResultHash_(data),lock=LockService.getScriptLock();lock.waitLock(10000);
  data.objectives=data.objectives||[];data.objectiveEvents=data.objectiveEvents||[];
  try{requireLiveGameTeamAccess_(data.team);const sheet=SpreadsheetApp.getActive().getSheetByName(LIVE_GAMES_SHEET),all=sheet.getDataRange().getValues(),headers=all[0],cols=liveGameHeaderMap_(headers);let existing=all.slice(1).findIndex(function(row){return String(row[cols["Game ID"]])===data.id;}),rowNumber=existing<0?0:existing+2,mode;
    if(rowNumber){const row=all[rowNumber-1];mode=parseLiveGameObject_(row[cols["Tracker Mode"]],{});if(mode.offlineImportId!==data.importId||mode.offlinePayloadHash!==hash||String(row[cols.Team])!==data.team)throw new Error("This offline game ID already exists with different data. Nothing was overwritten; review the existing import.");if(String(row[cols.Status])==="Completed")return{gameId:data.id,alreadyImported:true,message:"This exact result was already imported. No duplicate game was created."};if(String(row[cols.Status])!=="Offline Importing")throw new Error("The staged import has changed. Review it before retrying.");}
    else{const row=Array(headers.length).fill(""),put=function(name,value){row[cols[name]]=value;};mode={analytics:true,objectives:data.objectives.some(function(o){return o.active!==false;}),focus:data.focus,focusBySide:data.focusBySide,watchlist:data.scouting?scoutingWatchlistFromSections_(data.scouting.sections):[],offlineImportId:data.importId,offlinePayloadHash:hash,scoutingSourceMode:"offline"};
      put("Game ID",data.id);put("Game Date",data.gameDate);put("Team",safeLiveGameValue_(data.team));put("Opponent",safeLiveGameValue_(data.opponent));put("Location","Neutral");put("Game Format",data.gameFormat);put("Period Length",data.periodLength);put("Status","Offline Importing");put("Current Period",data.period);put("Our Score",0);put("Opponent Score",0);put("Roster Player IDs",JSON.stringify(data.ourRoster.map(function(p){return p.id;})));put("Selected Stats","[]");put("Custom Stat Definitions","[]");put("Tracking Plan",JSON.stringify(offlineObjectivePlanForImport_(data)));put("Active Tracking Plan",JSON.stringify(offlineObjectivePlanForImport_(data)));put("Plan Adjustments",JSON.stringify(data.markers));put("Sport","Basketball");put("Game Type","Official Game");put("Guest Roster",JSON.stringify(data.ourRoster));put("Opponent Roster",JSON.stringify(data.opponentRoster));put("Created By",Session.getActiveUser().getEmail()||"");put("Created At",new Date());put("Updated At",new Date());put("Tracker Mode",JSON.stringify(mode));setCoachIQSeasonOnRow_(headers,row,getCoachIQCurrentSeason_());sheet.appendRow(row);rowNumber=sheet.getLastRow();}
    if(data.scouting&&!mode.scoutingSnapshotId){mode.scoutingReportId=data.scouting.reportId;mode.scoutingSnapshotId=writeGameReportSnapshot_(data.id,"scouting",data.scouting);sheet.getRange(rowNumber,cols["Tracker Mode"]+1).setValue(JSON.stringify(mode));}
    const analyticsSheet=initializeLiveAnalyticsSheet_(),rows=analyticsSheet.getLastRow()>1?analyticsSheet.getRange(2,1,analyticsSheet.getLastRow()-1,LIVE_ANALYTICS_HEADERS.length).getValues():[],known=Object.create(null);rows.forEach(function(row){known[String(row[0])]=row;});
    rows.filter(function(row){return String(row[1])===data.id;}).forEach(function(row){if(!data.possessions.some(function(p){return p.possessionId===String(row[0]);}))throw new Error("The staged import contains unexpected possessions. Nothing was overwritten.");});
    const newRows=[];data.possessions.forEach(function(p){const before=known[p.possessionId];if(before){if(String(before[1])!==data.id||Number(before[2])!==p.sequence||JSON.stringify(cleanLiveAnalyticsPossession_(liveAnalyticsPossessionFromRow_(before),p.period))!==JSON.stringify(cleanLiveAnalyticsPossession_(p,p.period))||(before[14]===true)!==p.voided)throw new Error("An imported possession conflicts with existing data. The staged import needs review.");return;}newRows.push([p.possessionId,data.id,p.sequence,new Date(p.timestamp),p.period,p.teamSide,p.points,p.transition,p.paintTouch,p.rightHandDrive,p.turnover,p.forcedTurnover,p.offensiveRebounds,Session.getActiveUser().getEmail()||"",p.voided,"Offline GameDay",JSON.stringify(p.playEvents),JSON.stringify(p.trackedTags)]);});if(newRows.length)analyticsSheet.getRange(analyticsSheet.getLastRow()+1,1,newRows.length,LIVE_ANALYTICS_HEADERS.length).setValues(newRows);
    const eventSheet=SpreadsheetApp.getActive().getSheetByName(LIVE_GAME_EVENTS_SHEET),events=eventSheet.getLastRow()>1?eventSheet.getRange(2,1,eventSheet.getLastRow()-1,LIVE_GAME_EVENT_HEADERS.length).getValues():[],eventIds={};events.forEach(function(e){eventIds[String(e[0])]=e;});const objectiveImportRows=offlineObjectiveImportRows_(data),allowedEvents=Object.create(null);data.scoreAdjustments.forEach(function(a){allowedEvents["CEVT-"+a.id.slice(6)]=true;});objectiveImportRows.forEach(function(row){allowedEvents[row[0]]=true;});events.forEach(function(row){if(String(row[1])===data.id&&!allowedEvents[String(row[0])])throw new Error("The staged import contains unexpected objective or score events. Review it before retrying.");});const newEvents=[];data.scoreAdjustments.forEach(function(a,index){const eventId="CEVT-"+a.id.slice(6),previous=eventIds[eventId];if(previous){if(String(previous[1])!==data.id||Number(previous[9])!==a.delta||String(previous[6])!==(a.side==="our"?"Us":"Opponent")||String(previous[8])!==LIVE_GAME_SCORE_ADJUSTMENT_EVENT||Number(previous[4])!==a.period)throw new Error("A score adjustment conflicts with existing data.");return;}newEvents.push([eventId,data.id,index+1,new Date(),a.period,"",a.side==="our"?"Us":"Opponent","",LIVE_GAME_SCORE_ADJUSTMENT_EVENT,a.delta,Session.getActiveUser().getEmail()||"",false,new Date()]);});objectiveImportRows.forEach(function(row){row[2]+=data.scoreAdjustments.length;const prior=eventIds[row[0]];if(prior){if(String(prior[1])!==data.id||String(prior[8])!==row[8]||String(prior[6])!==row[6]||Number(prior[9])!==row[9]||Number(prior[4])!==row[4]||Number(prior[2])!==row[2])throw new Error("Imported objective totals conflict with existing events.");}else newEvents.push(row);});if(newEvents.length)eventSheet.getRange(eventSheet.getLastRow()+1,1,newEvents.length,LIVE_GAME_EVENT_HEADERS.length).setValues(newEvents);
    const tracker=getLiveGameTracker(data.id);if(data.trackingGaps)tracker.analytics=buildLiveAnalyticsSummary_(offlineGapLog_(data.possessions,data.trackingGaps),data.period);const report=addLiveReviewToReport_(offlineObjectiveFinalReport_(data,buildOptionalTrackerPostgameReport_(tracker)),tracker);report.headline="Game Complete";report.game=Object.assign({},tracker.game,{status:"Completed"});report.analytics=tracker.analytics;report.possessionFocus=data.focus;report.period=data.period;report.finalScore=data.finalScore;report.gameResult=data.finalScore.our>data.finalScore.opponent?"Win":"Loss";report.completedAt=data.completedAt;report.scoutingWatchlist=buildLiveNextAdjustment_(tracker.analytics,tracker.scoutingWatchlist||[],[],[]).watchlist;addLiveReviewToReport_(report,tracker);
    if(data.trackingGaps){report.analytics=buildLiveAnalyticsSummary_(offlineGapLog_(data.possessions,data.trackingGaps),data.period);report.gameReview=buildLiveReviewInsights_(offlineGapLog_(data.possessions,data.trackingGaps),data.markers);}
    report.trackingQuality=offlineTrackingQuality_(data.possessions,data.technicalFreeThrows,data.trackingGaps);report.trackingGaps=data.trackingGaps||[];
    if(data.technicalFreeThrows){report.technicalFreeThrows=data.technicalFreeThrows;report.technicalFreeThrowTotals=addOfflineTechnicalTotals_(report.analytics,data.technicalFreeThrows);}
    if(!mode.offlineArchiveId){mode.offlineArchiveId=writeGameReportSnapshot_(data.id,"offline-original",data);sheet.getRange(rowNumber,cols["Tracker Mode"]+1).setValue(JSON.stringify(mode));}const stored=compactStoredPostgameReport_(report,data.id);sheet.getRange(rowNumber,cols["Final Report"]+1).setValue(JSON.stringify(stored));sheet.getRange(rowNumber,cols["Our Score"]+1).setValue(data.finalScore.our);sheet.getRange(rowNumber,cols["Opponent Score"]+1).setValue(data.finalScore.opponent);sheet.getRange(rowNumber,cols["Game Result"]+1).setValue(report.gameResult);sheet.getRange(rowNumber,cols["Completed At"]+1).setValue(new Date(data.completedAt));sheet.getRange(rowNumber,cols["Updated At"]+1).setValue(new Date());sheet.getRange(rowNumber,cols.Status+1).setValue("Completed");
    return{gameId:data.id,alreadyImported:false,message:"Offline result imported as a completed game. Your original game setup and existing games were not overwritten."};
  }finally{lock.releaseLock();}
}

/** Pure objective helpers shared with the offline build. */
function cleanOfflineObjectives_(input) {
  if(input==null)return [];
  if(!Array.isArray(input)||input.length>12)throw new Error("Choose up to twelve game-plan objectives.");
  const seen=Object.create(null),metrics=["points","offensive_rebounds","paint_touches","transition_points","turnovers","deflections","fouls","custom"];
  return input.map(function(raw,index){
    if(!raw||typeof raw!=="object")throw new Error("Invalid objective.");
    const id=String(raw.id||""),label=String(raw.label||"").trim(),goalType=raw.goalType||"track",unit=raw.unit||"count",subject=goalType==="comparison"?"both_teams":raw.subject||"our_team",target=Number(raw.target||0);
    const key=String(raw.categoryKey||raw.metric||label).toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_+|_+$/g,""),metric=raw.metric||(key==="featured_player_points"?"points":metrics.indexOf(key)>=0?key:"custom");
    if(!/^objective_[a-z0-9_]{1,75}$/.test(id)||seen[id]||!label||label.length>60||/[\x00-\x1f]/.test(label))throw new Error("Every objective needs a unique ID and a name of up to 60 characters.");
    if(metrics.indexOf(metric)<0||["track","minimum","maximum","comparison"].indexOf(goalType)<0||["our_team","opponent_team","our_player","opponent_player","both_teams"].indexOf(subject)<0||["count","points","percentage"].indexOf(unit)<0||!Number.isFinite(target)||target<0||target>(unit==="percentage"?100:9999))throw new Error("Choose a valid metric, goal, subject and target.");
    const jersey=String(raw.jersey||"").trim();if(subject.indexOf("_player")>0&&!/^\d{1,3}$/.test(jersey))throw new Error(label+" needs a player jersey number.");
    seen[id]=true;return{id:id,label:label,metric:metric,categoryKey:key||"custom",goalType:goalType,subject:subject,target:target,direction:raw.direction==="lower"?"lower":"higher",unit:unit,jersey:jersey,playerLabel:String(raw.playerLabel||"").slice(0,100),playerId:String(raw.playerId||"").slice(0,100),active:raw.active!==false,order:index};
  });
}
function offlineObjectiveAutomatic_(o){return o.unit!=="percentage"&&(["points","offensive_rebounds","paint_touches","deflections"].indexOf(o.metric)>=0||(["transition_points","turnovers"].indexOf(o.metric)>=0&&o.subject.indexOf("_player")<0));}
function cleanOfflineObjectiveEvents_(input,objectives,period,boundary){
 if(input==null)return [];if(!Array.isArray(input)||input.length>2000)throw new Error("Up to 2,000 manual objective taps are supported.");
 const ids=Object.create(null);return input.map(function(e){
  const o=objectives.find(function(o){return o.id===e.objectiveId;});
  if(!o||offlineObjectiveAutomatic_(o)||!/^OBJEV-[a-f0-9-]{36}$/i.test(String(e.id))||ids[e.id]||!Number.isInteger(e.period)||e.period<1||e.period>period||!Number.isInteger(e.boundarySequence)||e.boundarySequence<0||e.boundarySequence>boundary||["our","opponent"].indexOf(e.side)<0||!Number.isInteger(e.amount)||e.amount<1||e.amount>3||isNaN(new Date(e.at).getTime()))throw new Error("Invalid manual objective tap.");
  if((o.subject.indexOf("our_")===0&&e.side!=="our")||(o.subject.indexOf("opponent_")===0&&e.side!=="opponent"))throw new Error("Objective tap has the wrong team.");
  if(o.unit==="percentage"?(["made","miss"].indexOf(e.kind)<0||e.amount!==1):e.kind!=="count")throw new Error("Invalid objective tap unit.");
  ids[e.id]=true;return{id:String(e.id),objectiveId:o.id,period:e.period,boundarySequence:e.boundarySequence,side:e.side,amount:e.amount,kind:e.kind,at:new Date(e.at).toISOString(),voided:e.voided===true};
 });
}
function buildOfflineObjectiveRows_(objectives,events,possessions,period,technicalFreeThrows,trackingGaps){
 const log=(possessions||[]).filter(function(p){return !p.voided;}),a=buildLiveAnalyticsSummary_(log,period||1),fields={points:"points",offensive_rebounds:"offensiveRebounds",paint_touches:"paintTouches",transition_points:"transitionPoints"};
 const technical=addOfflineTechnicalTotals_(a,technicalFreeThrows),quality=offlineTrackingQuality_(possessions,technicalFreeThrows,trackingGaps);
 return objectives.filter(function(o){return o.active!==false;}).map(function(o){
  const total={our:0,opponent:0,ourMade:0,ourAttempts:0,opponentMade:0,opponentAttempts:0},automatic=offlineObjectiveAutomatic_(o);
  if(automatic){
   if(o.subject.indexOf("_player")>0){const side=o.subject==="our_player"?"us":"opponent",player=(a.playerTotals||[]).find(function(p){return p.jersey===o.jersey&&p.playerSide===side;});total[side==="us"?"our":"opponent"]=player?Number(player[fields[o.metric]||"deflections"]||0):0;}
   else if(o.metric==="deflections"){log.forEach(function(p){(p.playEvents||[]).forEach(function(e){if(e.type==="deflection")total[p.teamSide==="defense"?"our":"opponent"]++;});});}
   else if(o.metric==="turnovers"){total.our=a.offense.turnovers;total.opponent=a.defense.forcedTurnovers;}
   else{total.our=Number(a.offense[fields[o.metric]]||0);total.opponent=Number(a.defense[fields[o.metric]]||0);if(o.metric==="points"){total.our+=technical.our.made;total.opponent+=technical.opponent.made;}}
  }else events.filter(function(e){return e.objectiveId===o.id&&!e.voided;}).forEach(function(e){if(o.unit==="percentage"){total[e.side+"Attempts"]++;if(e.kind==="made")total[e.side+"Made"]++;}else total[e.side]+=e.amount;});
  if(o.unit==="percentage")["our","opponent"].forEach(function(side){total[side]=total[side+"Attempts"]?Math.round(total[side+"Made"]/total[side+"Attempts"]*1000)/10:0;});
  const side=o.subject.indexOf("opponent_")===0?"opponent":"our",value=total[side],margin=o.direction==="lower"?total.opponent-total.our:total.our-total.opponent;
  const measured=o.unit!=="percentage"||(o.goalType==="comparison"?total.ourAttempts>0&&total.opponentAttempts>0:total[side+"Attempts"]>0);
  const met=o.goalType==="comparison"?margin>=o.target:o.goalType==="minimum"?value>=o.target:o.goalType==="maximum"?value<=o.target:null;
  const incomplete=automatic&&(quality.gaps>0||(o.metric==="points"&&o.subject.indexOf("_player")>0&&quality[side].points>0));
  return Object.assign({},o,total,{incomplete:incomplete,creditMissingPoints:quality[side].points,automatic:automatic,value:value,margin:margin,measured:measured,status:incomplete?"Incomplete tracking":!measured?"No attempts":o.goalType==="track"?"Tracking":met?"On target":"Needs attention"});
 });
}
function exportOfflineObjectives_(tracker){
 const rows=(tracker.game.objectivesEnabled===false?[]:tracker.objectives||[]).map(function(o){const row=Object.assign({},o);if(String(o.subject).indexOf("_player")>0){const roster=o.subject==="our_player"?tracker.players||[]:tracker.opponentRoster||[],player=roster.find(function(p){return String(p.id)===String(o.playerId);});row.jersey=String(player?player.jersey:o.jersey||"");if(!/^\d{1,3}$/.test(row.jersey))throw new Error(o.label+" needs a numbered player in tonight’s roster before exporting to GameDay.");}return row;});return cleanOfflineObjectives_(rows);
}
function offlineObjectivePlanForImport_(data){
 return data.objectives.map(function(o){const roster=o.subject==="our_player"?data.ourRoster:data.opponentRoster,p=roster.find(function(p){return p.jersey===o.jersey;});return Object.assign({},o,{playerId:o.subject.indexOf("_player")>0?(p?p.id:"OFFLINE-"+o.jersey):"",playerLabel:o.playerLabel||(o.jersey?"#"+o.jersey:""),categoryKey:o.categoryKey});});
}
function offlineObjectiveImportRows_(data){
 const totals=buildOfflineObjectiveRows_(data.objectives,data.objectiveEvents,data.possessions,data.period,data.technicalFreeThrows,data.trackingGaps),rows=[];
 totals.forEach(function(o,index){["our","opponent"].forEach(function(side){if((o.subject.indexOf("our_")===0&&side!=="our")||(o.subject.indexOf("opponent_")===0&&side!=="opponent"))return;
  const add=function(kind,value){if(!value)return;const eventId="CEVT-OBJ-"+data.id.slice(8)+"-"+index+"-"+side+"-"+kind;rows.push([eventId,data.id,rows.length+1,new Date(data.completedAt),data.period,"",(side==="our"?"Us":"Opponent")+(kind==="made"?" Made":kind==="miss"?" Miss":""),"",o.id,value,"Imported from offline GameDay",false,new Date(data.completedAt)]);};
  if(o.unit==="percentage"){add("made",o[side+"Made"]);add("miss",o[side+"Attempts"]-o[side+"Made"]);}else add("count",o[side]);
 });});return rows;
}

/** Final goals use the actual target, never an in-game pace projection. */
function offlineObjectiveFinalReport_(data,report){
 const rows=buildOfflineObjectiveRows_(data.objectives,data.objectiveEvents,data.possessions,data.period,data.technicalFreeThrows,data.trackingGaps);
 report.objectives=rows.map(function(o){
  const suffix=o.unit==="percentage"?"%":"",who=o.subject==="both_teams"?"Us vs. opponent":o.subject.indexOf("opponent")===0?"Opponent":"Our team",player=o.subject.indexOf("_player")>0?" #"+o.jersey:"",actual=!o.measured?"no attempts":o.goalType==="comparison"?o.our+suffix+" vs. "+o.opponent+suffix:o.value+suffix,goal=o.goalType==="track"?"just tracking":o.goalType==="comparison"?"target margin "+o.target:o.goalType==="minimum"?"target at least "+o.target+suffix:"target at most "+o.target+suffix;
  return{id:o.id,label:o.label,categoryKey:o.categoryKey,status:o.incomplete?"untracked":!o.measured?"untracked":o.goalType==="track"?"tracking":o.status==="On target"?"winning":"behind",summary:who+player+" · "+o.label+": "+actual+" · "+goal+(o.incomplete?" · incomplete tracking/player credit":""),recommendation:o.incomplete?"Tracking or player credit is incomplete. Assign missing scorers and review gaps before judging this goal.":o.measured?"Review the recorded "+o.label.toLowerCase()+" results against the game-plan target.":"No attempts were recorded for this percentage objective.",our:o.our,opponent:o.opponent,value:o.value,target:o.target,margin:o.margin};
 });
 report.achieved=report.objectives.filter(function(o){return o.status==="winning";}).length;report.scored=report.objectives.filter(function(o){return o.status==="winning"||o.status==="behind";}).length;return report;
}

// Technical FTs are score-only dead-ball shots, never extra possessions.
function cleanOfflineTechnicalFreeThrows_(input,adjustments,period,boundary){
 if(input==null)return [];if(!Array.isArray(input)||input.length>200)throw new Error("Up to 200 technical FT attempts are supported.");const ids=Object.create(null),links=Object.create(null);
 return input.map(function(e){if(!e||!/^TECHFT-[a-f0-9-]{36}$/i.test(String(e.id))||ids[e.id]||["our","opponent"].indexOf(e.side)<0||typeof e.made!=="boolean"||!Number.isInteger(e.period)||e.period<1||e.period>period||!Number.isInteger(e.boundarySequence)||e.boundarySequence<0||e.boundarySequence>boundary||isNaN(new Date(e.at).getTime()))throw new Error("Invalid technical free throw.");const jersey=String(e.jersey||"");if(jersey&&!/^\d{1,3}$/.test(jersey))throw new Error("Invalid technical FT shooter.");const link=String(e.scoreAdjustmentId||""),adjustment=(adjustments||[]).find(function(a){return a.id===link;}),voided=e.voided===true;
 if(e.made){if(!/^SCORE-[a-f0-9-]{36}$/i.test(link)||links[link]||(!voided&&(!adjustment||adjustment.delta!==1||adjustment.side!==e.side||adjustment.period!==e.period))||(voided&&adjustment))throw new Error("Technical FT points must match their score adjustment.");links[link]=true;}else if(link)throw new Error("A missed technical FT cannot add score points.");ids[e.id]=true;return{id:String(e.id),side:e.side,made:e.made,jersey:jersey,period:e.period,boundarySequence:e.boundarySequence,at:new Date(e.at).toISOString(),scoreAdjustmentId:link,voided:voided};});
}
function addOfflineTechnicalTotals_(analytics,attempts){
 const totals={our:{made:0,attempted:0},opponent:{made:0,attempted:0}};
 (attempts||[]).filter(function(e){return !e.voided;}).forEach(function(e){totals[e.side].attempted++;if(e.made)totals[e.side].made++;if(!e.jersey)return;const side=e.side==="our"?"us":"opponent";let p=analytics.playerTotals.find(function(p){return p.jersey===e.jersey&&p.playerSide===side;});if(!p){p={jersey:e.jersey,playerSide:side,points:0,paintTouches:0,offensiveRebounds:0,deflections:0,freeThrowsMade:0,freeThrowsAttempted:0,turnovers:0,forcedTurnovers:0};analytics.playerTotals.push(p);}p.freeThrowsAttempted++;if(e.made){p.freeThrowsMade++;p.points++;}});return totals;
}

function cleanOfflineTrackingGaps_(input,period,boundary){
 if(input==null)return [];if(!Array.isArray(input)||input.length>100)throw new Error("Up to 100 tracking gaps are supported.");const ids=Object.create(null);return input.map(function(g){if(!g||!/^GAP-[a-f0-9-]{36}$/i.test(String(g.id))||ids[g.id]||!Number.isInteger(g.period)||g.period<1||g.period>period||!Number.isInteger(g.boundarySequence)||g.boundarySequence<0||g.boundarySequence>boundary||["offense","defense","both"].indexOf(g.side)<0||isNaN(new Date(g.at).getTime()))throw new Error("Invalid tracking gap.");ids[g.id]=true;const reason=String(g.reason||"").trim(),resolution=String(g.resolution||"").trim();if(!reason||reason.length>160||resolution.length>240||g.resolved===true&&!resolution)throw new Error("A tracking gap needs a description and resolved gaps need a resolution note.");return{id:String(g.id),period:g.period,boundarySequence:g.boundarySequence,side:g.side,reason:reason,at:new Date(g.at).toISOString(),resolved:g.resolved===true,resolution:resolution};});
}
function offlineGapLog_(possessions,gaps){
 const log=(possessions||[]).filter(function(p){return !p.voided;}),active=(gaps||[]).filter(function(g){return !g.resolved;});if(!active.length)return log;
 return log.map(function(p,i){return Object.assign({},p,{gapBefore:active.some(function(g){return g.boundarySequence<p.sequence&&(i===0||g.boundarySequence>=log[i-1].sequence);}),gapAfter:active.some(function(g){return g.boundarySequence>=p.sequence&&(i===log.length-1||g.boundarySequence<log[i+1].sequence);})});});
}
function offlineTrackingQuality_(possessions,technical,gaps){
 const sides={our:{points:0,totalPoints:0,unassignedFT:0},opponent:{points:0,totalPoints:0,unassignedFT:0}};
 (possessions||[]).filter(function(p){return !p.voided;}).forEach(function(p){const side=p.teamSide==="offense"?"our":"opponent",row=sides[side];row.totalPoints+=p.points;let credited=0;(p.playEvents||[]).forEach(function(e){const n=e.type==="ftMade"?1:/^made[123]$/.test(e.type)?Number(e.type.slice(-1)):0;if(e.jersey)credited+=n;if((e.type==="ftMade"||e.type==="ftMiss")&&!e.jersey)row.unassignedFT++;});row.points+=Math.max(0,p.points-credited);});
 (technical||[]).filter(function(e){return !e.voided;}).forEach(function(e){const row=sides[e.side];if(e.made){row.totalPoints++;if(!e.jersey)row.points++;}if(!e.jersey)row.unassignedFT++;});
 const active=(gaps||[]).filter(function(g){return !g.resolved;});return{gaps:active.length,lastGapBoundary:active.length?Math.max.apply(null,active.map(function(g){return g.boundarySequence;})):null,our:sides.our,opponent:sides.opponent};
}

/** Same staff and team policies as the file flow. No external app URLs or tokens. */
function openCoachIQGameDay(gameId,includeRosters){
  const access=requireStaffCapability_("run_sessions");
  const account=access.email||Session.getActiveUser().getEmail();
  if(!account)throw new Error("A signed-in staff email is required for integrated GameDay. Use the standalone iPad version instead.");
  if(!access.configured){
    const owner=SpreadsheetApp.getActive().getOwner();
    if(!owner||owner.getEmail().toLowerCase()!==account.toLowerCase())throw new Error("Ask the spreadsheet owner to configure staff profiles before opening integrated GameDay.");
  }
  const link=exportCoachIQOfflineTeams(includeRosters===true);
  const prep=gameId?exportCoachIQOfflinePreparation(String(gameId)):null;
  if(prep&&link.teams.indexOf(prep.team)<0)throw new Error("This team is no longer available.");
  const scope=[SpreadsheetApp.getActive().getId(),account.toLowerCase(),link.teams.slice().sort(),(access.positions||[]).slice().sort(),access.role||""];
  return {scope:offlineResultHash_(scope),link:link,prep:prep,
    bundle:HtmlService.createHtmlOutputFromFile("GameDayBundle").getContent().trim()};
}
