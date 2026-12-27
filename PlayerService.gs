/**
 * ======================================
 * Player Service
 * ======================================
 */

const PLAYER_SHEET = "Players";

/**
 * Returns every player.
 */
function getPlayers() {

  const sheet = getCoachIQSpreadsheet_()
    .getSheetByName(PLAYER_SHEET);

  const values = sheet.getDataRange().getValues();

  values.shift();

  return values;

}
/**
 * Returns all players as JSON.
 */
function getPlayersForUI() {

  return filterPlayersForCurrentStaff_(getPlayers()).filter(player => player[7] !== "Archived");

}
/**
 * Updates an existing player.
 */
function requireRosterDestination_(access, player) {
  if (!access || !player) throw new Error("Check player and staff access.");
  if (access.configured && access.role !== "Head Coach" && !access.capabilities.includes("manage_settings")) {
    if ((access.teams.length && !access.teams.includes(cleanRosterValue_(player.team))) ||
        (access.positions.length && !access.positions.includes(cleanRosterValue_(player.position))))
      throw new Error("Choose a player within your assigned teams and position groups.");
  }
}

function updatePlayer(player) {
  const access = requireStaffCapability_("manage_roster");

  if (!player || !String(player.id || "").trim()) {
    throw new Error("Player ID is required.");
  }
  if (!String(player.firstName || "").trim() ||
      !String(player.lastName || "").trim()) {
    throw new Error("First Name and Last Name are required.");
  }
  requirePlayerAccess_(player.id);
  requireRosterDestination_(access,player);

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {

  const sheet = getCoachIQSpreadsheet_()
    .getSheetByName(PLAYER_SHEET);

  const data = sheet.getDataRange().getValues();

  for (let i = 1; i < data.length; i++) {

    if (data[i][0] == player.id) {

      const previousPlayer = {
        firstName: data[i][1],
        lastName: data[i][2],
        jersey: data[i][3],
        grade: data[i][4],
        team: data[i][5],
        position: data[i][6],
        status: data[i][7]
      };

      sheet.getRange(i + 1, 2, 1, 7).setValues([[
        player.firstName, player.lastName, player.jersey, player.grade,
        player.team, player.position, player.status
      ]]);

      try {
        logCoachIQAudit({
          action: "UPDATE_PLAYER",
          entityType: "Player",
          entityId: player.id,
          team: player.team || previousPlayer.team || "",
          beforeValue: previousPlayer,
          afterValue: {
            firstName: player.firstName,
            lastName: player.lastName,
            jersey: player.jersey,
            grade: player.grade,
            team: player.team,
            position: player.position,
            status: player.status
          },
          success: true,
          error: ""
        });
      } catch (auditError) {
        console.error("Player updated, but audit logging failed: " + auditError.message);
      }

      return player.id;

    }

  }

  throw new Error("Player not found: " + player.id);

  } finally {
    lock.releaseLock();
  }

}
/**
 * Returns the next available Player ID.
 */
function getNextPlayerId() {

  const players = getPlayers();

  if (players.length === 0) {
    return "P001";
  }

  const lastId = players[players.length - 1][0];

  const number = parseInt(lastId.replace("P", ""), 10) + 1;

  return "P" + String(number).padStart(3, "0");

}
/**
 * Adds a new player.
 */
function addPlayer(player) {
  requireRosterDestination_(requireStaffCapability_("manage_roster"),player);

  const sheet = getCoachIQSpreadsheet_()
    .getSheetByName(PLAYER_SHEET);

  sheet.appendRow([
    player.id,
    player.firstName,
    player.lastName,
    player.jersey,
    player.grade,
    player.team,
    player.position,
    player.status
  ]);

  try {
    logCoachIQAudit({
      action: "ADD_PLAYER",
      entityType: "Player",
      entityId: player.id,
      team: player.team || "",
      beforeValue: "Player did not exist",
      afterValue: {
        firstName: player.firstName,
        lastName: player.lastName,
        jersey: player.jersey,
        grade: player.grade,
        team: player.team,
        position: player.position,
        status: player.status
      },
      success: true,
      error: ""
    });
  } catch (auditError) {
    console.error("Player added, but audit logging failed: " + auditError.message);
  }

}

/**
 * Validates and imports a roster in one batch without overwriting players.
 */
function importPlayers(roster, gameDay) {
  const access = requireStaffCapability_("manage_roster");
  if (gameDay && !["Head Coach","Owner setup"].includes(access.role)) throw new Error("Ask your head coach to add GameDay players.");

  if (!Array.isArray(roster) || roster.length === 0) {
    throw new Error("No players were provided for import.");
  }

  if (roster.length > 500) {
    throw new Error("A roster import is limited to 500 players at a time.");
  }

  roster.forEach(p=>requireRosterDestination_(access,p));
  // Never begin this high-volume write unless the current workbook is safe.
  createCoachIQSafetyBackup_("Before roster import");

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const sheet = getCoachIQSpreadsheet_().getSheetByName(PLAYER_SHEET);

    if (!sheet) {
      throw new Error("The Players sheet was not found.");
    }

    const cols = getColumnMap(PLAYER_SHEET);
    ["Player ID", "First Name", "Last Name", "Jersey Number", "Grade",
      "Team", "Position", "Status"].forEach(function(header) {
      if (!cols[header]) {
        throw new Error("The Players sheet is missing the " + header + " column.");
      }
    });

    const lastColumn = sheet.getLastColumn();
    const existing = sheet.getLastRow() > 1
      ? sheet.getRange(2, 1, sheet.getLastRow() - 1, lastColumn).getValues()
      : [];
    if (gameDay) validateGameDayRoster_(roster, existing, cols);
    const existingNames = {};
    let highestId = 0;

    existing.forEach(function(row) {
      const id = String(row[cols["Player ID"] - 1] || "");
      const idNumber = Number(id.replace(/^P/i, ""));
      if (!isNaN(idNumber)) {
        highestId = Math.max(highestId, idNumber);
      }

      const key = buildPlayerImportKey_(
        row[cols["First Name"] - 1],
        row[cols["Last Name"] - 1],
        row[cols["Team"] - 1]
      );
      if (key) {
        existingNames[key] = true;
      }
    });

    const settings = getCoachIQSettings();
    const validTeams = settings.teams || [];
    const validPositions = settings.positions || [];
    const validStatuses = settings.statuses || [];
    const importNames = {};
    const skipped = [];
    const errors = [];
    const normalized = [];

    roster.forEach(function(player, index) {
      const rowNumber = index + 2;
      const firstName = cleanRosterValue_(player.firstName);
      const lastName = cleanRosterValue_(player.lastName);
      const team = cleanRosterValue_(player.team);
      const position = cleanRosterValue_(player.position);
      const status = cleanRosterValue_(player.status) || "Active";

      if (!firstName || !lastName) {
        errors.push("Row " + rowNumber + ": First Name and Last Name are required.");
        return;
      }

      const key = buildPlayerImportKey_(firstName, lastName, team);
      if (existingNames[key] || importNames[key]) {
        skipped.push({
          rowNumber: rowNumber,
          name: firstName + " " + lastName,
          team: team
        });
        return;
      }

      if (team && validTeams.length && validTeams.indexOf(team) === -1) {
        errors.push("Row " + rowNumber + ": Team '" + team + "' is not in CoachIQ Settings.");
      }
      if (position && validPositions.length && validPositions.indexOf(position) === -1) {
        errors.push("Row " + rowNumber + ": Position '" + position + "' is not in CoachIQ Settings.");
      }
      if (status && validStatuses.length && validStatuses.indexOf(status) === -1) {
        errors.push("Row " + rowNumber + ": Status '" + status + "' is not in CoachIQ Settings.");
      }

      importNames[key] = true;

      normalized.push({
        firstName: firstName,
        lastName: lastName,
        jersey: cleanRosterValue_(player.jersey),
        grade: cleanRosterValue_(player.grade),
        team: team,
        position: position,
        status: status
      });
    });

    if (errors.length) {
      throw new Error(errors.slice(0, 20).join("\n") +
        (errors.length > 20 ? "\nAdditional errors were omitted." : ""));
    }

    const rows = normalized.map(function(player) {
      highestId += 1;
      const row = new Array(lastColumn).fill("");
      row[cols["Player ID"] - 1] = "P" + String(highestId).padStart(3, "0");
      row[cols["First Name"] - 1] = safeRosterSheetValue_(player.firstName);
      row[cols["Last Name"] - 1] = safeRosterSheetValue_(player.lastName);
      row[cols["Jersey Number"] - 1] = safeRosterSheetValue_(player.jersey);
      row[cols["Grade"] - 1] = safeRosterSheetValue_(player.grade);
      row[cols["Team"] - 1] = safeRosterSheetValue_(player.team);
      row[cols["Position"] - 1] = safeRosterSheetValue_(player.position);
      row[cols["Status"] - 1] = safeRosterSheetValue_(player.status);
      return row;
    });

    if (rows.length) {
      if(gameDay)sheet.getRange(sheet.getLastRow()+1,cols["Jersey Number"],rows.length,1).setNumberFormat("@");
      sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, lastColumn)
        .setValues(rows);
    }

    const result = {
      imported: rows.length,
      skipped: skipped.length,
      firstPlayerId: rows.length ? rows[0][cols["Player ID"] - 1] : "",
      lastPlayerId: rows.length ? rows[rows.length - 1][cols["Player ID"] - 1] : ""
    };

    try {
      const importedTeams = normalized.map(function(player) {
        return player.team;
      }).filter(function(team, index, teams) {
        return team && teams.indexOf(team) === index;
      });

      logCoachIQAudit({
        action: "IMPORT_PLAYER_ROSTER",
        entityType: "Roster Import",
        entityId: result.firstPlayerId && result.lastPlayerId
          ? result.firstPlayerId + ":" + result.lastPlayerId
          : "NO_NEW_PLAYERS",
        team: importedTeams.join(", "),
        beforeValue: {
          existingPlayers: existing.length
        },
        afterValue: {
          submitted: roster.length,
          imported: result.imported,
          skippedDuplicates: result.skipped,
          firstPlayerId: result.firstPlayerId,
          lastPlayerId: result.lastPlayerId
        },
        success: true,
        error: ""
      });
    } catch (auditError) {
      console.error("Roster imported, but audit logging failed: " + auditError.message);
    }

    return result;
  } finally {
    lock.releaseLock();
  }
}

// Run under the import lock so two simultaneous pastes cannot take one jersey.
function validateGameDayRoster_(roster, existing, cols) {
  const team=cleanRosterValue_(roster[0].team);
  const numbers=new Set();
  const players=existing.filter(r=>cleanRosterValue_(r[cols.Team-1])===team && r[cols.Status-1]!=="Archived");
  const number=v=>cleanRosterValue_(v).replace(/^#/,"");
  players.forEach(row=>numbers.add(number(row[cols["Jersey Number"]-1])));
  if (players.length+roster.length>20) throw new Error("GameDay supports 20 players. Review existing entries in Players.");
  for(const p of roster){
    const jersey=cleanRosterValue_(p.jersey);
    if(!team||cleanRosterValue_(p.team)!==team||!/^\d{1,3}$/.test(jersey))throw new Error("Check each team and jersey number.");
    if(numbers.has(jersey))throw new Error("#"+jersey+" is already on this team. Refresh the roster and review the number.");
    numbers.add(jersey);
  }
}

function cleanRosterValue_(value) {
  return String(value == null ? "" : value).trim();
}

function safeRosterSheetValue_(value) {
  const cleaned = cleanRosterValue_(value);
  return /^[=+\-@]/.test(cleaned) ? "'" + cleaned : cleaned;
}

function buildPlayerImportKey_(firstName, lastName, team) {
  const name = (cleanRosterValue_(firstName) + "|" +
    cleanRosterValue_(lastName) + "|" + cleanRosterValue_(team))
    .toLowerCase();
  return name === "||" ? "" : name;
}
/**
 * Archives a player.
 */
function archivePlayer(playerId) {
  requireStaffCapability_("manage_roster");
  requirePlayerAccess_(playerId);

  const sheet = getCoachIQSpreadsheet_()
    .getSheetByName(PLAYER_SHEET);

  const data = sheet.getDataRange().getValues();

  for (let i = 1; i < data.length; i++) {

    if (data[i][0] == playerId) {

      const previousStatus = data[i][7] || "Active";
      const playerName = String(data[i][1] || "") + " " + String(data[i][2] || "");
      const team = data[i][5] || "";

      // Column 8 = Status
      sheet.getRange(i + 1, 8).setValue("Archived");

      try {
        logCoachIQAudit({
          action: "ARCHIVE_PLAYER",
          entityType: "Player",
          entityId: playerId,
          team: team,
          beforeValue: {name: playerName.trim(), status: previousStatus},
          afterValue: {name: playerName.trim(), status: "Archived"},
          success: true,
          error: ""
        });
      } catch (auditError) {
        console.error("Player archived, but audit logging failed: " + auditError.message);
      }

      return playerId;

    }

  }

  throw new Error("Player not found: " + playerId);

}
function getPlayersByTeams(selectedTeams){

  const sheet = getCoachIQSpreadsheet_()
    .getSheetByName(PLAYER_SHEET);

  const headers = sheet
    .getRange(1,1,1,sheet.getLastColumn())
    .getValues()[0];

  const cols = getColumnMap("Players");

  const data = sheet
    .getRange(2,1,sheet.getLastRow()-1,sheet.getLastColumn())
    .getValues();

  return filterPlayersForCurrentStaff_(data)
    .filter(function(row){

      return selectedTeams.includes(
               row[cols["Team"] - 1]
             ) &&
             row[cols["Status"] - 1] === "Active";

    })
    .map(function(row){

      return rowToObject(headers,row);

    });

}
/**
 * Returns a player by Player ID.
 */
function getPlayer(playerId){

  const sheet = getCoachIQSpreadsheet_()
    .getSheetByName(PLAYER_SHEET);

  const headers = sheet
    .getRange(1,1,1,sheet.getLastColumn())
    .getValues()[0];

  if (sheet.getLastRow() < 2) {
  return null;
}
  const data = sheet
    .getRange(2,1,sheet.getLastRow()-1,sheet.getLastColumn())
    .getValues();

  for(let i = 0; i < data.length; i++){

    const player = rowToObject(headers,data[i]);

    if(player["Player ID"] == playerId){

      return player;

    }

  }

  return null;

}
function testGetPlayer(){

  Logger.log(

    JSON.stringify(

      getPlayer("P001"),

      null,

      2

    )

  );

}
/**
 * Returns complete player data for the profile.
 */
function getPlayerProfile(playerId){

  const insight = getPlayerInsight(playerId);

  const seasonStats = getPlayerSeasonStatsByPlayer(playerId);

  const trend = insight.trend;

let strongestCategory = "";
let weakestCategory = "";

let highest = -1;
let lowest = 999;

Object.keys(trend).forEach(function(category){

  const avg = Number(trend[category].average);

  if(isNaN(avg)){
    return;
  }

  if(avg > highest){
    highest = avg;
    strongestCategory = category;
  }

  if(avg < lowest){
    lowest = avg;
    weakestCategory = category;
  }

});

  const settings = getCoachIQSettings();

const maxScore =
  settings.maxCategoryScore ||
  settings.maxScore ||
  5;

const overallScore = calculateOverallPlayerGrade(playerId);
const culturePointTotal = getPlayerPoints(playerId);
const evaluationPoints = Number(
  getLeaderboardEvaluationPoints_()[String(playerId)] || 0
);
const pointSummary = combinePlayerPointTotals_(
  culturePointTotal,
  getPositivePoints(playerId),
  getNegativePoints(playerId),
  evaluationPoints
);

return {

  player: insight.player,

  attendance: insight.attendance,

  trend: insight.trend,

  history: insight.history,

  timeline: insight.timeline,

  summary: insight.summary,

  season: seasonStats,

strengths: {
  strongest: strongestCategory,
  weakest: weakestCategory,
  strongestScore: highest,
  weakestScore: lowest
},

  overallGrade: Number(overallScore.toFixed(1)),

  overallLabel:
overallScore >= 4.5 ? "Elite" :
overallScore >= 4.0 ? "Excellent" :
overallScore >= 3.5 ? "Very Good" :
overallScore >= 3.0 ? "Good" :
overallScore >= 2.5 ? "Developing" :
overallScore >= 2.0 ? "Needs Improvement" :
"Critical",

overallStars:
Math.round(overallScore),

maxScore: maxScore,

  points: {
    total: pointSummary.total,
    positive: pointSummary.positive,
    negative: pointSummary.negative,
    culturePoints: pointSummary.culturePoints,
    evaluationPoints: pointSummary.evaluationPoints,
    breakdown: getPointBreakdown(playerId),
    history: getPointHistory(playerId)
  }

};

}

/**
 * Browser-safe player profile endpoint. The response wrapper prevents an
 * empty Apps Script response from being mistaken for a valid profile.
 */
function getPlayerProfileForUI(playerId){

  if(!playerId){
    throw new Error("Player ID is required.");
  }

  const profile = getPlayerProfile(playerId);

  if(!profile || !profile.player){
    throw new Error("No player profile data was returned for " + playerId + ".");
  }

  const serialized = JSON.stringify(profile, function(key, value){
    if(typeof value === "number" && !isFinite(value)){
      return null;
    }

    return value;
  });

  if(!serialized){
    throw new Error("Player profile could not be serialized for " + playerId + ".");
  }

  return {
    ok: true,
    profile: JSON.parse(serialized)
  };

}
function calculateOverallPlayerGrade(playerId){

  const trend = calculatePlayerTrend(playerId, 5);

  const values = Object.values(trend)
    .filter(t => typeof t.average === "number")
    .map(t => t.average);

  if(values.length === 0){
    return 0;
  }

  return Number(
    (
      values.reduce((a,b)=>a+b,0) /
      values.length
    ).toFixed(1)
  );

}
function testPlayerProfile(){

  Logger.log(

    JSON.stringify(

      getPlayerProfile("P001"),

      null,

      2

    )

  );

}
function updatePlayerSeasonStats(sessionId){

  Logger.log("Rebuilding Player Season Stats");

  const evaluationData = getPracticeEvaluations();

  Logger.log(evaluationData);

}
function testOverallGrades(){

  Logger.log("P001: " + calculateOverallPlayerGrade("P001"));
  Logger.log("P002: " + calculateOverallPlayerGrade("P002"));
  Logger.log("P003: " + calculateOverallPlayerGrade("P003"));

}