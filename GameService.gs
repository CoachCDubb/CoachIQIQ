/**
 * Live Game MVP: game setup, roster selection, and configurable stat packages.
 */
const LIVE_GAMES_SHEET = "Games";
// Apps Script globals reset for each server invocation; never a cross-user cache.
var coachIQLiveSheetsInitialized_ = false;
var coachIQRecordedEventIdsForRequest_ = Object.create(null);
const LIVE_GAME_EVENTS_SHEET = "Game Events";
const LIVE_GAME_CHECKPOINTS_SHEET = "Game Checkpoints";
const LIVE_GAME_TEMPLATES_SHEET = "Game Plan Templates";
const LIVE_GAME_OPPONENTS_SHEET = "Opponent Rosters";
const LIVE_GAME_POSSESSION_EVENT = "system_possession";
const LIVE_GAME_SCORE_ADJUSTMENT_EVENT = "system_score_adjustment";

const LIVE_GAME_HEADERS = [
  "Game ID", "Game Date", "Team", "Opponent", "Location", "Game Format",
  "Period Length", "Status", "Current Period", "Our Score", "Opponent Score",
  "Roster Player IDs", "Selected Stats", "Created By", "Created At", "Updated At",
  "Game Type", "Custom Stat Definitions", "Tracking Plan", "Final Report", "Completed At",
  "Active Tracking Plan", "Plan Adjustments", "Sport", "Guest Roster", "Game Result"
];

const LIVE_GAME_EVENT_HEADERS = [
  "Event ID", "Game ID", "Sequence", "Timestamp", "Period", "Game Clock",
  "Team", "Player ID", "Event Type", "Event Value", "Created By", "Voided", "Synced At"
];

const LIVE_GAME_CHECKPOINT_HEADERS = [
  "Checkpoint ID", "Game ID", "Checkpoint Type", "Period", "Game Clock",
  "Created At", "Snapshot", "Recommendations"
];

const LIVE_GAME_TEMPLATE_HEADERS = [
  "Template ID", "Template Name", "Team", "Objectives", "Created By", "Created At", "Updated At"
];
const LIVE_GAME_OPPONENT_HEADERS = [
  "Opponent ID", "Opponent Name", "Sport", "Level", "Season", "Roster", "Created By", "Created At", "Updated At"
];

function getBasketballLiveStatCatalog_() {
  return [
    {id:"two_point_shooting", label:"2-Point Shooting", group:"Scoring", description:"Makes and misses inside the arc.", selected:true},
    {id:"three_point_shooting", label:"3-Point Shooting", group:"Scoring", description:"Makes and misses from three.", selected:true},
    {id:"free_throws", label:"Free Throws", group:"Scoring", description:"Free-throw makes and misses.", selected:true},
    {id:"rebounds", label:"Rebounds", group:"Possessions", description:"Offensive and defensive rebounds.", selected:true},
    {id:"turnovers", label:"Turnovers", group:"Possessions", description:"Player and team turnovers.", selected:true},
    {id:"assists", label:"Assists", group:"Playmaking", description:"Passes that directly create scores.", selected:true},
    {id:"steals", label:"Steals", group:"Defense", description:"Possessions won with a steal.", selected:true},
    {id:"blocks", label:"Blocks", group:"Defense", description:"Blocked field-goal attempts.", selected:true},
    {id:"fouls", label:"Fouls", group:"Discipline", description:"Player and team fouls.", selected:true},
    {id:"paint_touches", label:"Paint Touches", group:"Advanced", description:"Offensive touches inside the paint.", selected:false},
    {id:"deflections", label:"Deflections", group:"Advanced", description:"Disrupted passes and dribbles.", selected:false},
    {id:"charges", label:"Charges Taken", group:"Advanced", description:"Offensive fouls drawn.", selected:false},
    {id:"fast_break_points", label:"Fast-Break Points", group:"Advanced", description:"Points scored in transition.", selected:false}
  ];
}

function getLiveGameSportPreset_(sport){
  const key=String(sport||"Basketball").toLowerCase();
  const objective=function(id,label,goalType,subject,target,direction,unit){return{id:"objective_"+id,label:label,categoryKey:id,goalType:goalType,subject:subject,target:target,direction:direction||"higher",unit:unit||"count",playerId:"",playerLabel:"",active:true};};
  const presets={
    basketball:{formats:[{name:"Quarters",periodLength:8},{name:"Halves",periodLength:20}],objectives:[objective("transition_points","Transition Points","comparison","both_teams",1,"higher","points"),objective("field_goal_percentage","Field Goal Percentage","minimum","our_team",45,"higher","percentage"),objective("offensive_rebounds","Offensive Rebounds","minimum","our_team",10),objective("turnovers","Turnovers","maximum","our_team",12,"lower"),objective("paint_touches","Paint Touches","minimum","our_team",20)]},
    football:{formats:[{name:"Quarters",periodLength:12},{name:"Halves",periodLength:24}],objectives:[objective("explosive_plays","Explosive Plays","minimum","our_team",5),objective("completion_percentage","Completion Percentage","minimum","our_team",60,"higher","percentage"),objective("turnovers","Turnovers","maximum","our_team",1,"lower"),objective("third_down_conversions","Third Down Conversions","minimum","our_team",5),objective("penalties","Penalties","maximum","our_team",5,"lower")]},
    baseball:{formats:[{name:"7 Innings",periodLength:7},{name:"9 Innings",periodLength:9}],objectives:[objective("quality_at_bats","Quality At-Bats","minimum","our_team",12),objective("free_bases","Free Bases Allowed","maximum","our_team",3,"lower"),objective("errors","Errors","maximum","our_team",1,"lower"),objective("strikeouts","Pitcher Strikeouts","minimum","our_team",6)]},
    soccer:{formats:[{name:"Halves",periodLength:40},{name:"Quarters",periodLength:20}],objectives:[objective("shots_on_goal","Shots on Goal","comparison","both_teams",1),objective("possession_wins","Possession Wins","minimum","our_team",20),objective("set_pieces","Dangerous Set Pieces","minimum","our_team",5),objective("goals","Goals","comparison","both_teams",1,"higher","points")]},
    volleyball:{formats:[{name:"Best of 5 Sets",periodLength:25},{name:"Best of 3 Sets",periodLength:25}],objectives:[objective("serve_in_percentage","Serve-In Percentage","minimum","our_team",90,"higher","percentage"),objective("serve_aces","Serve Aces","minimum","our_team",5),objective("serve_errors","Serve Errors","maximum","our_team",5,"lower"),objective("blocks","Blocks","minimum","our_team",5),objective("first_ball_kills","First-Ball Kills","minimum","our_team",8)]},
    other:{formats:[{name:"Periods",periodLength:10},{name:"Halves",periodLength:20}],objectives:[objective("scoring_opportunities","Scoring Opportunities","minimum","our_team",10),objective("turnovers","Turnovers","maximum","our_team",5,"lower"),objective("effort_plays","Effort Plays","minimum","our_team",10)]}
  };
  return presets[key]||presets.other;
}

function getLiveGameSportPresets_(){
  const presets={};
  ["Basketball","Football","Baseball","Soccer","Volleyball","Other"].forEach(function(sport){
    presets[sport]=getLiveGameSportPreset_(sport);
  });
  return presets;
}

function getLiveGameSetupData() {
  requireStaffCapability_("run_sessions");
  initializeLiveGameSheets_();
  const settings = getCoachIQSettings();
  const gameSnapshot=getLiveGameSheetSnapshot_();
  const sportPreset=getLiveGameSportPreset_(settings.sport);
  const players = filterPlayersForCurrentStaff_(getPlayers())
    .filter(function(player) { return String(player[7] || "") !== "Archived"; })
    .map(function(player) {
      return {
        id: String(player[0] || ""),
        firstName: String(player[1] || ""),
        lastName: String(player[2] || ""),
        jersey: String(player[3] || ""),
        team: String(player[5] || ""),
        position: String(player[6] || ""),
        status: String(player[7] || "")
      };
    });

  return {
    teamPossessionFocus:getTeamPossessionFocus_(gameSnapshot),
    sport: settings.sport || "Basketball",
    season:getCoachIQCurrentSeason_(),
    schoolName:settings.schoolName || "",
    programName:settings.programName || "",
    mascotName:settings.mascotName || "",
    teams: settings.teams || [],
    players: players,
    stats: getBasketballLiveStatCatalog_(),
    recentGames: getRecentLiveGames_(gameSnapshot),
    completedGames: getCompletedLiveGames_(gameSnapshot),
    gamePlanTemplates: getLiveGamePlanTemplates_(),
    lastGamePlans: getLastLiveGamePlans_(gameSnapshot),
    opponentRosters:getLiveGameOpponentRosters_(),
    scoutingReports:getLiveGameScoutingChoices_(),
    sportPresets:getLiveGameSportPresets_(),
    sportFormats:sportPreset.formats,
    sportObjectives:sportPreset.objectives,
    defaults: {gameType:"Official Game", format:sportPreset.formats[0].name, periodLength:sportPreset.formats[0].periodLength, location:"Home"}
  };
}

function createLiveGameSetup(data) {
  requireStaffCapability_("run_sessions");
  initializeLiveGameSheets_();
  data = data || {};

  const settings = getCoachIQSettings();
  const team = String(data.team || "").trim();
  const gameType = ["Official Game", "Practice Scrimmage"].indexOf(data.gameType) >= 0
    ? data.gameType : "Official Game";
  const opponent = String(data.opponent || "").trim() ||
    (gameType === "Practice Scrimmage" ? "Intrasquad" : "");
  const gameDate = String(data.gameDate || "").trim();
  const location = ["Home", "Away", "Neutral"].indexOf(data.location) >= 0 ? data.location : "Home";
  const sportPresets=getLiveGameSportPresets_();
  const requestedSport=String(data.sport||"");
  const configuredSport=String(settings.sport||"Basketball");
  const sport=Object.prototype.hasOwnProperty.call(sportPresets,requestedSport)?requestedSport:
    (Object.prototype.hasOwnProperty.call(sportPresets,configuredSport)?configuredSport:"Other");
  const sportPreset=getLiveGameSportPreset_(sport);
  const allowedFormats=sportPreset.formats.map(function(item){return item.name;});
  const format = allowedFormats.indexOf(data.format) >= 0 ? data.format : sportPreset.formats[0].name;
  const periodLength = Number(data.periodLength);
  const rosterIds = Array.isArray(data.playerIds) ? data.playerIds.map(String) : [];
  const guestPlayers = cleanLiveGameGuestPlayers_(data.guestPlayers);
  const allRosterIds = rosterIds.concat(guestPlayers.map(function(player){return player.id;}));
  const enableAnalytics = data.enableAnalytics === true;
  let enableObjectives = data.enableObjectives === true;
  const selectedStats = enableObjectives && Array.isArray(data.selectedStats) ? data.selectedStats.map(String) : [];
  const customStats = cleanLiveGameCustomStats_(data.customStats);
  const trackingPlan = enableObjectives ? cleanLiveGameTrackingPlan_(data.trackingObjectives) : [];
  const opponentRoster = cleanLiveGameOpponentPlayers_(data.opponentRoster);

  if (!gameDate) throw new Error("Choose a game date.");
  if (!team || (settings.teams || []).indexOf(team) === -1) throw new Error("Choose a valid CoachIQ team.");
  if (!opponent) throw new Error("Enter the opponent.");
  if (!Number.isInteger(periodLength) || periodLength < 1 || periodLength > 60) throw new Error("Period length must be between 1 and 60 minutes.");
  if (!allRosterIds.length) throw new Error("Select or manually add at least one available player.");
  if (!trackingPlan.length && !selectedStats.length) enableObjectives = false;
  trackingPlan.forEach(function(objective) {
    if (objective.subject === "our_player" && allRosterIds.indexOf(objective.playerId) < 0) {
      throw new Error(objective.playerLabel + " must be included on the available roster.");
    }
  });

  const catalogIds = getBasketballLiveStatCatalog_().map(function(stat) { return stat.id; })
    .concat(customStats.map(function(stat) { return stat.id; }));
  if (selectedStats.some(function(stat) { return catalogIds.indexOf(stat) === -1; })) {
    throw new Error("The selected stat package contains an unsupported statistic.");
  }

  const allowedPlayers = filterPlayersForCurrentStaff_(getPlayers()).filter(function(player) {
    return String(player[5] || "") === team && String(player[7] || "") !== "Archived";
  });
  const allowedIds = allowedPlayers.map(function(player) { return String(player[0] || ""); });
  if (rosterIds.some(function(playerId) { return allowedIds.indexOf(playerId) === -1; })) {
    throw new Error("The game roster contains a player outside your team or position access.");
  }

  const scoutingSnapshot=captureGameScoutingReport_(data.scoutingReportId,team,opponent);
  const now = new Date();
  const gameId = "GAME-" + Utilities.formatDate(now, Session.getScriptTimeZone(), "yyyyMMdd-HHmmss") +
    "-" + Utilities.getUuid().slice(0, 6).toUpperCase();
  const userEmail = Session.getActiveUser().getEmail() || "";
  const sheet = (SpreadsheetApp.getActive() || getCoachIQSpreadsheet_()).getSheetByName(LIVE_GAMES_SHEET);
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const headers=sheet.getRange(1,1,1,sheet.getLastColumn()).getDisplayValues()[0];
    const row=[
      gameId, safeLiveGameValue_(gameDate), safeLiveGameValue_(team), safeLiveGameValue_(opponent),
      location, format, periodLength, "Setup", 1, 0, 0,
      JSON.stringify(allRosterIds), JSON.stringify(selectedStats), userEmail, now, now,
      gameType, JSON.stringify(customStats), JSON.stringify(trackingPlan), "", "",
      JSON.stringify(trackingPlan), JSON.stringify([]), sport, JSON.stringify(guestPlayers)
    ];
    while(row.length<sheet.getLastColumn())row.push("");
    row[headers.indexOf("Opponent Roster")]=JSON.stringify(opponentRoster);
    row[headers.indexOf("Tracker Mode")]=JSON.stringify({analytics:enableAnalytics,objectives:enableObjectives,focus:mergeScoutingWatchFocus_(data.possessionFocus,scoutingSnapshot?scoutingWatchlistFromSections_(scoutingSnapshot.sections):[]),focusBySide:cleanLivePossessionFocusBySide_(data.possessionFocusBySide,mergeScoutingWatchFocus_(data.possessionFocus,scoutingSnapshot?scoutingWatchlistFromSections_(scoutingSnapshot.sections):[])),watchlist:scoutingSnapshot?scoutingWatchlistFromSections_(scoutingSnapshot.sections):[],scoutingReportId:scoutingSnapshot?scoutingSnapshot.reportId:"",scoutingSnapshotId:scoutingSnapshot?writeGameReportSnapshot_(gameId,"scouting",scoutingSnapshot):""});
    setCoachIQSeasonOnRow_(headers,row,getCoachIQCurrentSeason_());
    sheet.appendRow(row);
  } finally {
    lock.releaseLock();
  }

  try {
    logCoachIQAudit({
      action:"CREATE_LIVE_GAME",
      entityType:"Game",
      entityId:gameId,
      team:team,
      beforeValue:"Game did not exist",
      afterValue:{gameDate:gameDate, gameType:gameType, opponent:opponent, location:location, sport:sport, format:format,
        periodLength:periodLength, rosterSize:allRosterIds.length, guestRosterSize:guestPlayers.length, selectedStats:selectedStats,
        customStats:customStats, trackingObjectives:trackingPlan, analyticsEnabled:enableAnalytics,
        objectivesEnabled:enableObjectives, opponentRosterSize:opponentRoster.length},
      success:true,
      error:""
    });
  } catch (auditError) {
    console.error("Live game created, but audit logging failed: " + auditError.message);
  }

  return {gameId:gameId, status:"Setup", gameType:gameType, sport:sport, opponent:opponent, message:"Game setup saved."};
}

function initializeLiveGameSheets_() {
  if(coachIQLiveSheetsInitialized_)return;
  ensureLiveGameSheet_(LIVE_GAMES_SHEET, LIVE_GAME_HEADERS);
  ensureLiveGameSheet_(LIVE_GAME_EVENTS_SHEET, LIVE_GAME_EVENT_HEADERS);
  ensureLiveGameSheet_(LIVE_GAME_CHECKPOINTS_SHEET, LIVE_GAME_CHECKPOINT_HEADERS);
  ensureLiveGameSheet_(LIVE_GAME_TEMPLATES_SHEET, LIVE_GAME_TEMPLATE_HEADERS);
  ensureLiveGameSheet_(LIVE_GAME_OPPONENTS_SHEET, LIVE_GAME_OPPONENT_HEADERS);
  ensureLiveGameOptionalColumn_(LIVE_GAMES_SHEET,"Opponent Roster");
  ensureLiveGameOptionalColumn_(LIVE_GAMES_SHEET,"Tracker Mode");
  // Existing workbooks already have optional columns after the 25-column core.
  // Append result capture by name instead of claiming a fixed column position.
  ensureLiveGameOptionalColumn_(LIVE_GAMES_SHEET,"Game Result");
  ensureLiveGameOptionalColumn_(LIVE_GAMES_SHEET,"Archive Status");
  coachIQLiveSheetsInitialized_=true;
}

function ensureLiveGameOptionalColumn_(sheetName,header){const sheet=(SpreadsheetApp.getActive() || getCoachIQSpreadsheet_()).getSheetByName(sheetName);const headers=sheet.getRange(1,1,1,sheet.getLastColumn()).getDisplayValues()[0];if(headers.indexOf(header)<0)sheet.getRange(1,sheet.getLastColumn()+1).setValue(header).setFontWeight("bold");}

function cleanLiveGameOpponentPlayers_(players){
  if(!Array.isArray(players))return[];
  if(players.length>100)throw new Error("An opponent roster can include up to 100 players.");
  const seen={};
  return players.map(function(player,index){
    player=player||{};
    const name=String(player.name||"").trim().slice(0,80);
    const jersey=String(player.jersey||"").trim().slice(0,12);
    const position=String(player.position||"").trim().slice(0,40);
    const grade=String(player.grade||"").trim().slice(0,20);
    if(!name)throw new Error("Every opponent player needs a name.");
    const key=(jersey+"|"+name).toLowerCase();if(seen[key])throw new Error("The opponent roster contains a duplicate player.");seen[key]=true;
    return{id:String(player.id||("OPP-"+(index+1))).trim().slice(0,50),name:safeLiveGameValue_(name),jersey:safeLiveGameValue_(jersey),position:safeLiveGameValue_(position),grade:safeLiveGameValue_(grade)};
  });
}

function getLiveGameOpponentRosters_(){
  const sheet=(SpreadsheetApp.getActive() || getCoachIQSpreadsheet_()).getSheetByName(LIVE_GAME_OPPONENTS_SHEET);if(!sheet||sheet.getLastRow()<2)return[];
  return sheet.getRange(2,1,sheet.getLastRow()-1,LIVE_GAME_OPPONENT_HEADERS.length).getValues().map(function(row){return{
    opponentId:String(row[0]||""),name:String(row[1]||""),sport:String(row[2]||"Other"),level:String(row[3]||""),season:String(row[4]||""),
    players:parseLiveGameJson_(row[5],[]),updatedAt:formatLiveGameTimestamp_(row[8])
  };});
}

function saveLiveGameOpponentRoster(data){
  requireStaffCapability_("run_sessions");initializeLiveGameSheets_();data=data||{};
  const name=String(data.name||"").trim().slice(0,80);if(!name)throw new Error("Enter the opponent name.");
  const presets=getLiveGameSportPresets_();const sport=Object.prototype.hasOwnProperty.call(presets,String(data.sport||""))?String(data.sport):"Other";
  const level=String(data.level||"").trim().slice(0,40),season=String(data.season||getCoachIQCurrentSeason_()||"").trim().slice(0,40);
  const players=cleanLiveGameOpponentPlayers_(data.players);if(!players.length)throw new Error("Add at least one opponent player.");
  const requestedId=String(data.opponentId||"");const sheet=(SpreadsheetApp.getActive() || getCoachIQSpreadsheet_()).getSheetByName(LIVE_GAME_OPPONENTS_SHEET);
  const lock=LockService.getScriptLock();lock.waitLock(10000);let opponentId=requestedId;let beforeValue="Roster did not exist";
  try{
    const rows=sheet.getLastRow()>1?sheet.getRange(2,1,sheet.getLastRow()-1,LIVE_GAME_OPPONENT_HEADERS.length).getValues():[];
    let index=rows.findIndex(function(row){return requestedId&&String(row[0]||"")===requestedId;});
    if(index<0)index=rows.findIndex(function(row){return String(row[1]||"").toLowerCase()===name.toLowerCase()&&String(row[2]||"")===sport&&String(row[3]||"").toLowerCase()===level.toLowerCase()&&String(row[4]||"").toLowerCase()===season.toLowerCase();});
    const now=new Date(),email=Session.getActiveUser().getEmail()||"";
    if(index>=0){opponentId=String(rows[index][0]);beforeValue={name:rows[index][1],sport:rows[index][2],level:rows[index][3],season:rows[index][4],rosterSize:parseLiveGameJson_(rows[index][5],[]).length};sheet.getRange(index+2,2,1,8).setValues([[safeLiveGameValue_(name),sport,safeLiveGameValue_(level),safeLiveGameValue_(season),JSON.stringify(players),rows[index][6]||email,rows[index][7]||now,now]]);}
    else{opponentId="OPPONENT-"+Utilities.getUuid().slice(0,12).toUpperCase();sheet.appendRow([opponentId,safeLiveGameValue_(name),sport,safeLiveGameValue_(level),safeLiveGameValue_(season),JSON.stringify(players),email,now,now]);}
  }finally{lock.releaseLock();}
  const result={opponentId:opponentId,name:name,sport:sport,level:level,season:season,players:players};
  try{logCoachIQAudit({action:"SAVE_OPPONENT_ROSTER",entityType:"Opponent",entityId:opponentId,team:"",beforeValue:beforeValue,afterValue:{name:name,sport:sport,level:level,season:season,rosterSize:players.length},success:true,error:""});}catch(auditError){console.error("Opponent roster saved, but audit logging failed: "+auditError.message);}
  return result;
}

function cleanLiveGameGuestPlayers_(players){
  if(!Array.isArray(players)){return[];}
  if(players.length>20){throw new Error("A Live Game can include up to 20 manually added players.");}
  const seen={};
  return players.map(function(player,index){
    const name=String((player||{}).name||"").trim().slice(0,80);
    const jersey=String((player||{}).jersey||"").trim().slice(0,12);
    let id=String((player||{}).id||"").trim();
    if(!/^GUEST-[A-Z0-9-]{4,40}$/i.test(id)){id="GUEST-"+(index+1)+"-"+Utilities.getUuid().slice(0,8).toUpperCase();}
    if(!name){throw new Error("Every manually added player needs a name.");}
    if(seen[id]){throw new Error("A manually added player appears more than once.");}
    seen[id]=true;
    return{id:id,name:safeLiveGameValue_(name),jersey:safeLiveGameValue_(jersey)};
  });
}

function ensureLiveGameSheet_(sheetName, headers) {
  // Optional Games fields are always appended by name. Never let an accidentally
  // merged optional header turn into a positional requirement for old workbooks.
  const optionalHeaders=["Opponent Roster","Tracker Mode","Game Result","Archive Status"];
  const requiredHeaders=(headers||[]).filter(function(header){return optionalHeaders.indexOf(String(header||""))<0;});
  const spreadsheet = (SpreadsheetApp.getActive() || getCoachIQSpreadsheet_());
  let sheet = spreadsheet.getSheetByName(sheetName);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(sheetName);
    sheet.getRange(1, 1, 1, requiredHeaders.length).setValues([requiredHeaders]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, requiredHeaders.length).setFontWeight("bold");
    return sheet;
  }
  const actual = sheet.getRange(1, 1, 1, requiredHeaders.length).getDisplayValues()[0];
  requiredHeaders.forEach(function(header, index) {
    const currentHeader = String(actual[index] || "").trim();
    if (!currentHeader) {
      sheet.getRange(1, index + 1).setValue(header).setFontWeight("bold");
    } else if (currentHeader !== header) {
      throw new Error(sheetName + " column " + (index + 1) + " must be '" + header + "'.");
    }
  });
  return sheet;
}

function cleanLiveGameCustomStats_(stats) {
  if (!Array.isArray(stats)) return [];
  if (stats.length > 12) throw new Error("A game can include up to 12 custom tracking categories.");
  const seenIds = {};
  const seenLabels = {};
  return stats.map(function(stat) {
    const id = String((stat || {}).id || "").trim().toLowerCase();
    const label = String((stat || {}).label || "").trim();
    if (!/^custom_[a-z0-9_]{1,70}$/.test(id)) throw new Error("A custom tracking category has an invalid ID.");
    if (!label || label.length > 40) throw new Error("Custom tracking categories need a name of 40 characters or fewer.");
    const labelKey = label.toLowerCase();
    if (seenIds[id] || seenLabels[labelKey]) throw new Error("Custom tracking category names must be unique.");
    seenIds[id] = true;
    seenLabels[labelKey] = true;
    return {id:id, label:label, group:"Custom", description:"Custom game stat"};
  });
}

function cleanLiveGameTrackingPlan_(objectives) {
  if (!Array.isArray(objectives)) return [];
  if (objectives.length > 12) throw new Error("A game plan can include up to 12 objectives.");
  const validSubjects = ["our_team", "opponent_team", "our_player", "opponent_player", "both_teams"];
  const validGoals = ["track", "minimum", "maximum", "comparison"];
  const validUnits = ["count", "points", "percentage"];
  const seen = {};
  return objectives.map(function(objective, index) {
    objective = objective || {};
    const id = String(objective.id || "objective_" + (index + 1)).trim().toLowerCase();
    const label = String(objective.label || "").trim();
    const subject = validSubjects.indexOf(objective.subject) >= 0 ? objective.subject : "our_team";
    const goalType = validGoals.indexOf(objective.goalType) >= 0 ? objective.goalType : "track";
    const unit = validUnits.indexOf(objective.unit) >= 0 ? objective.unit : "count";
    const direction = objective.direction === "lower" ? "lower" : "higher";
    const target = Number(objective.target || 0);
    const playerId = String(objective.playerId || "").trim();
    const playerLabel = String(objective.playerLabel || "").trim();
    if (!/^objective_[a-z0-9_]{1,75}$/.test(id) || seen[id]) throw new Error("Every objective needs a unique valid ID.");
    if (!label || label.length > 60) throw new Error("Every objective needs a name of 60 characters or fewer.");
    if (["minimum", "maximum", "comparison"].indexOf(goalType) >= 0 && (!Number.isFinite(target) || target < 0 || target > 9999)) {
      throw new Error(label + " needs a valid target.");
    }
    if(unit === "percentage" && target > 100){throw new Error(label + " percentage target cannot exceed 100.");}
    if ((subject === "our_player" || subject === "opponent_player") && !playerId && !playerLabel) {
      throw new Error(label + " needs a player.");
    }
    seen[id] = true;
    const inferredCategory = (subject === "our_player" || subject === "opponent_player") && normalizeLiveGameCategoryKey_(label) === "points"
      ? "featured_player_points" : label;
    return {id:id, label:label, categoryKey:normalizeLiveGameCategoryKey_(objective.categoryKey || inferredCategory),
      subject:goalType === "comparison" ? "both_teams" : subject,
      goalType:goalType, unit:unit, target:target, direction:direction,
      playerId:playerId, playerLabel:playerLabel, active:objective.active !== false,
      order:Number.isInteger(Number(objective.order)) ? Number(objective.order) : index,
      addedDuringGame:objective.addedDuringGame === true};
  });
}

function normalizeLiveGameCategoryKey_(value) {
  const text = String(value || "").trim().toLowerCase();
  const compact = text.replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  const aliases = {
    to:"turnovers", tos:"turnovers", turnover:"turnovers", turnovers:"turnovers",
    team_turnovers:"turnovers", turnover_battle:"turnovers",
    oreb:"offensive_rebounds", orebs:"offensive_rebounds", offensive_rebound:"offensive_rebounds",
    offensive_rebounds:"offensive_rebounds", offensive_rebound_battle:"offensive_rebounds",
    transition:"transition_points", transition_points:"transition_points", fast_break_points:"transition_points",
    fastbreak_points:"transition_points", paint_touch:"paint_touches", paint_touches:"paint_touches",
    deflection:"deflections", deflections:"deflections", foul:"fouls", fouls:"fouls",
    point:"points", points:"points", featured_player_points:"featured_player_points"
  };
  return aliases[compact] || compact || "custom_objective";
}

function getLiveGamePlanTemplates_() {
  const sheet = (SpreadsheetApp.getActive() || getCoachIQSpreadsheet_()).getSheetByName(LIVE_GAME_TEMPLATES_SHEET);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const access = getCurrentStaffAccess_();
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, LIVE_GAME_TEMPLATE_HEADERS.length).getValues()
    .map(function(row) { return {templateId:String(row[0] || ""), name:String(row[1] || ""), team:String(row[2] || ""), objectives:parseLiveGameJson_(row[3], [])}; })
    .filter(function(template) { return !access.configured || access.role === "Head Coach" || !access.teams.length || access.teams.indexOf(template.team) >= 0; });
}

function getLiveGameSheetSnapshot_(){const sheet=(SpreadsheetApp.getActive() || getCoachIQSpreadsheet_()).getSheetByName(LIVE_GAMES_SHEET);if(!sheet||sheet.getLastRow()<2)return{headers:[],values:[]};const rows=sheet.getDataRange().getValues();return{headers:rows[0]||[],values:rows.slice(1)};}

function getLastLiveGamePlans_(providedSnapshot) {
  const snapshot=providedSnapshot||getLiveGameSheetSnapshot_(),headers=snapshot.headers,values=snapshot.values,cols=liveGameHeaderMap_(headers);
  const access = getCurrentStaffAccess_(); const plans = {};
  filterCoachIQRowsForCurrentSeason_(headers,values).filter(function(row){return !isLiveGameArchived_(row,cols);}).forEach(function(row) {
    const team = String(row[cols.Team] || ""); const plan = parseLiveGameJson_(row[cols["Tracking Plan"]], []);
    if (!team || !plan.length) return;
    if (access.configured && access.role !== "Head Coach" && access.teams.length && access.teams.indexOf(team) < 0) return;
    plans[team] = {gameId:String(row[cols["Game ID"]] || ""), opponent:String(row[cols.Opponent] || ""),
      gameDate:formatLiveGameDate_(row[cols["Game Date"]]), objectives:plan};
  });
  return plans;
}

function saveLiveGamePlanTemplate(data) {
  requireStaffCapability_("run_sessions"); initializeLiveGameSheets_(); data = data || {};
  const name = String(data.name || "").trim(); const team = String(data.team || "").trim();
  if (!name || name.length > 60) throw new Error("Enter a template name of 60 characters or fewer.");
  if (!team) throw new Error("Choose a team for this template.");
  requireLiveGameTeamAccess_(team);
  const objectives = cleanLiveGameTrackingPlan_(data.objectives);
  if (!objectives.length) throw new Error("Add at least one objective before saving a template.");
  const sheet = (SpreadsheetApp.getActive() || getCoachIQSpreadsheet_()).getSheetByName(LIVE_GAME_TEMPLATES_SHEET);
  const rows = sheet.getLastRow() > 1 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, LIVE_GAME_TEMPLATE_HEADERS.length).getValues() : [];
  const duplicate = rows.some(function(row) { return String(row[1] || "").toLowerCase() === name.toLowerCase() && String(row[2] || "") === team; });
  if (duplicate) throw new Error("That team already has a template with this name.");
  const templateId = "TPL-" + Utilities.getUuid().slice(0, 10).toUpperCase(); const now = new Date();
  sheet.appendRow([templateId, safeLiveGameValue_(name), safeLiveGameValue_(team), JSON.stringify(objectives),
    Session.getActiveUser().getEmail() || "", now, now]);
  try { logCoachIQAudit({action:"CREATE_GAME_PLAN_TEMPLATE", entityType:"GamePlanTemplate", entityId:templateId,
    team:team, beforeValue:"Template did not exist", afterValue:{name:name,objectives:objectives}, success:true, error:""}); }
  catch (auditError) { console.error("Template saved, but audit logging failed: " + auditError.message); }
  return {templateId:templateId, name:name, team:team, objectives:objectives};
}

function deleteLiveGamePlanTemplate(templateId) {
  requireStaffCapability_("run_sessions"); initializeLiveGameSheets_();
  const sheet = (SpreadsheetApp.getActive() || getCoachIQSpreadsheet_()).getSheetByName(LIVE_GAME_TEMPLATES_SHEET);
  if (!sheet || sheet.getLastRow() < 2) throw new Error("The template was not found.");
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, LIVE_GAME_TEMPLATE_HEADERS.length).getValues();
  const index = rows.findIndex(function(row) { return String(row[0] || "") === String(templateId); });
  if (index < 0) throw new Error("The template was not found.");
  requireLiveGameTeamAccess_(String(rows[index][2] || "")); sheet.deleteRow(index + 2);
  return {success:true};
}

function getRecentLiveGames_(providedSnapshot) {
  const snapshot=providedSnapshot||getLiveGameSheetSnapshot_(),headers=snapshot.headers,values=snapshot.values,cols=liveGameHeaderMap_(headers);
  const access = getCurrentStaffAccess_();
  return filterCoachIQRowsForCurrentSeason_(headers,values).filter(function(row){return !isLiveGameArchived_(row,cols)&&["Setup","Live"].indexOf(String(row[cols.Status]||"Setup"))>=0;}).map(function(row) {
    const trackerMode=parseLiveGameObject_(row[cols["Tracker Mode"]],{}),hasTrackingPlan=parseLiveGameJson_(row[cols["Tracking Plan"]], []).length > 0;
    return {
      gameId:String(row[cols["Game ID"]] || ""),
      gameDate:formatLiveGameDate_(row[cols["Game Date"]]),
      team:String(row[cols.Team] || ""),
      opponent:String(row[cols.Opponent] || ""),
      status:String(row[cols.Status] || "Setup"),
      gameType:String(row[cols["Game Type"]] || "Official Game"),
      hasEnabledTracker:hasTrackingPlan||trackerMode.analytics===true||trackerMode.objectives===true
    };
  }).filter(function(game) {
    if (["Setup", "Live"].indexOf(game.status) === -1 || !game.hasEnabledTracker) return false;
    return !access.configured || access.role === "Head Coach" ||
      access.capabilities.indexOf("manage_settings") >= 0 || !access.teams.length ||
      access.teams.indexOf(game.team) >= 0;
  }).slice(-8).reverse();
}

function getCompletedLiveGames_(providedSnapshot){
  const snapshot=providedSnapshot||getLiveGameSheetSnapshot_(),headers=snapshot.headers,cols=liveGameHeaderMap_(headers),access=getCurrentStaffAccess_(),result=[];
  const rows=filterCoachIQRowsForCurrentSeason_(headers,snapshot.values);
  for(let index=rows.length-1;index>=0&&result.length<12;index--){
    const row=rows[index],team=String(row[cols.Team]||"");
    if(isLiveGameArchived_(row,cols)||String(row[cols.Status]||"")!=="Completed")continue;
    if(access.configured&&access.role!=="Head Coach"&&access.capabilities.indexOf("manage_settings")<0&&access.teams.length&&access.teams.indexOf(team)<0)continue;
    const report=parseLiveGameObject_(row[cols["Final Report"]],null);if(!report)continue;
    result.push({gameId:String(row[cols["Game ID"]]||""),gameDate:formatLiveGameDate_(row[cols["Game Date"]]),team:team,opponent:String(row[cols.Opponent]||""),gameType:String(row[cols["Game Type"]]||"Official Game"),achieved:Number(report.achieved||0),scored:Number(report.scored||0)});
  }return result;
}

function isLiveGameArchived_(row,cols){return cols["Archive Status"]!=null&&String(row[cols["Archive Status"]]||"")==="Archived";}

/**
 * Hides a test/showcase game from operational lists and every program-intelligence
 * input without deleting its linked possessions, events, reports, or audit trail.
 * Core completed-game fields remain immutable.
 */
function archiveLiveGame(gameId){
  requireStaffCapability_("run_sessions");initializeLiveGameSheets_();
  const record=findLiveGameRecord_(gameId);requireLiveGameTeamAccess_(record.game.Team);
  const archiveCol=record.cols["Archive Status"];if(archiveCol==null)throw new Error("Archive Status is unavailable. Refresh CoachIQ and try again.");
  if(String(record.game["Archive Status"]||"")==="Archived")return getLiveGameSetupData();
  const lock=LockService.getScriptLock();lock.waitLock(10000);
  try{
    const current=findLiveGameRecord_(gameId);current.sheet.getRange(current.rowNumber,current.cols["Archive Status"]+1).setValue("Archived");
  }finally{lock.releaseLock();}
  try{logCoachIQAudit({action:"ARCHIVE_LIVE_GAME",entityType:"Game",entityId:String(gameId),team:String(record.game.Team||""),beforeValue:{archiveStatus:"Active",status:String(record.game.Status||"")},afterValue:{archiveStatus:"Archived",excludedFromIntelligence:true},success:true,error:""});}
  catch(auditError){console.error("Game archived, but audit logging failed: "+auditError.message);}
  return getLiveGameSetupData();
}

function startLiveGame(gameId) {
  requireStaffCapability_("run_sessions");
  initializeLiveGameSheets_();
  const gameRecord = findLiveGameRecord_(gameId);
  requireLiveGameTeamAccess_(gameRecord.game.Team);
  if(String(gameRecord.game["Archive Status"]||"")==="Archived")throw new Error("This game is archived. It cannot be resumed.");
  const sheet = gameRecord.sheet;
  if (String(gameRecord.game.Status || "") === "Setup") {
    sheet.getRange(gameRecord.rowNumber, gameRecord.cols.Status + 1).setValue("Live");
    sheet.getRange(gameRecord.rowNumber, gameRecord.cols["Updated At"] + 1).setValue(new Date());
    try {
      logCoachIQAudit({action:"START_LIVE_GAME", entityType:"Game", entityId:String(gameId),
        team:String(gameRecord.game.Team || ""), beforeValue:"Setup", afterValue:"Live", success:true, error:""});
    } catch (auditError) {
      console.error("Live game started, but audit logging failed: " + auditError.message);
    }
  }
  return getLiveGameTracker(gameId);
}

function getLiveGameTracker(gameId) {
  requireStaffCapability_("run_sessions");
  initializeLiveGameSheets_();
  const gameRecord = findLiveGameRecord_(gameId);
  const game = gameRecord.game;
  requireLiveGameTeamAccess_(game.Team);
  if(String(game["Archive Status"]||"")==="Archived")throw new Error("This game is archived. It is excluded from live tracking and Program Intelligence.");
  const rosterIds = parseLiveGameJson_(game["Roster Player IDs"], []);
  const guestPlayers = parseLiveGameJson_(game["Guest Roster"], []);
  const selectedStats = parseLiveGameJson_(game["Selected Stats"], []);
  const customStats = parseLiveGameJson_(game["Custom Stat Definitions"], []);
  const originalObjectives = parseLiveGameJson_(game["Tracking Plan"], []);
  const objectives = parseLiveGameJson_(game["Active Tracking Plan"], originalObjectives);
  const permittedPlayers = filterPlayersForCurrentStaff_(getPlayers());
  const players = permittedPlayers.filter(function(player) {
    return rosterIds.indexOf(String(player[0] || "")) >= 0;
  }).map(function(player) {
    return {id:String(player[0] || ""), firstName:String(player[1] || ""), lastName:String(player[2] || ""),
      jersey:String(player[3] == null ? "" : player[3]), position:String(player[6] || "")};
  }).concat(guestPlayers.map(function(player){
    const names=String(player.name||"").trim().split(/\s+/);
    return{id:String(player.id||""),firstName:names.shift()||"",lastName:names.join(" "),jersey:String(player.jersey||""),position:"Game-only player",guest:true};
  }));
  const events = getLiveGameEvents_(gameId);
  const trackerMode = getLiveGameTrackerMode_(game, objectives, selectedStats);
  const analytics = buildLiveAnalyticsSummary_(getLiveAnalyticsPossessions_(gameId), Number(game["Current Period"] || 1));
  const benchmarkProgram = trackerMode.analytics ? getLiveAnalyticsProgramBenchmark_(String(game.Team || "")) : null;
  const scores = calculateLiveGameScore_(events);
  if (objectives.length) {
    const objectiveState=buildLiveAnalyticsObjectiveState_(objectives,analytics,calculateLiveGameObjectiveTotals_(events, objectives),trackerMode.analytics);
    return {
      game:{gameId:String(game["Game ID"] || ""), gameDate:formatLiveGameDate_(game["Game Date"]),
        team:String(game.Team || ""), opponent:String(game.Opponent || ""), location:String(game.Location || ""),
        format:String(game["Game Format"] || "Quarters"), periodLength:Number(game["Period Length"] || 8),
        status:String(game.Status || "Setup"), currentPeriod:Number(game["Current Period"] || 1),
        gameType:String(game["Game Type"] || "Official Game"),sport:String(game.Sport||"Basketball"),analyticsEnabled:trackerMode.analytics,objectivesEnabled:trackerMode.objectives},
      players:players,
    opponentRoster:parseLiveGameJson_(game["Opponent Roster"], []),
    possessionFocus:cleanLivePossessionFocus_(parseLiveGameObject_(game["Tracker Mode"],{}).focus),
    possessionFocusBySide:cleanLivePossessionFocusBySide_(parseLiveGameObject_(game["Tracker Mode"],{}).focusBySide,parseLiveGameObject_(game["Tracker Mode"],{}).focus),
    scoutingWatchlist:parseLiveGameObject_(game["Tracker Mode"],{}).watchlist||[],
      objectives:objectives.sort(function(a, b) { return Number(a.order || 0) - Number(b.order || 0); }),
      originalObjectives:originalObjectives,
      planAdjustments:parseLiveGameJson_(game["Plan Adjustments"], []),
      objectiveTotals:objectiveState.totals,
      objectiveSources:objectiveState.sources,
      possessions:{our:analytics.offense.possessions, opponent:analytics.defense.possessions, periodOur:analytics.offense.periodPossessions, periodOpponent:analytics.defense.periodPossessions},
      analytics:analytics,
      analyticsBenchmarks:benchmarkProgram,
      ourScore:scores.ourScore,
      opponentScore:scores.opponentScore,
      recordedEventIds:coachIQRecordedEventIdsForRequest_[String(gameId)]||events.map(function(e){return e.eventId;}),
      recordedPossessionIds:coachIQRecordedPossessionIdsForRequest_[String(gameId)]||[],
      events:events.slice(-30).reverse(),
      lastSyncAt:events.length ? events[events.length - 1].syncedAt : ""
    };
  }
  const totals = scores;
  return {
    game:{gameId:String(game["Game ID"] || ""), gameDate:formatLiveGameDate_(game["Game Date"]),
      team:String(game.Team || ""), opponent:String(game.Opponent || ""), location:String(game.Location || ""),
      format:String(game["Game Format"] || "Quarters"), periodLength:Number(game["Period Length"] || 8),
      status:String(game.Status || "Setup"), currentPeriod:Number(game["Current Period"] || 1),
      gameType:String(game["Game Type"] || "Official Game"),sport:String(game.Sport||"Basketball"),analyticsEnabled:trackerMode.analytics,objectivesEnabled:trackerMode.objectives},
    players:players,
    opponentRoster:parseLiveGameJson_(game["Opponent Roster"], []),
    possessionFocus:cleanLivePossessionFocus_(parseLiveGameObject_(game["Tracker Mode"],{}).focus),
    possessionFocusBySide:cleanLivePossessionFocusBySide_(parseLiveGameObject_(game["Tracker Mode"],{}).focusBySide,parseLiveGameObject_(game["Tracker Mode"],{}).focus),
    scoutingWatchlist:parseLiveGameObject_(game["Tracker Mode"],{}).watchlist||[],
    objectives:[],
    planAdjustments:parseLiveGameJson_(game["Plan Adjustments"], []),
    objectiveTotals:{},
    selectedStats:selectedStats,
    customStats:customStats,
    actions:buildLiveGameActions_(selectedStats, customStats),
    recordedEventIds:coachIQRecordedEventIdsForRequest_[String(gameId)]||events.map(function(e){return e.eventId;}),
    recordedPossessionIds:coachIQRecordedPossessionIdsForRequest_[String(gameId)]||[],
    events:events.slice(-30).reverse(),
    possessions:{our:analytics.offense.possessions, opponent:analytics.defense.possessions, periodOur:analytics.offense.periodPossessions, periodOpponent:analytics.defense.periodPossessions},
    analytics:analytics,
    analyticsBenchmarks:benchmarkProgram,
    ourScore:totals.ourScore,
    opponentScore:totals.opponentScore
  };
}

function cleanLivePossessionFocus_(focus){
  if(focus==null)return [{type:"paintTouch",label:"Paint touch"},{type:"offensiveRebound",label:"OREB"}];
  if(!Array.isArray(focus)||focus.length>6)throw new Error("Choose up to 6 possession tags.");
  const labels={paintTouch:"Paint touch",offensiveRebound:"OREB",transition:"Transition",deflection:"Deflection",driveKick:"Drive & kick",cut:"Cut",setPlay:"Set play",ato:"ATO",putback:"Putback",pickRoll:"Pick & roll",postUp:"Post-up",isolation:"Isolation",rightHandDrive:"Right-hand drive"},seen={};
  return focus.map(function(item){
    if(!item||typeof item.type!=="string"||(!Object.prototype.hasOwnProperty.call(labels,item.type)&&item.type!=="customTag"))throw new Error("Choose a valid possession tag.");
    const label=item.type==="customTag"?String(item.label||"").trim():labels[item.type];
    if(!label||label.length>40||/[\x00-\x1f]/.test(label))throw new Error("Tag names must be 1–40 characters.");
    const key=JSON.stringify([item.type,label]);if(seen[key])throw new Error("Choose each tag once.");seen[key]=true;return {type:item.type,label:label};
  });
}
function cleanLivePossessionFocusBySide_(value,fallback){
  const shared=cleanLivePossessionFocus_(fallback);
  if(value==null)return{offense:cleanLivePossessionFocus_(shared),defense:cleanLivePossessionFocus_(shared)};
  if(typeof value!=="object"||Array.isArray(value)||!Array.isArray(value.offense)||!Array.isArray(value.defense))throw new Error("Choose separate offense and defense tag lists.");
  return{offense:cleanLivePossessionFocus_(value.offense),defense:cleanLivePossessionFocus_(value.defense)};
}
function getTeamPossessionFocus_(providedSnapshot){
  const snapshot=providedSnapshot||getLiveGameSheetSnapshot_(),headers=snapshot.headers,values=snapshot.values,cols=liveGameHeaderMap_(headers),access=getCurrentStaffAccess_(),result={};
  filterCoachIQRowsForCurrentSeason_(headers,values).forEach(function(row){
    const team=String(row[cols.Team]||"");if(!team||isLiveGameArchived_(row,cols))return;
    if(access.configured&&access.role!=="Head Coach"&&access.teams.length&&access.teams.indexOf(team)<0)return;
    const mode=parseLiveGameObject_(row[cols["Tracker Mode"]],{});if(Array.isArray(mode.focus))result[team]=cleanLivePossessionFocus_(mode.focus);
  });return result;
}
function saveLivePossessionFocus(gameId,focus){
  requireStaffCapability_("run_sessions");initializeLiveGameSheets_();const cleaned=cleanLivePossessionFocus_(focus),lock=LockService.getScriptLock();lock.waitLock(10000);
  try{const record=findLiveGameRecord_(gameId);requireLiveGameTeamAccess_(record.game.Team);if(String(record.game.Status||"")==="Completed")throw new Error("A completed game cannot be changed.");
    const mode=parseLiveGameObject_(record.game["Tracker Mode"],{});
    mode.focus=cleaned;mode.focusBySide=cleanLivePossessionFocusBySide_(null,cleaned);
    (SpreadsheetApp.getActive() || getCoachIQSpreadsheet_()).getSheetByName(LIVE_GAMES_SHEET).getRange(record.rowNumber,record.cols["Tracker Mode"]+1).setValue(JSON.stringify(mode));
  }finally{lock.releaseLock();}return cleaned;
}

function saveLivePossessionFocusBySide(gameId,choices){
  requireStaffCapability_("run_sessions");initializeLiveGameSheets_();const cleaned=cleanLivePossessionFocusBySide_(choices),lock=LockService.getScriptLock();lock.waitLock(10000);
  try{const record=findLiveGameRecord_(gameId);requireLiveGameTeamAccess_(record.game.Team);if(["Completed","Offline Importing"].indexOf(String(record.game.Status||""))>=0)throw new Error("This game's tracking choices cannot be changed.");
    const mode=parseLiveGameObject_(record.game["Tracker Mode"],{});mode.focusBySide=cleaned;mode.focus=cleaned.offense;
    (SpreadsheetApp.getActive() || getCoachIQSpreadsheet_()).getSheetByName(LIVE_GAMES_SHEET).getRange(record.rowNumber,record.cols["Tracker Mode"]+1).setValue(JSON.stringify(mode));
  }finally{lock.releaseLock();}return cleaned;
}

function getLiveGameTrackerMode_(game, objectives, selectedStats) {
  const stored=parseLiveGameObject_((game||{})["Tracker Mode"],{});
  if(Object.prototype.hasOwnProperty.call(stored,"analytics")||Object.prototype.hasOwnProperty.call(stored,"objectives")){
    return{analytics:stored.analytics===true,objectives:stored.objectives===true};
  }
  return{analytics:true,objectives:(objectives||[]).length>0||(selectedStats||[]).length>0};
}

function advanceLiveGamePeriod(gameId) {
  requireStaffCapability_("run_sessions");initializeLiveGameSheets_();
  const lock=LockService.getScriptLock();lock.waitLock(10000);
  try{
    const record=findLiveGameRecord_(gameId);requireLiveGameTeamAccess_(record.game.Team);
    if(String(record.game.Status||"")==="Completed")throw new Error("A completed game cannot advance periods.");
    const next=Math.min(20,Number(record.game["Current Period"]||1)+1);
    record.sheet.getRange(record.rowNumber,record.cols["Current Period"]+1).setValue(next);
    record.sheet.getRange(record.rowNumber,record.cols["Updated At"]+1).setValue(new Date());
  }finally{lock.releaseLock();}
  return getLiveGameTracker(gameId);
}

function recordLiveGameObjectiveEvent(gameId, event) {
  return recordLiveGameObjectiveEvents(gameId, [event]);
}

function recordLiveGameObjectiveEvents(gameId, events) {
  requireStaffCapability_("run_sessions");
  initializeLiveGameSheets_();
  if (!Array.isArray(events) || !events.length || events.length > 50) throw new Error("Send between 1 and 50 objective taps.");
  const gameRecord = findLiveGameRecord_(gameId);
  requireLiveGameTeamAccess_(gameRecord.game.Team);
  if(String(gameRecord.game["Archive Status"]||"")==="Archived")throw new Error("This game is archived. It is excluded from live tracking and Program Intelligence.");
  if (String(gameRecord.game.Status || "") === "Completed") {
    throw new Error("A completed game cannot accept more events.");
  }
  const objectives = parseLiveGameJson_(gameRecord.game["Active Tracking Plan"], parseLiveGameJson_(gameRecord.game["Tracking Plan"], []));
  const eventSheet = (SpreadsheetApp.getActive() || getCoachIQSpreadsheet_()).getSheetByName(LIVE_GAME_EVENTS_SHEET);
  const userEmail = Session.getActiveUser().getEmail() || "";
  const normalizedEvents = events.map(function(rawEvent) {
    const event = rawEvent || {};
    const objectiveId = String(event.objectiveId || "");
    const period = Number(event.period);
    if (!Number.isInteger(period) || period < 1 || period > 20) throw new Error("Choose a valid period.");
    if (objectiveId === LIVE_GAME_POSSESSION_EVENT) {
      const side = String(event.side || "");
      if (["Us", "Opponent"].indexOf(side) < 0 || Number(event.delta) !== 1) throw new Error("Choose which team finished the possession.");
      return {eventId:String(event.eventId || "") || "GEVT-" + Utilities.getUuid().slice(0, 12).toUpperCase(),
        period:period, side:side, playerId:"", objectiveId:LIVE_GAME_POSSESSION_EVENT, delta:1};
    }
    if(objectiveId===LIVE_GAME_SCORE_ADJUSTMENT_EVENT){
      const side=String(event.side||""),delta=Number(event.delta);
      if(["Us","Opponent"].indexOf(side)<0||[-3,-2,-1,1,2,3].indexOf(delta)<0)throw new Error("Choose a valid score adjustment.");
      return{eventId:String(event.eventId||"")||"GEVT-"+Utilities.getUuid().slice(0,12).toUpperCase(),period:period,side:side,playerId:"",objectiveId:LIVE_GAME_SCORE_ADJUSTMENT_EVENT,delta:delta};
    }
    const objective = objectives.find(function(item) { return item.id === objectiveId; });
    if (!objective || objective.active === false) throw new Error("That game-plan objective is not currently active.");
    const delta = Number(event.delta);
    const permittedDeltas = objective.unit === "points" ? [-3, -2, -1, 1, 2, 3] : [-1, 1];
    if (permittedDeltas.indexOf(delta) < 0) throw new Error("Choose a valid adjustment.");
    let side = String(event.side || "");
    if (objective.subject === "both_teams") {
      if (["Us", "Opponent"].indexOf(side) < 0) throw new Error("Choose which team recorded the result.");
    } else {
      side = objective.subject.indexOf("opponent_") === 0 ? "Opponent" : "Us";
    }
    if(objective.unit === "percentage"){
      const component=String(event.component||"");
      if(["made","attempt"].indexOf(component)<0) throw new Error("Choose success or miss for a percentage objective.");
      side += component === "made" ? " Made" : " Attempt";
    }
    if (objective.subject === "our_player") requirePlayerAccess_(objective.playerId);
    return {eventId:String(event.eventId || "") || "GEVT-" + Utilities.getUuid().slice(0, 12).toUpperCase(),
      period:period, side:side, playerId:objective.playerId || "", objectiveId:objective.id, delta:delta};
  });

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const currentStatus=String(findLiveGameRecord_(gameId).game.Status||"");
    if(currentStatus==="Offline Importing")throw new Error("An offline import is in progress for this game.");
    if (currentStatus === "Completed") {
      throw new Error("A completed game cannot accept more events.");
    }
    const rows = eventSheet.getLastRow() > 1
      ? eventSheet.getRange(2, 1, eventSheet.getLastRow() - 1, LIVE_GAME_EVENT_HEADERS.length).getValues() : [];
    const knownIds = {};
    rows.forEach(function(row) { knownIds[String(row[0] || "")] = true; });
    let sequence = rows.filter(function(row) { return String(row[1] || "") === String(gameId); }).length;
    let latestPeriod = Number(gameRecord.game["Current Period"] || 1);
    const newRows = normalizedEvents.map(function(event) {
      if (knownIds[event.eventId]) return null;
      knownIds[event.eventId] = true;
      sequence++;
      latestPeriod = event.period;
      const now = new Date();
      return [event.eventId, String(gameId), sequence, now, event.period, "", event.side, event.playerId,
        event.objectiveId, event.delta, userEmail, false, now];
    }).filter(function(row) { return row; });
    if (newRows.length) {
      eventSheet.getRange(eventSheet.getLastRow() + 1, 1, newRows.length, LIVE_GAME_EVENT_HEADERS.length).setValues(newRows);
      updateLiveGameObjectiveState_(gameRecord, latestPeriod);
    }
  } finally {
    lock.releaseLock();
  }
  return getLiveGameTracker(gameId);
}

function calculateLiveGamePossessions_(events, currentPeriod) {
  const result={our:0,opponent:0,periodOur:0,periodOpponent:0};
  (events||[]).forEach(function(event){
    if(event.eventType!==LIVE_GAME_POSSESSION_EVENT)return;
    const key=String(event.side||"").indexOf("Opponent")===0?"opponent":"our";
    result[key]++;
    if(Number(event.period)===Number(currentPeriod))result[key==="our"?"periodOur":"periodOpponent"]++;
  });
  return result;
}

function calculateLiveGameObjectiveTotals_(events, objectives) {
  const totals = {};
  const objectiveMap={};
  (objectives || []).forEach(function(objective) { totals[objective.id] = {our:0, opponent:0, ourMade:0, ourAttempts:0, opponentMade:0, opponentAttempts:0}; objectiveMap[objective.id]=objective; });
  (events || []).forEach(function(event) {
    if (!totals[event.eventType]) return;
    const total=totals[event.eventType],objective=objectiveMap[event.eventType],opponent=String(event.side||"").indexOf("Opponent")===0;
    if(objective&&objective.unit==="percentage"){
      const madeKey=opponent?"opponentMade":"ourMade",attemptKey=opponent?"opponentAttempts":"ourAttempts";
      if(String(event.side||"").indexOf(" Made")>0){total[madeKey]=Math.max(0,total[madeKey]+Number(event.value||0));total[attemptKey]=Math.max(total[madeKey],total[attemptKey]+Number(event.value||0));}
      else{total[attemptKey]=Math.max(total[madeKey],total[attemptKey]+Number(event.value||0));}
      total[opponent?"opponent":"our"]=total[attemptKey]?Math.round(total[madeKey]/total[attemptKey]*1000)/10:0;
    }else{
      const key = opponent ? "opponent" : "our";
      total[key] = Math.max(0, total[key] + Number(event.value || 0));
    }
  });
  return totals;
}

/** Derive exact team-level objectives from canonical possessions to avoid duplicate game-day taps. */
function buildLiveAnalyticsObjectiveState_(objectives,analytics,eventTotals,analyticsEnabled){
  const totals=eventTotals||{},sources={},offense=(analytics||{}).offense||{},defense=(analytics||{}).defense||{};
  const fields={paint_touches:["paintTouches","paintTouches"],turnovers:["turnovers","forcedTurnovers"],
    offensive_rebounds:["offensiveRebounds","offensiveRebounds"],transition_points:["transitionPoints","transitionPoints"],points:["points","points"]};
  (objectives||[]).forEach(function(objective){
    const key=normalizeLiveGameCategoryKey_(objective.categoryKey||objective.label),mapping=fields[key];
    const teamLevel=["our_team","opponent_team","both_teams"].indexOf(String(objective.subject||""))>=0;
    if(!analyticsEnabled||!teamLevel||objective.unit==="percentage"||!mapping)return;
    const total=totals[objective.id]||(totals[objective.id]={our:0,opponent:0,ourMade:0,ourAttempts:0,opponentMade:0,opponentAttempts:0});
    total.our=Number((key==="paint_touches"&&offense.paintTouches==null?offense.paintTouchPossessions:offense[mapping[0]])||0);total.opponent=Number((key==="paint_touches"&&defense.paintTouches==null?defense.paintTouchPossessions:defense[mapping[1]])||0);sources[objective.id]="analytics";
  });
  return{totals:totals,sources:sources};
}

function updateLiveGameObjectiveState_(gameRecord, period) {
  const sheet = gameRecord.sheet;
  sheet.getRange(gameRecord.rowNumber, gameRecord.cols.Status + 1).setValue("Live");
  sheet.getRange(gameRecord.rowNumber, gameRecord.cols["Current Period"] + 1).setValue(period);
  sheet.getRange(gameRecord.rowNumber, gameRecord.cols["Updated At"] + 1).setValue(new Date());
}

function recordLiveGameEvent(gameId, event) {
  requireStaffCapability_("run_sessions");
  initializeLiveGameSheets_();
  event = event || {};
  const gameRecord = findLiveGameRecord_(gameId);
  const game = gameRecord.game;
  requireLiveGameTeamAccess_(game.Team);
  if (String(game.Status || "") === "Completed") {
    throw new Error("A completed game cannot accept more events.");
  }
  const selectedStats = parseLiveGameJson_(game["Selected Stats"], []);
  const customStats = parseLiveGameJson_(game["Custom Stat Definitions"], []);
  const actions = buildLiveGameActions_(selectedStats, customStats);
  const allowedActions = {};
  actions.forEach(function(action) { allowedActions[action.id] = action; });
  [1, 2, 3].forEach(function(points) {
    allowedActions["opponent_" + points] = {id:"opponent_" + points, label:"Opponent +" + points,
      points:points, side:"Opponent", requiresPlayer:false};
  });

  const eventType = String(event.eventType || "");
  const action = allowedActions[eventType];
  if (!action) throw new Error("That statistic is not enabled for this game.");
  const period = Number(event.period);
  if (!Number.isInteger(period) || period < 1 || period > 20) throw new Error("Choose a valid period.");
  const gameClock = String(event.gameClock || "").trim();
  if (gameClock && !/^\d{1,2}:\d{2}$/.test(gameClock)) throw new Error("Use MM:SS for the game clock.");
  const playerId = String(event.playerId || "");
  const rosterIds = parseLiveGameJson_(game["Roster Player IDs"], []);
  const guestPlayerIds = parseLiveGameJson_(game["Guest Roster"], []).map(function(player){return String(player.id||"");});
  const permittedPlayerIds = filterPlayersForCurrentStaff_(getPlayers()).map(function(player) { return String(player[0] || ""); }).concat(guestPlayerIds);
  if (action.requiresPlayer && (rosterIds.indexOf(playerId) === -1 || permittedPlayerIds.indexOf(playerId) === -1)) {
    throw new Error("Select a player within your assigned roster scope.");
  }

  const eventSheet = (SpreadsheetApp.getActive() || getCoachIQSpreadsheet_()).getSheetByName(LIVE_GAME_EVENTS_SHEET);
  const requestedId = String(event.eventId || "");
  const eventId = requestedId || "GEVT-" + Utilities.getUuid().slice(0, 12).toUpperCase();
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if(String(findLiveGameRecord_(gameId).game.Status||"")==="Completed")throw new Error("A completed game cannot accept more events.");
    const existing = eventSheet.getLastRow() > 1
      ? eventSheet.getRange(2, 1, eventSheet.getLastRow() - 1, LIVE_GAME_EVENT_HEADERS.length).getValues() : [];
    const duplicate = existing.some(function(row) { return String(row[0] || "") === eventId; });
    if (!duplicate) {
      const sequence = existing.filter(function(row) { return String(row[1] || "") === String(gameId); }).length + 1;
      const now = new Date();
      eventSheet.appendRow([eventId, String(gameId), sequence, now, period, safeLiveGameValue_(gameClock),
        action.side || "Us", playerId, eventType, Number(action.points || 0),
        Session.getActiveUser().getEmail() || "", false, now]);
      updateLiveGameStateFromEvents_(gameRecord, period);
    }
  } finally {
    lock.releaseLock();
  }
  return getLiveGameTracker(gameId);
}

function voidLiveGameEvent(gameId, eventId) {
  requireStaffCapability_("run_sessions");
  initializeLiveGameSheets_();
  const gameRecord = findLiveGameRecord_(gameId);
  requireLiveGameTeamAccess_(gameRecord.game.Team);
  if (String(gameRecord.game.Status || "") === "Completed") throw new Error("A completed game cannot be changed.");
  const sheet = (SpreadsheetApp.getActive() || getCoachIQSpreadsheet_()).getSheetByName(LIVE_GAME_EVENTS_SHEET);
  if (sheet.getLastRow() < 2) throw new Error("No game events were found.");
  const lock=LockService.getScriptLock();lock.waitLock(10000);
  try {
    const currentRecord=findLiveGameRecord_(gameId);
    if(String(currentRecord.game.Status||"")==="Completed")throw new Error("A completed game cannot be changed.");
    const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, LIVE_GAME_EVENT_HEADERS.length).getValues();
    const active=values.map(function(row,index){return{row:row,index:index};}).filter(function(item){return String(item.row[1]||"")===String(gameId)&&item.row[11]!==true;});
    const latest=active.length?active[active.length-1]:null;
    if(!latest||String(latest.row[0]||"")!==String(eventId))throw new Error("Only the latest active event can be undone. Refresh to see activity from other devices.");
    sheet.getRange(latest.index + 2, 12).setValue(true);
    if (parseLiveGameJson_(currentRecord.game["Tracking Plan"], []).length) updateLiveGameObjectiveState_(currentRecord, Number(currentRecord.game["Current Period"] || 1));
    else updateLiveGameStateFromEvents_(currentRecord, Number(currentRecord.game["Current Period"] || 1));
  } finally {lock.releaseLock();}
  try{logCoachIQAudit({action:"UNDO_LIVE_GAME_EVENT",entityType:"Game Event",entityId:String(eventId),team:String(gameRecord.game.Team||""),beforeValue:{gameId:String(gameId),voided:false},afterValue:{gameId:String(gameId),voided:true},success:true,error:""});}catch(auditError){console.error("Game event voided, but audit logging failed: "+auditError.message);}
  return getLiveGameTracker(gameId);
}

function createLiveGameCheckpoint(gameId, checkpointType) {
  requireStaffCapability_("run_sessions");
  initializeLiveGameSheets_();
  if (["Timeout", "End Quarter"].indexOf(checkpointType) < 0) throw new Error("Choose a valid game checkpoint.");
  let tracker;
  let report;
  const lock=LockService.getScriptLock();lock.waitLock(10000);
  try{
    const record=findLiveGameRecord_(gameId);
    requireLiveGameTeamAccess_(record.game.Team);
    if(String(record.game.Status||"")==="Completed")throw new Error("A completed game cannot create checkpoints.");
    tracker = getLiveGameTracker(gameId);
    if ((!tracker.objectives || !tracker.objectives.length) && !tracker.game.analyticsEnabled) throw new Error("This game does not have an active tracker.");
    report = buildLiveGameCheckpointReport_(tracker, checkpointType);
    const sheet = (SpreadsheetApp.getActive() || getCoachIQSpreadsheet_()).getSheetByName(LIVE_GAME_CHECKPOINTS_SHEET);
    const checkpointId = "GCHK-" + Utilities.getUuid().slice(0, 12).toUpperCase();
    sheet.appendRow([checkpointId, String(gameId), checkpointType, tracker.game.currentPeriod, "", new Date(),
      JSON.stringify(report.objectives), JSON.stringify(report.recommendations)]);
    if (checkpointType === "End Quarter") updateLiveGameObjectiveState_(record, Math.min(20, tracker.game.currentPeriod + 1));
  }finally{lock.releaseLock();}
  return {report:report, tracker:getLiveGameTracker(gameId)};
}

function saveLiveGamePlanAdjustment(gameId, data) {
  requireStaffCapability_("run_sessions");
  initializeLiveGameSheets_();
  data = data || {};
  const gameRecord = findLiveGameRecord_(gameId);
  requireLiveGameTeamAccess_(gameRecord.game.Team);
  if (String(gameRecord.game.Status || "") === "Completed") throw new Error("A completed game plan cannot be changed.");
  let previousPlan;
  let adjustment;
  let team;
  const lock=LockService.getScriptLock();lock.waitLock(10000);
  try{
    const current=findLiveGameRecord_(gameId);
    requireLiveGameTeamAccess_(current.game.Team);
    if(String(current.game.Status||"")==="Completed")throw new Error("A completed game plan cannot be changed.");
    team=String(current.game.Team||"");
    previousPlan = parseLiveGameJson_(current.game["Active Tracking Plan"],
      parseLiveGameJson_(current.game["Tracking Plan"], []));
    const nextPlan = cleanLiveGameTrackingPlan_(data.objectives).map(function(objective, index) {
      objective.order = index;
      objective.addedDuringGame = objective.addedDuringGame === true || !previousPlan.some(function(item) { return item.id === objective.id; });
      return objective;
    });
    if (!nextPlan.some(function(objective) { return objective.active !== false; })) throw new Error("Keep at least one objective active.");
    const adjustmentType = ["Timeout", "End Quarter", "Live Adjustment"].indexOf(data.adjustmentType) >= 0
      ? data.adjustmentType : "Live Adjustment";
    const adjustments = parseLiveGameJson_(current.game["Plan Adjustments"], []);
    adjustment = {adjustmentId:"ADJ-" + Utilities.getUuid().slice(0, 10).toUpperCase(),
      adjustmentType:adjustmentType, period:Number(current.game["Current Period"] || 1),
      reason:String(data.reason || "").trim().slice(0, 240), changedBy:Session.getActiveUser().getEmail() || "",
      changedAt:formatLiveGameTimestamp_(new Date()), before:previousPlan, after:nextPlan};
    adjustments.push(adjustment);
    current.sheet.getRange(current.rowNumber, current.cols["Active Tracking Plan"] + 1).setValue(JSON.stringify(nextPlan));
    current.sheet.getRange(current.rowNumber, current.cols["Plan Adjustments"] + 1).setValue(JSON.stringify(adjustments));
    current.sheet.getRange(current.rowNumber, current.cols["Updated At"] + 1).setValue(new Date());
  }finally{lock.releaseLock();}
  try {
    logCoachIQAudit({action:"ADJUST_LIVE_GAME_PLAN", entityType:"Game", entityId:String(gameId),
      team:team, beforeValue:previousPlan, afterValue:adjustment, success:true, error:""});
  } catch (auditError) { console.error("Game plan adjusted, but audit logging failed: " + auditError.message); }
  return getLiveGameTracker(gameId);
}

function buildLiveGameCheckpointReport_(tracker, checkpointType) {
  const recommendations=[];
  const period=Number(tracker.game.currentPeriod||1),format=String(tracker.game.format||"").toLowerCase();
  const regulationPeriods=format.indexOf("half")>=0?2:format.indexOf("quarter")>=0?4:4;
  const completedPeriod=checkpointType.indexOf("End")===0;
  const gameProgress=Math.min(1,Math.max(1/regulationPeriods,(period-(completedPeriod?0:.5))/regulationPeriods));
  const rows=(tracker.objectives||[]).map(function(objective){
    const total=(tracker.objectiveTotals||{})[objective.id]||{our:0,opponent:0};
    const value=objective.subject.indexOf("opponent_")===0?total.opponent:total.our;
    const suffix=objective.unit==="percentage"?"%":"";
    let margin=null,status="neutral",summary=objective.label+": "+value+suffix,recommendation="Keep charting "+objective.label.toLowerCase()+".";
    if(objective.goalType==="comparison"){
      margin=objective.direction==="lower"?total.opponent-total.our:total.our-total.opponent;
      const required=Math.max(1,Number(objective.target||0));
      status=margin>=required?"winning":margin<0?"behind":"even";
      summary=objective.label+": "+tracker.game.team+" "+total.our+suffix+" – "+tracker.game.opponent+" "+total.opponent+suffix;
      recommendation=status==="winning"?"Protect the "+objective.label.toLowerCase()+" advantage.":status==="behind"?"Prioritize "+objective.label.toLowerCase()+"; the battle is currently against us.":"The "+objective.label.toLowerCase()+" battle is even; win the next stretch.";
    }else if(objective.goalType==="minimum"){
      const paceTarget=Number(objective.target||0)*gameProgress;
      margin=value-paceTarget;status=value>=paceTarget?"winning":value>=paceTarget*.8?"even":"behind";
      summary+=" of "+objective.target+suffix+" minimum";
      recommendation=status==="winning"?"Maintain the pace on "+objective.label.toLowerCase()+".":objective.unit==="percentage"?"Improve shot quality; "+objective.label.toLowerCase()+" is below the target.":"Increase the pace on "+objective.label.toLowerCase()+".";
    }else if(objective.goalType==="maximum"){
      const paceLimit=Number(objective.target||0)*gameProgress;
      margin=paceLimit-value;status=value<=paceLimit?"winning":"behind";
      summary+=" of "+objective.target+suffix+" maximum";
      recommendation=status==="winning"?"Keep "+objective.label.toLowerCase()+" under control.":"Immediate adjustment: reduce "+objective.label.toLowerCase()+".";
    }
    const possessions=tracker.possessions||{our:0,opponent:0};
    if(objective.unit!=="percentage"){
      if(objective.subject==="both_teams"&&possessions.our&&possessions.opponent)summary+=" · "+(Number(total.our||0)/possessions.our*10).toFixed(1)+" vs "+(Number(total.opponent||0)/possessions.opponent*10).toFixed(1)+" per 10 possessions";
      else{const possessionCount=objective.subject.indexOf("opponent_")===0?possessions.opponent:possessions.our;if(possessionCount)summary+=" · "+(value/possessionCount*10).toFixed(1)+" per 10 possessions";}
    }
    if(status==="behind")recommendations.push(recommendation);
    return{id:objective.id,label:objective.label,categoryKey:normalizeLiveGameCategoryKey_(objective.categoryKey||objective.label),status:status,summary:summary,recommendation:recommendation,our:Number(total.our||0),opponent:Number(total.opponent||0),value:value,target:Number(objective.target||0),margin:margin};
  });
  const analytics=tracker.analytics||{},offense=analytics.offense||{},defense=analytics.defense||{};
  const intelligence=analytics.intelligence||{};
  if(tracker.game.analyticsEnabled)(intelligence.recommendations||[]).slice().reverse().forEach(function(text){recommendations.unshift(text);});
  if(!recommendations.length&&tracker.game.analyticsEnabled){
    if(offense.ppp!=null)recommendations.push("Review the offensive process behind "+Number(offense.ppp).toFixed(2)+" PPP across "+Number(offense.possessions||0)+" possessions.");
    if(defense.ppp!=null)recommendations.push("Review the defensive possessions associated with "+Number(defense.ppp).toFixed(2)+" PPP allowed across "+Number(defense.possessions||0)+" possessions.");
  }
  if(!recommendations.length)recommendations.push("The tracked game plan is on pace. Reinforce the habits associated with the current results.");
  const halftime=checkpointType==="End Quarter"&&((format.indexOf("half")>=0&&period===1)||(format.indexOf("quarter")>=0&&period===2));
  const recent=(tracker.events||[]).filter(function(event){return event.eventType!==LIVE_GAME_POSSESSION_EVENT;}).slice(0,8),recentCounts={},labels={};
  (tracker.objectives||[]).forEach(function(item){labels[item.id]=item.label;});
  recent.forEach(function(event){const label=(String(event.side||"").indexOf("Opponent")===0?tracker.game.opponent+" · ":tracker.game.team+" · ")+(labels[event.eventType]||event.eventType);recentCounts[label]=(recentCounts[label]||0)+1;});
  const recentLeader=Object.keys(recentCounts).sort(function(a,b){return recentCounts[b]-recentCounts[a];})[0];
  const recentLeaderCount=recentLeader?recentCounts[recentLeader]:0;
  let recentPulse="Keep tracking — at least 3 priority taps are needed to show a useful recent trend.";
  if(recent.length>=3&&recentLeaderCount>1)recentPulse="Most common recent tag: "+recentLeader+" ("+recentLeaderCount+" of the last "+recent.length+" priority taps).";
  else if(recent.length>=3)recentPulse="No priority has repeated in the last "+recent.length+" taps — there is not a clear recent trend yet.";
  if(!(tracker.objectives||[]).length)recentPulse=Number(offense.possessions||0)+" offensive possessions · "+Number(offense.points||0)+" points · "+Number(defense.possessions||0)+" defensive possessions · "+Number(defense.points||0)+" points allowed. Review the possession log for play patterns.";
  const decision=buildLiveNextAdjustment_(analytics,tracker.scoutingWatchlist||[],recommendations,rows);
  const review=typeof buildLiveReviewInsights_==="function"?buildLiveReviewInsights_(analytics.possessionLog||[],tracker.planAdjustments||[]):null;
  return{gameReview:review,nextAdjustment:decision.nextAdjustment,scoutingWatchlist:decision.watchlist,checkpointType:checkpointType,period:period,coachMode:checkpointType==="Timeout"?"timeout":halftime?"halftime":"period",headline:checkpointType==="Timeout"?"Timeout Coach Mode":halftime?"Halftime Coach Mode":"End-of-Period Coach Mode",game:{gameId:tracker.game.gameId,gameDate:tracker.game.gameDate,team:tracker.game.team,opponent:tracker.game.opponent,format:tracker.game.format},generatedAt:formatLiveGameTimestamp_(new Date()),objectives:rows,recommendations:recommendations.slice(0,3),keepDoing:(intelligence.insights||[]).filter(function(item){return item.kind==="positive";}).map(function(item){return item.text;}).concat(rows.filter(function(item){return item.status==="winning";}).map(function(item){return item.summary;})).slice(0,3),fixNow:(intelligence.insights||[]).filter(function(item){return item.kind==="attention";}).map(function(item){return item.text;}).concat(rows.filter(function(item){return item.status==="behind";}).map(function(item){return item.recommendation;})).slice(0,2),recentPulse:recentPulse,topAdjustment:decision.nextAdjustment.action,analytics:analytics,score:{our:Number(offense.points||0)+Number(tracker.ourScore||0),opponent:Number(defense.points||0)+Number(tracker.opponentScore||0)},possessionFocus:tracker.possessionFocus,analyticsBenchmarks:tracker.analyticsBenchmarks||null,possessions:tracker.possessions||{our:0,opponent:0},gameProgress:gameProgress};
}

function finishLiveGame(gameId, finalResult) {
  requireStaffCapability_("run_sessions");
  initializeLiveGameSheets_();
  const gameRecord = findLiveGameRecord_(gameId);
  requireLiveGameTeamAccess_(gameRecord.game.Team);
  if (String(gameRecord.game.Status || "") === "Completed") return getLiveGamePostgameReport(gameId);
  finalResult=finalResult||{};
  const finalOurScore=Number(finalResult.ourScore),finalOpponentScore=Number(finalResult.opponentScore);
  if(!Number.isInteger(finalOurScore)||finalOurScore<0||!Number.isInteger(finalOpponentScore)||finalOpponentScore<0){
    throw new Error("Enter both final scores before finishing the game.");
  }
  const isBasketball=String(gameRecord.game.Sport||"Basketball").toLowerCase()==="basketball";
  if(isBasketball&&finalOurScore===finalOpponentScore)throw new Error("A completed basketball game must have a winner. Confirm the final score after overtime.");
  const authoritativeResult=finalOurScore===finalOpponentScore?"Tie":finalOurScore>finalOpponentScore?"Win":"Loss";
  let tracker;
  let report;
  const lock=LockService.getScriptLock();lock.waitLock(10000);
  try{
    const current=findLiveGameRecord_(gameId);
    if(String(current.game.Status||"")==="Completed")return getLiveGamePostgameReport(gameId);
    tracker = getLiveGameTracker(gameId);
    report = tracker.objectives && tracker.objectives.length
      ? buildLiveGamePostgameReport_(tracker, getPreviousCompletedReports_(tracker.game.team))
      : buildOptionalTrackerPostgameReport_(tracker);
    report.analytics=tracker.analytics||report.analytics||{};
    report.possessionFocus=tracker.possessionFocus;
    const decision=buildLiveNextAdjustment_(report.analytics,tracker.scoutingWatchlist||[],report.recommendations||[],report.objectives||[]);report.scoutingWatchlist=decision.watchlist;report.nextAdjustment=decision.nextAdjustment;
    report.period=tracker.game.currentPeriod;
    report.analyticsBenchmarks=tracker.analyticsBenchmarks||report.analyticsBenchmarks||null;
    report.possessions=tracker.possessions||report.possessions||{our:0,opponent:0};
    report.finalScore={our:finalOurScore,opponent:finalOpponentScore};
    report.gameResult=authoritativeResult;
    if(typeof addLiveReviewToReport_==="function")addLiveReviewToReport_(report,tracker);
    report.game={gameId:tracker.game.gameId,gameDate:tracker.game.gameDate,team:tracker.game.team,opponent:tracker.game.opponent};
    const storedReport=compactStoredPostgameReport_(report,gameId);
    const now = new Date();
    current.sheet.getRange(current.rowNumber, current.cols.Status + 1).setValue("Completed");
    current.sheet.getRange(current.rowNumber, current.cols["Our Score"] + 1).setValue(finalOurScore);
    current.sheet.getRange(current.rowNumber, current.cols["Opponent Score"] + 1).setValue(finalOpponentScore);
    current.sheet.getRange(current.rowNumber, current.cols["Game Result"] + 1).setValue(authoritativeResult);
    current.sheet.getRange(current.rowNumber, current.cols["Final Report"] + 1).setValue(JSON.stringify(storedReport));
    current.sheet.getRange(current.rowNumber, current.cols["Completed At"] + 1).setValue(now);
    current.sheet.getRange(current.rowNumber, current.cols["Updated At"] + 1).setValue(now);
  }finally{lock.releaseLock();}
  try {
    logCoachIQAudit({action:"FINISH_LIVE_GAME", entityType:"Game", entityId:String(gameId),
      team:tracker.game.team, beforeValue:"Live", afterValue:{status:"Completed",result:authoritativeResult,ourScore:finalOurScore,opponentScore:finalOpponentScore,achieved:report.achieved,scored:report.scored}, success:true, error:""});
  } catch (auditError) { console.error("Game finished, but audit logging failed: " + auditError.message); }
  return report;
}

function buildOptionalTrackerPostgameReport_(tracker) {
  const analytics=tracker.analytics||{},offense=analytics.offense||{},defense=analytics.defense||{};
  const recommendations=[];
  if(tracker.game.analyticsEnabled){
    ((analytics.intelligence||{}).recommendations||[]).forEach(function(text){recommendations.push(text);});
    recommendations.push("Offense: "+(offense.ppp==null?"—":Number(offense.ppp).toFixed(2))+" PPP across "+Number(offense.possessions||0)+" possessions.");
    recommendations.push("Defense: "+(defense.ppp==null?"—":Number(defense.ppp).toFixed(2))+" PPP allowed across "+Number(defense.possessions||0)+" possessions.");
  }else recommendations.push("Game recorded without optional analytics or game-plan objectives.");
  return{checkpointType:"Postgame",headline:"Game Complete",objectives:[],recommendations:recommendations,
    trends:[],achieved:0,scored:0,analytics:analytics,possessions:tracker.possessions||{our:0,opponent:0}};
}

function getLiveGamePostgameReport(gameId) {
  requireStaffCapability_("run_sessions");
  initializeLiveGameSheets_();
  const record = findLiveGameRecord_(gameId);
  requireLiveGameTeamAccess_(record.game.Team);
  let report = parseLiveGameObject_(record.game["Final Report"], null);
  if(report&&report.snapshotId){const archived=readGameReportSnapshot_(gameId,"postgame",report.snapshotId);if(!archived)throw new Error("The saved full postgame report is unavailable.");report=archived;}
  if (!report) throw new Error("This game does not have a completed postgame report.");
  if(!report.analytics)report.analytics=buildLiveAnalyticsSummary_(getLiveAnalyticsPossessions_(gameId),Number(record.game["Current Period"]||1));
  if(!report.analyticsBenchmarks)report.analyticsBenchmarks=getLiveAnalyticsProgramBenchmark_(String(record.game.Team||""));
  if(!report.possessions)report.possessions={our:Number((report.analytics.offense||{}).possessions||0),opponent:Number((report.analytics.defense||{}).possessions||0)};
  if(!report.finalScore)report.finalScore={our:Number(record.game["Our Score"]||0),opponent:Number(record.game["Opponent Score"]||0)};
  if(!report.gameResult)report.gameResult=String(record.game["Game Result"]||"");
  if(!report.game)report.game={gameId:String(gameId),gameDate:formatLiveGameDate_(record.game["Game Date"]),team:String(record.game.Team||""),opponent:String(record.game.Opponent||"")};
  if(typeof refreshCompletedGameReview_==="function"&&String(record.game.Status)==="Completed")report=refreshCompletedGameReview_(report,record);
  return report;
}

function buildLiveGamePostgameReport_(tracker, previousReports) {
  const base = buildLiveGameCheckpointReport_(tracker, "Final");
  let achieved = 0;
  let scored = 0;
  base.objectives.forEach(function(row) {
    const objective = tracker.objectives.find(function(item) { return item.id === row.id; });
    row.outcome = row.status === "winning" ? "Achieved" : row.status === "even" ? "Even" : row.status === "behind" ? "Missed" : "Tracked";
    if (objective && objective.goalType !== "track") { scored++; if (row.status === "winning") achieved++; }
  });
  const trends = buildLiveGameTrends_(base.objectives, previousReports || []);
  return {checkpointType:"Postgame", headline:"Postgame Game-Plan Report", gameId:tracker.game.gameId,
    gameDate:tracker.game.gameDate, team:tracker.game.team, opponent:tracker.game.opponent,
    achieved:achieved, scored:scored, objectives:base.objectives, recommendations:base.recommendations,
    trends:trends, adjustments:tracker.planAdjustments || [], originalObjectives:tracker.originalObjectives || [],
    completedAt:formatLiveGameTimestamp_(new Date())};
}

function getPreviousCompletedReports_(team) {
  const sheet = (SpreadsheetApp.getActive() || getCoachIQSpreadsheet_()).getSheetByName(LIVE_GAMES_SHEET);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const values = sheet.getDataRange().getValues(); const headers = values.shift(); const cols = liveGameHeaderMap_(headers);
  return filterCoachIQRowsForCurrentSeason_(headers,values).filter(function(row) { return !isLiveGameArchived_(row,cols) && String(row[cols.Status] || "") === "Completed" && String(row[cols.Team] || "") === String(team); })
    .map(function(row) { return parseLiveGameObject_(row[cols["Final Report"]], null); }).filter(Boolean).slice(-10).reverse();
}

function buildLiveGameTrends_(currentObjectives, previousReports) {
  const trends = [];
  (currentObjectives || []).forEach(function(current) {
    const categoryKey = normalizeLiveGameCategoryKey_(current.categoryKey || current.label);
    let streak = current.status === "winning" ? 1 : current.status === "behind" ? -1 : 0;
    if (!streak) return;
    for (let index = 0; index < previousReports.length; index++) {
      const match = (previousReports[index].objectives || []).find(function(row) { return normalizeLiveGameCategoryKey_(row.categoryKey || row.label) === categoryKey; });
      if (!match || (streak > 0 && match.status !== "winning") || (streak < 0 && match.status !== "behind")) break;
      streak += streak > 0 ? 1 : -1;
    }
    if (Math.abs(streak) >= 2) trends.push(streak > 0
      ? current.label + " has been achieved in " + streak + " straight games."
      : current.label + " has been missed in " + Math.abs(streak) + " straight games.");
  });
  return trends.slice(0, 4);
}

function getLiveGameProgramTrends_(teamFilter) {
  initializeLiveGameSheets_();
  const sheet = (SpreadsheetApp.getActive() || getCoachIQSpreadsheet_()).getSheetByName(LIVE_GAMES_SHEET);
  if (!sheet || sheet.getLastRow() < 2) return {gamesAnalyzed:0,categories:[],alerts:[]};
  const values = sheet.getDataRange().getValues(); const headers = values.shift(); const cols = liveGameHeaderMap_(headers);
  const access = getCurrentStaffAccess_();
  const reports = filterCoachIQRowsForCurrentSeason_(headers,values).filter(function(row) {
    const team = String(row[cols.Team] || "");
    return !isLiveGameArchived_(row,cols) && String(row[cols.Status] || "") === "Completed" && (!teamFilter || team === String(teamFilter)) && (!access.configured || access.role === "Head Coach" ||
      !access.teams.length || access.teams.indexOf(team) >= 0);
  }).map(function(row) { return parseLiveGameObject_(row[cols["Final Report"]], null); }).filter(Boolean).slice(-10);
  const groups = {};
  reports.forEach(function(report) {
    const reportCategories = {};
    (report.objectives || []).forEach(function(row) {
      if (row.status === "neutral") return;
      const key = normalizeLiveGameCategoryKey_(row.categoryKey || row.label);
      const item = reportCategories[key] || (reportCategories[key] = {label:String(row.label || key),won:true,margins:[]});
      item.won = item.won && row.status === "winning";
      if (typeof row.margin === "number" && isFinite(row.margin)) item.margins.push(row.margin);
    });
    Object.keys(reportCategories).forEach(function(key) {
      const item = reportCategories[key]; const group = groups[key] || (groups[key] = {categoryKey:key,label:item.label,results:[],margins:[]});
      group.label=item.label; group.results.push(item.won ? 1 : 0); group.margins=group.margins.concat(item.margins);
    });
  });
  const categories = Object.keys(groups).map(function(key) {
    const group = groups[key]; const last3 = group.results.slice(-3); const last5 = group.results.slice(-5);
    const prior = group.results.slice(Math.max(0, group.results.length - 6), Math.max(0, group.results.length - 3));
    const recentRate = last3.length ? last3.reduce(function(sum,value){return sum+value;},0) / last3.length : 0;
    const priorRate = prior.length ? prior.reduce(function(sum,value){return sum+value;},0) / prior.length : recentRate;
    const direction = recentRate > priorRate ? "improving" : recentRate < priorRate ? "declining" : "stable";
    const achieved3 = last3.reduce(function(sum,value){return sum+value;},0);
    const achieved5 = last5.reduce(function(sum,value){return sum+value;},0);
    const averageMargin = group.margins.length ? Math.round(group.margins.reduce(function(sum,value){return sum+value;},0) / group.margins.length * 10) / 10 : null;
    return {categoryKey:key,label:group.label,tracked:group.results.length,last3:{achieved:achieved3,tracked:last3.length},
      last5:{achieved:achieved5,tracked:last5.length},averageMargin:averageMargin,direction:direction,
      summary:group.label + ": achieved in " + achieved3 + " of the last " + last3.length + " tracked games" +
        (averageMargin == null ? "." : "; average margin " + (averageMargin > 0 ? "+" : "") + averageMargin + ".")};
  }).sort(function(a,b) {
    const aRate=a.last5.tracked?a.last5.achieved/a.last5.tracked:1; const bRate=b.last5.tracked?b.last5.achieved/b.last5.tracked:1;
    return aRate-bRate || b.tracked-a.tracked;
  });
  const alerts = categories.filter(function(item){return item.last3.tracked >= 2 && item.last3.achieved <= Math.floor(item.last3.tracked / 2);})
    .slice(0,3).map(function(item){return item.label + " has been achieved in only " + item.last3.achieved + " of the last " + item.last3.tracked + " tracked games.";});
  return {gamesAnalyzed:reports.length,categories:categories.slice(0,8),alerts:alerts};
}

function buildLiveGameActions_(selectedStats, customStats) {
  const definitions = {
    two_point_shooting:[{id:"two_made",label:"2PT Made",group:"Scoring",points:2},{id:"two_missed",label:"2PT Miss",group:"Scoring",points:0}],
    three_point_shooting:[{id:"three_made",label:"3PT Made",group:"Scoring",points:3},{id:"three_missed",label:"3PT Miss",group:"Scoring",points:0}],
    free_throws:[{id:"free_throw_made",label:"FT Made",group:"Scoring",points:1},{id:"free_throw_missed",label:"FT Miss",group:"Scoring",points:0}],
    rebounds:[{id:"offensive_rebound",label:"Off. Rebound",group:"Possessions",points:0},{id:"defensive_rebound",label:"Def. Rebound",group:"Possessions",points:0}],
    turnovers:[{id:"turnover",label:"Turnover",group:"Possessions",points:0}],
    assists:[{id:"assist",label:"Assist",group:"Playmaking",points:0}],
    steals:[{id:"steal",label:"Steal",group:"Defense",points:0}],
    blocks:[{id:"block",label:"Block",group:"Defense",points:0}],
    fouls:[{id:"foul",label:"Foul",group:"Discipline",points:0}],
    paint_touches:[{id:"paint_touch",label:"Paint Touch",group:"Advanced",points:0}],
    deflections:[{id:"deflection",label:"Deflection",group:"Advanced",points:0}],
    charges:[{id:"charge_taken",label:"Charge Taken",group:"Advanced",points:0}],
    fast_break_points:[{id:"fast_break_2",label:"Fast Break +2",group:"Advanced",points:2},{id:"fast_break_3",label:"Fast Break +3",group:"Advanced",points:3}]
  };
  let actions = [];
  (selectedStats || []).forEach(function(statId) {
    if (definitions[statId]) actions = actions.concat(definitions[statId]);
  });
  (customStats || []).forEach(function(stat) {
    if ((selectedStats || []).indexOf(stat.id) >= 0) {
      actions.push({id:stat.id,label:stat.label,group:"Custom",points:0});
    }
  });
  return actions.map(function(action) {
    action.side = "Us";
    action.requiresPlayer = true;
    return action;
  });
}

function getLiveGameEvents_(gameId) {
  const sheet = (SpreadsheetApp.getActive() || getCoachIQSpreadsheet_()).getSheetByName(LIVE_GAME_EVENTS_SHEET);
  coachIQRecordedEventIdsForRequest_[String(gameId)]=[];
  if (!sheet || sheet.getLastRow() < 2) return [];
  const rows=sheet.getRange(2, 1, sheet.getLastRow() - 1, LIVE_GAME_EVENT_HEADERS.length).getValues();coachIQRecordedEventIdsForRequest_[String(gameId)]=rows.filter(function(row){return String(row[1]||"")===String(gameId);}).map(function(row){return String(row[0]||"");});
  return rows.filter(function(row) { return String(row[1] || "") === String(gameId) && row[11] !== true; })
    .map(function(row) {
      return {eventId:String(row[0] || ""), sequence:Number(row[2] || 0), timestamp:formatLiveGameTimestamp_(row[3]),
        period:Number(row[4] || 1), gameClock:String(row[5] || ""), side:String(row[6] || "Us"),
        playerId:String(row[7] || ""), eventType:String(row[8] || ""), value:Number(row[9] || 0),
        syncedAt:formatLiveGameTimestamp_(row[12])};
    });
}

function calculateLiveGameScore_(events) {
  const scoringValues = {two_made:2, three_made:3, free_throw_made:1};
  return (events || []).reduce(function(total, event) {
    const value=event.eventType===LIVE_GAME_SCORE_ADJUSTMENT_EVENT?Number(event.value||0):Number(scoringValues[event.eventType]||0);
    if(!value)return total;
    if (event.side === "Opponent") total.opponentScore += value;
    else total.ourScore += value;
    return total;
  }, {ourScore:0, opponentScore:0});
}

function updateLiveGameStateFromEvents_(gameRecord, period) {
  const totals = calculateLiveGameScore_(getLiveGameEvents_(gameRecord.game["Game ID"]));
  const sheet = gameRecord.sheet;
  sheet.getRange(gameRecord.rowNumber, gameRecord.cols.Status + 1).setValue("Live");
  sheet.getRange(gameRecord.rowNumber, gameRecord.cols["Current Period"] + 1).setValue(period);
  sheet.getRange(gameRecord.rowNumber, gameRecord.cols["Our Score"] + 1).setValue(totals.ourScore);
  sheet.getRange(gameRecord.rowNumber, gameRecord.cols["Opponent Score"] + 1).setValue(totals.opponentScore);
  sheet.getRange(gameRecord.rowNumber, gameRecord.cols["Updated At"] + 1).setValue(new Date());
}

function findLiveGameRecord_(gameId) {
  const sheet = (SpreadsheetApp.getActive() || getCoachIQSpreadsheet_()).getSheetByName(LIVE_GAMES_SHEET);
  const values = sheet.getDataRange().getValues();
  const headers = values[0];
  const cols = liveGameHeaderMap_(headers);
  for (let index = 1; index < values.length; index++) {
    if (String(values[index][cols["Game ID"]] || "") === String(gameId)) {
      const game = {};
      headers.forEach(function(header, column) { game[header] = values[index][column]; });
      return {sheet:sheet, rowNumber:index + 1, cols:cols, game:game};
    }
  }
  throw new Error("The selected game was not found.");
}

function liveGameHeaderMap_(headers) {
  const cols = {};
  (headers || []).forEach(function(header, index) { cols[String(header || "").trim()] = index; });
  return cols;
}

function requireLiveGameTeamAccess_(team) {
  const access = getCurrentStaffAccess_();
  if (!access.configured || access.role === "Head Coach" || access.capabilities.indexOf("manage_settings") >= 0) return;
  if (access.teams.length && access.teams.indexOf(String(team || "")) === -1) {
    throw new Error("You do not have access to this team's game.");
  }
}

function parseLiveGameJson_(value, fallback) {
  try {
    const parsed = JSON.parse(String(value || ""));
    return Array.isArray(parsed) ? parsed : fallback;
  } catch (error) {
    return fallback;
  }
}

function parseLiveGameObject_(value, fallback) {
  try {
    const parsed = JSON.parse(String(value || ""));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : fallback;
  } catch (error) { return fallback; }
}

function formatLiveGameDate_(value) {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return Utilities.formatDate(value, Session.getScriptTimeZone(), "yyyy-MM-dd");
  }
  return String(value || "");
}

function formatLiveGameTimestamp_(value) {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return Utilities.formatDate(value, Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm:ss");
  }
  return String(value || "");
}

function safeLiveGameValue_(value) {
  const text = String(value == null ? "" : value).trim();
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}
