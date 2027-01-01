# CoachIQ · Coach guide

## Competition rehearsal · Phases 21 and 22

Open **Settings → Two-iPad gym check** on a phone, or print it. Use a separate fictional program. The lead signs in. The manager stays signed out and chooses Pair iPad. Run the ten steps, record four periods on both screens and complete the staff and recovery checks. Download the results before changing browsers. Marks are self-reported, expire after a day and do not authorize a final.

**Shared game** · Numbers added in Rotation stay in Quick sub on the same open board. Save a program roster to make names available across devices. For a final, open Box score → Review final or Game settings. Check scorebook is optional. If you start comparing, finish or correct the entries before posting. Clear entries discards only the comparison. Verify Synced on every device. Only the assigned lead can post.

**After the game** · In the report audience menu, choose Quick coach report and Download PDF for a scoring summary, or use the full coach report for player lines. Check any coverage warnings first. Use the player audience for sharing with players.

**First time here?** Tap **Larger buttons** on the sign-in screen if needed. Tap **Try a practice game** to learn with sample teams. For a real game, coaches sign in. Managers who have an iPad assignment can stay signed out and tap **Pair iPad**.

**Find game or tool** accepts an opponent, a date like 3/14, “tomorrow” or a question like “How do I upload my roster?” Tap the matchup for the schedule or use the button beside it to open the tracker, shared stats or report when available. **Clear filters** in History brings back all teams and final scores.

**Remove a game** · The program owner can tap **Remove game** on Home, Game Day or History. Check the teams, date, tip time and score. Choose **Keep game** to cancel. Removal is permanent for the program. It does not erase copies saved on other devices. Stop all tracking and sync every iPad first.

**Already live?** Follow the [production release steps](PRODUCTION.md) after merging. Finish syncing every device before updating. Update Firestore rules and Hosting together for the Football Playbook. Then reopen online and check **LIVE 36F** on every device. No data migration is required.

**Settings → Customize Home** keeps the team motto, optional season dates and up to three goals. Set the dates to filter the record strip. Without dates it counts all posted finals.

**Settings → Athlete page** lets the owner choose a team, write an update, add a reminder and optionally include one game. Review the preview and confirm before sharing. Anyone with the link can read and forward it without an account. Use only school-approved information. Never include private details. Updating renews the same link for seven days. Schedule changes require a manual update. Players should refresh the page. Revoke a link to block new reads. Saved copies and already open pages may remain. Expired records stay in Firestore until the owner removes them.

**My Home & shortcuts** saves up to four favorites and optional hidden sections per account, program and browser on this device. Restore them under **Settings → Customize Home**. Leave all four shortcuts empty for the default row. Staff only see features they have permission to use.

**Players → open a profile → Edit player card** lets the owner add an approved headshot, height and role. Results staff can see and print these cards. Remove old headshots here before retiring a player. Identity and portraits are separate Firestore records. Include them in database backups.

**History → Score graphic** previews a square PNG for a posted final. Check names, scores and image permissions before sharing. The image includes the score, date, team names, level and marks. It excludes player profiles, private notes and coaching messages. Downloading does not publish anything.

Open **Home → Photos & logos** as the program owner. Choose a wide school-approved team photo, your logo or an opponent logo. All levels supplies a default. A selected level overrides it. Opponent names match the schedule ignoring case and repeated spaces. Members can view images and only the owner can change them. The private teamMedia subcollection is part of Firestore backups. Downloaded game reports are not media backups. Remove outdated photos in the same editor.

For online suggestions choose Our logo or Opponent logo. The search starts only on Find logos. Refine the name with a city or state without editing the schedule. The browser makes anonymous requests directly to English Wikipedia, Wikimedia Commons and Wikimedia image hosting. Inspect the source and confirm permission before choosing Approve & save logo. A result is a candidate, not proof of school identity or licensing. Upload a file if the sources have no matching art or are blocked. Approved images use the same private storage as uploads. No API key is required.

## Shared game day

- **Play log → Correct** lets the active lead with results access fix team, jersey, shot result or value before posting. Review the projected score. Saving needs a current online board. If another entry arrives, reopen the play. The original period, time, shot pin and author stay attached. Use **Corrected** to review prior credits. Use Undo for duplicates.
- **Game settings → 4 min OT / 5 min OT** starts a paused overtime when tied from period two onward. Choose it at the end of regulation or a tied overtime according to competition rules. Use Next period for regular periods.
- On return from sleep, the sync badge checks this station against the server. Tap **Check sync** and compare revisions, plans and pending uploads on every device. A stale offline undo needs manual review if the play changed. Keep the tab open until uploads finish.
- The emulator workflow runs two separate touch browsers through regulation and double overtime. It compares each book and exported player points. Also test sleep, Safari session retention and gym connectivity on physical devices before competition.

## Program walkthrough

Open **Home → Program walkthrough**, also available under Staff and Settings. Pick a matchup. The program checklist follows your permissions. It saves manual rehearsal progress locally for this release, account, season, matchup and assignment version. A new plan starts a fresh checklist. The connection banner checks the schedule, the signed-in user's local queue and published scoring duties. It cannot verify the manager's connection or school approval.

1. Owner · Review teams, roster, schedule and staff permissions. Share invitations privately. Approve verified accounts individually. For a game-only manager, use Assign stats and the pairing code instead.
2. Choose one tracker or publish shared entry before recording plays. Review the attached roster count and **Station duties**. Use **Save staff briefing** for role instructions without identifiers, account links or manager names.
3. Each operator · Tap **My assignments** in Entry for instructions specific to your controls. Check the official book and every station before advancing. Pause and use paper if saving fails.
4. After posting · Compare History with the official result, check backups, then use the season and player views. Follow school retention procedures for downloaded files.

The live board reuses a single calculation on repeated reads of the same immutable snapshot, queue and rejection state. No shared cache crosses games. The test suite checks optimistic plays, undo, rejection, plan changes and replacement snapshots. Schedule date formatting reuses the three US calendar formatters.

## Before tipoff

1. Open **Settings → Device checks → Run checks** online. Compare This screen and Hosting. A waiting browser update can also require all synced tabs to close. Never refresh a tab holding unsent plays.
2. Pair the second iPad and tap **Synced** on each. Verify Local saving passed, Server confirmed, matching game, plan, revision and no pending plays. **This iPad** lists duties and offers a device report without player, score or game identifiers. Successful local writes do not guarantee future storage availability.
3. **Focus** widens the entry pad and puts recent plays below it. Select a jersey to see points, rebounds, assists, individual fouls and turnovers. Four or more personal fouls get an amber flag. This is a reminder, never a disqualification rule. Clear the jersey for team totals.
4. A manager with shot locations and other stats can use **Map latest**. The full queue is under the stat buttons. A location-only station can map directly from the queue.
5. Keep the tab open during outages. Review pending plays, reconnect and compare both stations before changing assignments or quarters. The close warning is best effort. Safari may suspend or close a tab without asking. After a warning, verify the play log before re-entering anything.

Period changes and empty-period undo now check the plan, revision, game status and clock in a Firestore transaction. An intervening write cancels a stale request. Wait for the next period to appear on both screens before resuming. The UI cannot see another device's offline queue.

## Courtside changes

The on-court line names the selected team. Each iPad keeps its own selection. The latest unmarked shot stays visible and **Earlier attempts** holds the rest. Reselect a jersey to credit another play immediately, even for the same player. A second tap with no new selection within 400 ms is ignored.

Pause the lead clock and check **Synced** on each device before advancing. The lead checks its own connection and queue. It cannot detect an offline manager's unsent plays. An accidental period can be undone before any subsequent active play. Under **Box score → Compare scorebook**, numbers stay in memory while you visit Play log on the same board. **Clear entries** resets the comparison. Closing the board, refreshing or republishing assignments ends the draft. If an entered book differs, the final confirmation points back to Box score.

## Automated rehearsal

The Firebase workflow runs `scrimmage.py` from `offline-smoke.py`. Two isolated 1024 × 768 Chromium touch contexts use demo Auth and Firestore. The coach pairs an anonymous manager, starts and pauses the clock each period, swaps #4 for #5, moves foul duty at halftime and posts the final. The test covers a shot location, offline entries during live scoring, a corrected rebound, four server comparisons, 18 book values, 11 player scoring lines, exported team totals and manager access ending. Expected cumulative scores are 17–15, 31–32, 51–44 and 68–60. The clock runs at real speed during accelerated entry. Use the gym check for Safari, battery, sleep and actual Wi-Fi.

## School branding

Open your existing program and choose **Settings → School branding** as the owner. Pick a palette or use the color swatches and hex fields. Enter a short monogram or upload a square PNG, JPEG or WebP under 5 MB. The logo takes priority. Preview changes, then save. Other staff receive the saved identity with their program. Reopen an existing player profile, tracker or report to refresh its artwork. No roster import or migration is required. Publish assignments to send colors to paired managers. The palette travels with the game, so a manager needs no access to the private program record.

## Pilot deployment

**Use the block below for the pilot only.** For a new school project, start with [School project setup](SCHOOL.md), then follow [Production and recovery](PRODUCTION.md).

**One-time pairing setup.** In [Firebase Authentication](https://console.firebase.google.com/project/coachiq-development-c5e14/authentication/providers), open **Sign-in method → Add new provider → Anonymous → Enable → Save**. Keep existing sign-in providers enabled. Managers do not type credentials. Firebase creates an anonymous session for the manager’s browser. Standard staff sign-in and email invitations work independently.

Upgrade the existing 8C.1 development project after merging. Run in Google Cloud Shell with the same account as last time. This publishes the development Hosting site and replaces its Firestore rules. It leaves the original tracker, Apps Script and Sheets alone. No separate Firebase login is needed when Cloud Shell already has access.

```sh
workdir=$(mktemp -d) &&
git clone --depth 1 https://github.com/CoachCDubb/CoachIQIQ.git "$workdir/coach" &&
cd "$workdir/coach/foundation" &&
npm ci && npm run build &&
node verify-release.js coachiq-development-c5e14 &&
npx firebase deploy --project coachiq-development-c5e14 --only firestore:rules,hosting &&
node verify-release.js coachiq-development-c5e14 . --hosted
```

Look for **All 17 hosted files match**. If Hosting is still propagating, wait and repeat only the last line from the same directory. This verifies the public files. Test permissions and sync separately.

Use [Full scrimmage](https://coachiq-development-c5e14.web.app/ipad-check.html) below the ten gym checks. Run the four-period example on two iPads before a live scrimmage with a paper book. Staff with Results can use **Box score → Compare scorebook** on a shared game. Each side needs separate period points and the total score. Optional totals can be compared in pairs. Entries stay in the open check. The text download omits names and accounts.

## Return to your program

Sign in on the same site with the original coach account. Check the program switcher at the top before creating anything. Select your existing program and choose **Settings → My program → Open this program by default**. Repeat on each personal device. Use **Players → Season rollover** for a new season. If you cannot find the program, verify the project under Account & privacy and check membership with the owner. A new Firebase project starts empty.

For a fresh setup use **+ Program**, enter school, season and first team, then open **Settings → My program** for branding, extra teams, the roster template, schedule and staff. Use fictional data on the pilot. Use **Settings → Backup & recovery** to review a single tracker or check the shared board before switching devices.

## Set up the season

Owners can open **Game Day → Season setup** or **Settings → My program → Season setup**. Add at least one team first. For a new year, complete Season rollover in Players before importing. Choose a team and upload the editable Excel roster, paste the schedule, or do both. Use the current roster download in Players when editing existing players by ID. Blank team cells use the selected team.

Copy up to 60 rows from three spreadsheet columns, or paste text like this.

```text
Date,Opponent,Site
11/12/2027,East,Home
2027-11-15,Central,Away
11/18/2027,North,Neutral
```

Review the teams, dates, sites and players. Save once while online. A roster version conflict or failed game write cancels the entire transaction. Existing matchups on the same date stay unchanged. Add intentional doubleheaders manually. Avoid scheduling manually on another device during import. If interrupted, reopen setup and review again. After saving choose **Open Game Day → Assign stats** for your first game.

## Verify the release

1. Finish syncing existing sessions before updating. Close all GameDay tabs, reopen [GameDay](https://coachiq-development-c5e14.web.app/) online and check **PILOT 36F**. Run **Settings → Device checks** on the lead device. This remains the development project.
2. **Head coach** · Create a program, add a team and schedule a test game. Under **Game Day** use **Assign stats** and publish the setup. The first upcoming basketball game has a device check shortcut.
3. **Game manager** · Stay signed out. Tap **Pair iPad** and show the current code to the head coach. The coach enters it under the published manager assignment. Never put a pairing code in a support message.
4. **Existing staff** · Use **More → Copy staff game link** on a matchup. Open the link in another browser and sign in with an approved staff account. It selects the program, clears the team filter and highlights the game. This link grants no access. **Find game** or Ctrl/⌘ K searches all teams in the selected program. Try an opponent, date, team name, shared or final.
5. **Recovery** · If the schedule fails, use Retry. If this browser reports local changes, open the indicated board with the original account. Check the play log and get every station synced. The warning only covers the current program and staff account on this browser. A manager must check their own station.
6. **Launch decision** · Repeat the two-device rehearsal and shadow a full scrimmage with a paper book. Compare scoring by period, player credits, substitutions, fouls and the posted report. Resolve mismatches before relying on the app. Confirm school privacy approval, staff permissions, retention, backup recovery and production Firebase configuration before wider use.

## Plan and run practice

Open **Practice** online. Choose the team, season and calendar date. Pick a focus and gym time, then tap **Build plan**. Review the draft before saving. **New practice** still opens the original editable starter. **Game insights → Analyze finals** can draft a plan from recurring findings when you have Results access and enough comparable finals.

- Adjust **Total minutes → Fit time** to redistribute time across blocks. Tap a block in the agenda to jump to it. Drag by the handle or use Move up and Move down. Print plan keeps attendance, recap and recorded reps off the handout.
- **Run practice** keeps time on the current device. Switch blocks to pause, tap +1 minute for extra work, or mark a block done. Timer state ends when you leave. Use Success and Miss for team reps. Save session before leaving. Mark the session Completed for rep totals by drill name under Attendance.
- **Development** requires both Practice and Development access. The follow-up list and skill changes use the selected team and season. Goal history follows the player across teams. A player’s suggested 60-minute practice copies a generic skill theme only.
- **Ten-rep test** records a private baseline. Choose a target above the observed score and save, then use Retest to measure the same task again. Use New goal for custom measurements. Check entries before saving because readings are permanent.

**Deploy both Firestore rules and Hosting with the command above.** The new rules allow immutable shooting workouts for staff with both Practice and Development. No migration is needed.

## Weekly planning and development reports

- Open **Practice → Calendar** and choose the week, then **Plan week**. Set the common start time and location. Each available day starts as Rest. Tap a suggestion or select a focus and length. Review the total and tap **Schedule week**. The selected sessions save together and can be edited individually. Past dates, listed games and non-cancelled practice days are skipped. Check the calendar again if staff are scheduling at the same time.
- The planner suggests 45 minutes near games and 90 minutes otherwise. Away from games, a decline of at least ten percentage points in the same named library drill can suggest its skill. The planner compares the last two qualifying dates in the prior 14 days with at least ten attempts each. Use comparable drills and scoring conditions.
- In **Development**, choose an active player and **Shooting workout**. Pick a range before the first shot. Tap the spot and use Make or Miss. Every five attempts at a spot advances to the next one. Undo corrections before saving. Save up to 300 attempts per workout. The diagram shows station totals, not exact shot coordinates. A spot needs five attempts for a lowest-rate callout.
- **Position program** offers four 45-minute team drafts. Check the track, especially for players covering multiple positions. **Season review** saves a private skill evaluation with a strength, priority and action.
- **Player report** shows the selected player, team and season. Staff with Results can use **Compare games** for complete score-matched finals. The app includes linked player IDs for the selected season. Under **Confirm shared games**, check the season and player yourself before choosing each line. Shared final logs lack permanent player IDs. Selections last only for the current report. Game 2PT includes shots at the rim. The printout includes goal titles and results. Review for privacy and keep the report with authorized staff.

## Rehearse before tipoff

After deploying, look for **PILOT 36F** on both tablets. On the lead, open **Settings → Device checks → Open two-iPad gym check**. You can also [open the checklist on your phone](https://coachiq-development-c5e14.web.app/ipad-check.html). Use a separate test program. The checklist walks through a 3–1 test final and saves manual marks on this browser. Reset before each run.

Tap **Synced** on each board while entry is paused. The badge describes the local listener and upload queue. **Compare iPads** performs fresh server reads of the board and assignment plan. Confirm the same game, plan, score, revision and zero pending on every device. The confirmation expires after 30 seconds or when you leave the tab. Tap **Check again** after returning. These are point-in-time checks. The lead cannot see another iPad’s unsent plays.

### Additional recovery drills

Use a test game with sample rosters on the actual gym network. Reload the updated site on each iPad. Set automatic date and time. Keep a separate paper book.

1. In **Device Setup**, assign scoring and substitutions to the lead and rebounds and fouls to a second iPad. Enter starters. Verify both iPads see a made three, a substitution and an opponent foul in the same period.
2. Turn off Wi-Fi on the second iPad. Keep the board open. Record a rebound there and a free throw on the lead. **Review pending plays** shows what is waiting locally. A downloaded list is for manual reconciliation only. Treat it as confidential and remove it after review.
3. Reconnect. Both devices should show **Synced**, matching totals and each play once. Have the lead undo the other operator’s rebound offline. Reopen online in the same browser and session. Verify the correction on both screens. Avoid clearing browser data or signing out with changes pending.
4. Change an assignment while a test play is offline. Compare any flagged entry with **Play log** before discarding it and reenter missing plays under the current assignment. Only set aside damaged entries after checking the paper book. Their local backup does not sync.
5. Pause the clock. Check **Synced** on *every* device before posting. The lead cannot see offline queues on other iPads. In **Game settings**, compare **Score check** by period with the official book. Check jersey credits, missing locations, minutes and fouls. Post the test final and confirm the same report on both devices.

Automated simulations, emulator clients and touch-browser tests do not cover Safari suspension, storage eviction or gym Wi-Fi. Resolve any discrepancies before using real player data or relying on the board for a live game.

## Work courtside

Open **Shared stats** for a game with shared entry. One iPad can handle all the stats. Each station sees the controls it has been assigned.

- **Entry** stays within reach as you scroll. Swipe across the view buttons on smaller screens. Tap a jersey and the play, or leave the jersey blank for a team stat.
- **Quick sub** appears once five players are on court. Choose the outgoing player and tap a bench player or enter their number. Confirm the swap. Use **Rotation** for starters and multiple changes. Check the selected team in each view.
- **Map later** is an option when the same operator owns field goals and locations. It saves the shot immediately and skips the automatic court until you switch it off or reopen the board. **Locations** opens the oldest missing shot. The full list below the stat buttons lets you choose any missing shot. Mark locations before posting the final.
- **Undo last** confirms the last synced stat or objective entered here. Check the play and team in the prompt. In **Play log**, filter by operator, shots, fouls, substitutions or voids and optionally narrow to the current period. Review sync warnings before correcting an earlier play.
- **Keep screen awake** is optional under Game settings or in the single tracker toolbar on supported browsers. It applies to this window only. Low battery or system restrictions can release the lock. Check the setting after switching apps.

## Scout the next opponent

Start with **Game plan** on the matchup.

- **First meeting** — Create a game plan or choose Quick plan. In the editor, open **Fill empty sections from a game plan**. Choose pressure, zone, perimeter shooting or interior scoring. Review the wording before saving. Existing strategy, assignments and goals stay in place.
- **Rematch** — With results access, tap **Analyze opponent**. Open **Opponent tendencies** for a shot map by period, shot mix and a comparison of the most recent game with earlier games. Shot changes require at least 15 attempts in each sample and a difference of 10 percentage points. Repeated zones require at least ten mapped attempts with three or more in each of at least two meetings. Period numbers follow the original game format.
- **Coaching report** — Choose the meeting under Personnel to verify when available. Tap **Preview coaching report → Print / PDF** for scouting evidence, suggestions, film cues and up to five opposing players from one meeting. This report uses the selected history. It can be printed before saving a game plan.
- **Team brief** — Save your decisions and use **Print team brief** to share strategy, defensive assignments and objectives. Both printouts exclude the staff checklist, private notes and review. Check all team-facing text and tactical labels before distributing.
- **Pregame check** — Review defenders, published objective coverage and completed staff tasks. Open **Assign stats & objectives** to resolve missing operators or stats.

## Explore your season

Choose **Season analytics**, set a team and date range, then tap **Load finals**. Use dates to separate seasons. Switching views uses the same loaded data.

- **Team** compares shooting with opponents. Tap a margin bar for the final or a team leader to open their profile. Leaders use recorded totals in complete logs and include ties.
- **Players** shows recent performance, scoring mix, shooting and game logs. Switch the chart metric or open **Compare players** to see two players side by side. Each comparison uses that player’s complete games with credits. Check attempts and game counts before comparing rates. Unlinked names and numbers can be reused.
- **Shot chart** opens for the team or directly from a profile. Choose the shooter or opponents, game, period and shot value. **Zones** groups mapped shots. Tap an area to inspect its marks, then tap a mark or use the arrows to review the player and game. Makes and misses filter marks only. Reset filters keeps the shooter.
- Shooting charts combine matching tracker and iPad finals without known gaps. Field goals include unlocated attempts in All areas. Zone percentages use only mapped shots. Free throws are excluded. The arc is a reference and the recorded shot value determines twos and threes. Period numbers follow each game’s format.

## Find your way around GameDay

- **Home** leads with the next scheduled game for the selected team. Start or resume, open shared stats, assign iPads or check the game plan from the matchup. Tap a point on the scoring trend or use the game picker to review a result.
- **Game Day** shows the full schedule. Open **More** on a game for secondary actions such as score corrections and cloud recovery. **History** filters finals by team, opponent or date.
- On smaller screens, **More** in the navigation opens the program tools. **Teams** shows each team’s record and next matchup. **Settings** includes game and iPad setup, appearance, pilot checks, program creation and staff access. Tap the program name to switch between programs.
- In **Shared stats**, expand **My assignments** to check duties. Select a jersey before recording a play. With five players on the court, expand **Bench** to see substitutes. Use **Rotation** for lineup management and **Game settings** for in-game adjustments. Available controls depend on access and assignments.

Phase 12B requires the Hosting and Firestore rules update above. Already paired devices keep their assignments.

## Prepare for a game

Use **Game plan** on the schedule or **Scouting** in the program workspace. Existing devices need no new pairing.

1. For a first meeting, choose **Quick plan**. For a rematch, **Analyze opponent** checks up to ten earlier finals with results access. Switch between the latest meeting, three, five or all loaded games. The record includes score-only results. Shooting and tactical analysis use matching final logs with no known gaps. Games can span seasons.
2. Check the shot chart, scoring margins and tagged actions. The chart shows mapped attempts only, using a reference arc. Film cues for calls and coverages require at least eight tags over two meetings. Tags can overlap. Use the game evidence to check the context.
3. Select priorities and optional personnel from one meeting. Check the jersey and role against the current roster. **Review draft** adds selected keys and objectives and keeps existing entries for the same objective label or opponent. Review all suggestions. The default execution goal is 80%. The scoring target is the next whole point below the opponent average. Both are editable.
4. Choose defenders from the active roster with results access or type names. Add staff tasks and private notes. **Save game plan** before closing. **Print team brief** includes strategy, matchups and objectives. Review those fields before distribution. Staff notes, tasks, raw logs and postgame review stay off the printout.
5. The owner taps **Assign stats & objectives**. In shared entry, assign manual objectives to a station and check any missing automatic stats. **Publish setup** updates connected devices. Only objective labels, measures, directions and targets go to the crew from the plan. Keep labels suitable for operators. For new objectives after publication, choose **Add from plan** and republish. Published targets and indices stay fixed to preserve recorded answers. Use a different label to add a revised target.

## Season and player development

After merging, deploy once with the commands above. Existing paired devices need no new setup.

1. Choose **Season analytics** on Home, Game Day or History. Choose the team and dates, then **Load finals**. The default includes all dates. Set the first and last game dates to isolate one season because shared boards have no saved season label.
2. **Team** includes all posted scores, with scoring margins, recent form, home and road splits, close games (within five at the final), and winning streaks. Expand **Where the margin came from** for net points from twos, threes and free throws in wins and losses. Only matching logs with no known gaps contribute to shooting comparisons.
3. **Players** shows individual game logs, efficiency, shooting and per-game credits. Select a player and compare the latest three or five credited games with the preceding group. Shooting signals require two full groups, at least ten attempts per group and a five percentage point change. **Check a player goal** tests a positive threshold against recorded stats, for example five rebounds. Goals last until the report is closed or reloaded. **Print / PDF** prints the selected summary without expanded sections or other profiles.
4. Linked solo profiles follow program IDs. Unlinked and shared credits use the exact recorded jersey and name, which can be abbreviated. Check the log for number reuse. Different saved names produce separate profiles. A roster listing alone does not count as an appearance. Incomplete tracking may undercount per-game averages. Partial logs appear in all credits, outside comparisons and goals.
5. **Tracker detail** retains the earlier possession and lineup tools for single-tracker backups only. Its own season and filters apply inside that tab.

## Set up the bench

Deploy **both Firestore rules and Hosting** with the block above, even when upgrading from 9D. Finish syncing games before closing tabs. Reopen online and confirm **PILOT · 9D.7**.

### Get a postgame report

- **Shared stats** opens **Report** after the lead posts a final for staff with results access. Reopen it through **History → Box score → Report**. **Box score** still has the CSV export.
- For the **single tracker**, choose **Coach & player PDFs** in the postgame report. In the program workspace, **History → Game report → Final report** reads the original locked game. A manual schedule score alone cannot supply event detail.
- Choose the coach, team, or a credited jersey. **Download PDF** exports all sections for that audience on this device. Review the file before sharing. Player copies omit tactics, opponent personnel, objectives, lineup comparisons and staff timeout detail. The image-based PDF preserves the browser’s displayed names. Keep downloads private.
- The scoring summary shows the largest recorded category edge in the direction of the result. Up to three unanswered runs of at least four points are shown, separated by periods and known tracking gaps. These describe events, not proof of cause. Manual adjustments can differ from the timeline. Lineup comparisons require two minutes together in shared games, or five offensive and five defensive trips for the single tracker. Timeout windows end at the next timeout marker or the final.

### Use Coach at a dead ball

Open **Shared stats → Coach** for a short list of priorities. Choose **Game**, **Period** or **Since timeout**. The margin chart starts at zero for that window and advances on scoring plays. Rotation, foul risk and objectives always use the full game. Expand the sections for shooting, lineups or tagged possessions. The separate Game plan tab retains every target.

- The game lead can choose a focus and **Mark timeout**. Pause the game clock separately. This shared marker changes no score or timeout count. Undo in **Play log**. The latest active marker shows the score since then and the selected focus metric when available. The paint read flags missing locations. After five scoring events on either side of the marker, compare the last five before with the first five after. A made free throw counts as one scoring event. No causal effect is implied.
- Field goals and free throws determine scoring. Player shooting reads require at least three attempts. Paint uses the mapped lane for two-point attempts. Unlocated twos remain separate. Rebound advice requires both assignments and at least five recorded rebound chances. Play calls, coverage and matchup cues require four observations per label. Each tag represents one operator-recorded possession and never adds points to the scoreboard.
- The rotation read flags three or more personal fouls on court. A suggested swap needs a previously used five with four matching players, at least two minutes and a margin of +4 or better. Check availability and matchups before acting. Nothing substitutes automatically.
- In **Single tracker → Coach**, up to two suggestions use the last five completed possessions per side within the selected window. Pending rebounds and plays before an unresolved gap are excluded. The recent view also shows changes since the latest timeout report.

### Where to make changes

- **Settings** holds device preferences and owner-only program details. Use **Game Day** to choose a matchup.
- **Single tracker** opens the Coach Board from **Coach**. In **Game settings**, start the next quarter or half, correct the scoreboard or choose **Finish game**. In the last quarter, second half or overtime you can also open **Finish game** directly from the live screen. Check both scores before saving. Check **Play clock** and save to use a manual countdown on this device. Reopening the game or changing periods resets the countdown. The standalone Games screen has **Settings** for program defaults, team link, display and backups.
- **Shared stats** keeps the lead’s game clock for playing time. The optional play clock has a separate switch. During play, open **Game settings** for the controls assigned to your station.

### Set up iPads once

Use **Game Day → Assign stats**. A new game starts with one iPad. Add a manager or choose a staff preset, check each iPad’s duties and publish. Reopen **Assign stats** to pair devices, review the published setup or edit it. Signed-in staff use **My iPad**. Select **Single tracker** only for the original one-scorer workflow.

- **Shot locations** requires a field goal. With both duties on one iPad, a two- or three-point make or miss opens the court. Tap the location or **Mark later**. When split across devices, use the pending attempts at the top of **Entry**. Free throws have no court location.
- **Play clock (shot clock)** is off by default. Check **Play clock** in **Assign stats** and choose **Run on** to select one iPad. Publish to apply. It starts and pauses with the lead’s game clock. Use **Game settings → Set full reset** for the game’s rule (default 30). Reset manually on possession changes. **Hold** freezes only the shot clock. Expiration is visual and does not stop the game or record a turnover.

### Run a game with one or two iPads

1. Confirm active jerseys under **Players** before publishing **Assign stats**. Every viewer of the game sees the first nonempty team roster (jerseys and abbreviated names). Republish older setups to attach a roster. Reassigning duties preserves it. The private directory stays restricted.
2. With one iPad, use shared entry with the lead covering all stats. With two, give a manager **Substitutions** and fouls. Pick any combination of **Offensive plays**, **Defensive coverages** and **Matchups** for a station. Add more stations when available.
3. In **Rotation**, tap five starters and **Confirm five**. Tap outgoing players, then replacements, then confirm once. **Clear five** starts a full change. Switch teams and add manual jerseys for opponents. Incomplete lineups do not earn lineup plus/minus.
4. The lead runs the shared clock. Use **Game settings** to choose period length (default 08:00) or correct remaining time. Next period resets and pauses. Pause before posting final. Minutes and rest use running time only. Corrections preserve elapsed time. Keep automatic device time enabled. This manual clock uses device timestamps and can drift from the arena clock.
5. In **Tactics**, tag a call, coverage or defender/opponent pair and tap points once per observed possession. Each category has an independent sample. Enter actual shots separately. **Coach** shows scoring runs, foul alerts at three, five-player results, points per tagged possession, scoring rates and objectives. Undo mistakes through **Play log**.

### Pair a manager’s iPad

1. The owner opens **Game Day → Assign stats → + Add manager** and enters a name or picks a recent name. Recent names are local to this browser, owner and program. Review the assigned stats and objectives, then **Publish setup**.
2. On a signed-out iPad, open the same site and tap **Pair iPad · Game manager**. Show the coach the 12-character code. It expires in ten minutes and works once. Keep the tab open. An unused code grants no game access.
3. On the published station card enter that code and tap **Pair iPad**. That tablet opens the game. Paired devices have access to the matchup, shared log, box score and published objectives. They cannot read the roster, program or private scouting document. The owner can replace the iPad, disconnect it or reassign individual duties.
4. After all devices sync, post the final. This revokes access. Pairings authorize access for up to 12 hours. Use **Leave station** on the tablet before reuse. To pair again, obtain a fresh code. Expired unused code documents may remain until deleted. Firebase anonymous user records are subject to the project's account retention settings.

### Run the game plan

- Save objectives in the matchup’s **Game plan** before setup. The owner reviews the team-facing objectives in **Assign stats → Game plan objectives**. You can also add objectives here for the shared board. Remove any you do not want to share before publishing. Measures and targets are fixed once published. Later scouting edits do not rewrite the live game. Only the objectives are copied, excluding scouting notes, player matchups and postgame values.
- Score, margin, shooting, rebounding, turnovers and other recorded stats grade automatically. Assign the required underlying stats. A missing operator or zero percentage denominator leaves the measure ungraded.
- Assign **Execution %**, **Coach tracked** and **Best streak** to a station. Yes and No grade opportunities, successes and best consecutive successes respectively. N/A is excluded. Use **Play log → Undo** to correct an entry. Reassign objectives through the owner’s live **Assign stats** screen after all devices sync.
- In **Shared stats → Game plan**, review timeout priorities or the first half by format. Live values use full-game targets. Final grades appear in **Box score**. Matching scouting objectives pick up the final grade. **Game plan trends** groups graded shared finals by team, season and exact target. Earlier games with no shared objectives are excluded.

### Optional verified-email invitations

1. As the program owner, open **Game Day → Assign stats** on a scheduled game. The owner starts as the game lead. Choose **+ Add manager** or select **+ Enter game manager** on a staff station. Type a display name, open **Use an email invitation instead** and enter the manager’s verified sign-in email. For an existing staff account, just select the person.
2. Tap a person’s name above the cards or **Pick stats** on their card. Check each responsibility and tap **Apply assignments**. A checked stat moves to that person. Unchecking it leaves it untracked until someone takes it. Select **Publish setup** to save all changes for this matchup.
3. Select **Copy manager link** and send it privately yourself. GameDay does not send an invitation email. The manager opens the link, signs in or registers and verifies the assigned email, then taps **Open my assignments**. Their access covers the shared game and its play log, without adding program membership or granting roster, other game or final-score access. Entries use jersey numbers. Manager names appear in the game. Emails are kept in an owner-only access record that is removed when posting the final. The link stops working when removed or when the score is final.
4. During a shared game, wait for every iPad to show **Synced**. The owner opens **Game settings → Assign stats** on the live screen, taps the new operator and checks the desired stats. Choose **Apply assignments → Publish setup**, then close the editor. Connected stations refresh automatically. Previously recorded plays stay in the game. To revoke a game manager, remove the station or select a different operator and publish. Clearing all stats only changes them to a viewer.

### Shared entry on two or more iPads

1. Before tipoff, use a new basketball matchup. Use a separate verified account for each program staff member or pair a manager’s iPad. In **Staff**, the game lead needs results access. Other operators can be assistants, managers or statisticians without results access. Read-only members can watch.
2. The owner opens **Game Day → Assign stats → Coaching duo**. Name the iPads and assign the accounts. The default two-person split gives the lead field goals, free throws and substitutions. The second iPad gets rebounds, fouls, assists, turnovers, steals, blocks, hustle stats and shot locations. Check a stat to move it. Uncheck it to skip it. Field goals and free throws are required. Use **Clear stats** to make a station a viewer. Choose larger presets before splitting or add devices and move stats individually.
3. **Publish setup** switches this matchup to shared entry. This choice lasts for the game. Do not switch after starting a solo game. Tracker backups and live feeds block conversion. There is no automatic import of solo tracker data.
4. Each person opens **Shared stats** on that matchup. No Share live step is needed. Choose the team, enter a jersey or leave it blank for a team event, then tap the stat. Use **Substitutions** with an incoming jersey and blank outgoing number to add each starter. For substitutions enter both numbers. A personal foul automatically counts as a team foul. Use **Team-only fouls** for additional team fouls. The shot-location operator taps a recorded field goal and its spot on the court. The game lead advances the period.
5. **Play log** shows who entered each action. Operators can void their categories and the lead can void any play. Re-enter corrections. The board uses device timestamps for ordering. Enable automatic time on each device. Keep each input account on one iPad. Retried events keep their ID but separate manual taps on two devices logged into the same account are distinct.
6. If disconnected, keep the board open. Pending entries stay in that browser and retry on reconnect. Wait for **Synced** on every station before changing assignments or posting the final. The owner can move duties in Assign stats. If an iPad was disconnected, reopen Shared stats after republishing. Entries from an older plan require review. Compare with the log, discard stale local changes and re-enter missing plays on the current station. A disconnected iPad cannot signal pending entries to the lead.
7. The lead uses **Game settings → Post final** to lock the shared log and save the schedule result. Reopen **History → Box score** for totals, charts and play log. Staff with results access can export CSV. The season record includes the result. Shared games do not supply possession-level reports, minutes or lineup analytics for the solo tracker. The shared board stores jersey numbers and events in one Firestore document per game, subject to the 1 MiB document limit.

### Single tracker with live viewers

1. On the program owner's account open **Game Day → Assign stats → Single tracker** on a scheduled matchup. For one iPad, use **Solo**. For two, use **Coaching duo** and assign the scorer to an assistant with results access in Staff. Choose **Full staff** or **College / Pro** for four or six starting stations. Add or remove iPads for a custom bench of up to ten.
2. Name each device, choose the duty and select the staff account. Any viewer lets any program member open that view. Publish once. The last published setup can be reused on the same browser for another game. Device names and assignments are visible to all program members. Keep sensitive information out of device names.
3. On each iPad, sign in with the assigned account, open the same matchup and choose **My iPad** (owner uses **Assign stats**). The scorer opens **Start / resume** and turns on **Share live** for viewers. The coach starts in Timeout. Other viewers can prioritize shot charts, personal fouls, alerts or team totals.
4. Assignments guide staff. They do not pair hardware, change permissions, lock other tracker entry points or transfer an active game. Only one device should enter plays. To switch scorers follow the cloud recovery rehearsal below. After a change, reopen My iPad or Assign stats on devices already in a live view. If offline, keep scoring in the existing tracker. Plans require connectivity.

## Phase 9D quick start

Standalone build 2026.10.30.78 includes the season tools offline.

1. Filter Home to one team. Select all posted results, the last five or the last ten. Posted scores include all seasons and score-only finals. The chart shows up to ten games, oldest first. The streak is limited to the chosen window. Close games have a final margin of five or fewer.
2. Today's matchup appears before the chart. For a rematch, **Scout matchup** limits the backup search to the same team and opponent through the scheduled date. Confirm the date range, then choose **Load finals**. This uses the existing results permission.
3. In **Season analytics**, load finals and select the season in **Tracker detail**. Only usable backed-up finals enter the breakdowns. In the standalone tracker use **Season** for saved games on that device. The selected filters apply to the comparison.
4. **Trends** shows up to 12 games. Choose a measure, select a bar, then open **Game analytics** for the recorded plays. Posted margins include corrections. Possession rates use recorded plays. The comparison skips games with open gaps or missing trips for either team and pools attempts and trips across each three-game group.
5. **Players** compares the latest three selected team games with the preceding three. **Lineups** compares fives, pairs or on/off ratings. Filter by trips on each side before ranking. Linked profiles follow unique player IDs within the matching program. Other profiles use jersey and roster name when available. Check for reused numbers.
6. **Matchups** shows opponent shot zones, scoring credits, frequent tags and a practice cue. The cue uses the recorded share of three-point attempts after at least 15 field goals. Confirm against video and the current roster.
## Phase 9C analytics

GameDay standalone build 2026.10.30.62 includes both analytics modules offline.

Open **Analytics** in a saved Firebase game report. A score-only result has no possessions to analyze. In the tracker, select **Explore analytics** in Game pulse or the Postgame report. No new permissions, database writes or data migration are required by the analytics view.

- **Story** — Drag the timeline or use the arrows to replay the running score in the selected window. Head-to-head numbers, scoring by situation and coaching focus always cover the full window. Expand six-trip swings for the plays. They never cross a period or tracking gap.
- **Shots** — Choose a team, shooter and zone. Shot totals use recorded events. Only mapped shots contribute to zone share. Quick Entry and unassigned attempts may limit player or map detail.
- **Players** — Sort the box score and tap a player for their shot map. True shooting uses points divided by twice the sum of field goal attempts and 0.44 times free throw attempts. Zeros in credit columns reflect recorded credits only.
- **Lineups** — Compare fives, pairs or individual on/off results. Select a group to see its trips. Both on and off ratings require a recorded five. Net is the difference in points per 100 offensive and defensive trips. An asterisk marks samples below five on either side.

Analytics uses completed, non-void possessions. Technical shots and manual adjustments remain in the official score. A pending rebound is excluded. Open gaps are flagged and Last 10 starts after the most recent gap. Use practice mode to rehearse offline without touching real games.

## Phase 9B courtside check

Use the current deployment instructions above.

1. Start a test game. Look for the orange possession marker and the save revision. Enter a basket and verify the score and side change with auto-switch on.
2. Open **Game pulse**. Compare the last ten completed possessions across both teams, the current period or the whole game. The line starts at zero for each window. It excludes pending rebounds, technical free throws and manual score corrections. An unresolved tracking gap resets the window. Switch teams to see their shot locations. Only charted shots have marks.
3. Try **Quick Entry**. It skips shot locations and player prompts. Optionally select **Enable keys** on a hardware keyboard. Use 2 or 3 for makes, J or K for missed twos or threes, and T for a turnover. Resolve rebound and foul prompts by touch. Tap **Keys on** to disable. Reopening the game resets keyboard entry.
4. Undo a Quick Entry basket. Verify the saved revision, reopen offline on the scoring device, confirm the score, then reconnect and check sync before handing off.

## Phase 9 quick start

Home separates upcoming games from past dates awaiting a final. Dates use the device calendar. The record and scoring averages include posted finals across seasons for the selected team filter. Last five runs oldest to newest. Game Day and History keep the full lists.

1. As the owner, create the team in Teams. Choose Import roster on Home or in Players. Download the [editable Excel template](public/CoachIQ-Roster.xlsx).
2. On the first worksheet keep row 5 intact. Start in row 6 with jersey and name. Type 00 as text. Choose the default team during upload or enter team names in column C. Position, graduation year and status are optional. New players default to Active and Unspecified. Do not enter formulas. Use a maximum of 500 players per program and 20 active players per team.
3. Save as .xlsx under 2 MB. Choose the file. Review additions, updates and unchanged rows. Nothing saves until Save roster changes. An invalid row or stale directory stops the entire save. The workbook stays in the browser.
4. For edits, download the current roster and keep IDs. Secondary team assignments remain in CoachIQ. Edit them manually in Players. Without IDs only unchanged entries with a unique matching name, primary team and jersey are recognized. Use Add player for namesakes. Omitted players remain. Blank optional fields retain previous values. Keep downloaded files private.
5. Verify player counts and numbers before tracking. Manual Add player and Paste roster are still available. Existing games keep their original lineup snapshots.

## Device checks after deployment

Run only the top block to deploy. All emulator commands below are for development. Finish syncing before closing tabs. Open the site online, close every tab for this origin and reopen. Confirm **PILOT · 9D.7**. Open **Device checks** below the program content. Use fictional data throughout the rehearsal.

| Check | What to verify |
| --- | --- |
| Server | The current account can read this program from the server. This does not certify write permissions. |
| Storage | The browser can write and read a disposable IndexedDB record and local setting. Headroom is a browser estimate with a 50 MiB warning threshold. It cannot predict eviction. |
| Offline files | The controlling worker confirms the shell, script and stylesheet are cached. If an update is waiting, finish syncing and reopen all tabs before testing. |
| Device | Repeat in the actual iPad browser or Home Screen app used on the bench. Test airplane-mode reopen, a basket, queued final, reconnect, backup takeover and printing. Keep a paper scorebook ready. |
| Staff | The owner reviews effective grants. Test revocation and confirm the other screen closes online. Remove unused staff in Staff. Unknown roles get no editing grants. |
| Cost | Use Count program records only when needed. Three aggregate queries count documents without fetching private contents. Review actual reads, writes and storage in Firebase and configure billing alerts separately. Budget alerts do not cap spend. |

Manual check dates stay in this browser for this account, program, release, owner status and season. Uncheck a step to repeat it. The downloadable summary contains release, time, diagnostic statuses and completion totals only. A completed checklist is a self-report. It does not authorize use with real student records.

### Privacy and retention

Before a real pilot, record an approving school official, authorized staff, data categories, retention dates, deletion contact and incident procedure. Keep sensitive personal and medical details out. All members see the schedule, scores and live feed. Results includes full backups. Development records load when the Development tab is first opened, then remain subscribed until Practice closes. Scouting includes staff notes. A program removal or grant change cannot erase offline data or downloaded files.

On personal devices use Forget shortcut to remove the shortcut and switch to session sign-in. If a shortcut is already gone, use Switch to tab-only sign-in. Confirmed results revocation removes the shortcut without changing the sign-in setting. This leaves local games, device tokens, other tabs and downloads intact. After verifying all finals and backups, sign out, close other sessions and follow school policy for clearing site data and downloads. Never clear unsynced games. Clearing this origin may affect other accounts. Recheck offline readiness after any clearing.

There is no automatic expiry. Game Day removal deletes the schedule record, feed, backup and history slots, links and scouting plan. For other program data use a school-authorized Firebase administrator and verify removal of nested collections, archives and exported copies separately. Deleting a parent document alone does not delete its subcollections.

If a release fails, pause new tracking, preserve unsynced devices and verify the last delivered final. Restore the last tested Hosting build and matching Firestore rules from the same reviewed revision. Reopen online and repeat the rehearsal before resuming.

## Rehearsal

1. Open https://coachiq-development-c5e14.web.app and sign in with the original account. Existing programs keep their IDs, members and owner. Existing assistants start without edit permissions. Use Settings to rename a varsity-only program for the school, set a season label, color and optional logo. The season is a label only. Changing it keeps all games in the record.
2. Add Varsity and JV under Teams. Schedule two test games, enter one final and confirm the Home record changes when you filter by team. Scheduled includes games awaiting a score. The standalone link remains separate. Use Start / resume to connect a scheduled game.
3. In Staff copy the invitation link. Open it on another device under a different verified account. Tap Request access. The owner checks the verified email and assigns a display name, role and permissions. The link alone grants no access. It can be reused. No automatic email is sent.
4. Try Read only, then enable schedule or results for an assistant. Roles are labels except Read only, which blocks both. Permissions apply to all teams. Only the owner manages settings, teams, staff and game removal. Remove access and check that the other screen loses the program. Staff see member IDs and display names. Only the owner can read pending request emails.
5. Keep this pilot limited to test data. Use fictional players and notes. Cloud backups include the full game.

## Local development

Use Node 24 and Java 25. Run npm ci, npm run build and npm test. Tests use a demo Firestore emulator. For browser testing run npx firebase emulators:start --project demo-coachiq --only auth,firestore and serve public on 127.0.0.1. Only that exact hostname selects emulators. Never include a service account key in the client.

## Offline game rehearsal

Use a normal browser on one personal iPad with a device passcode. Open the site from its root URL in the browser or Home Screen app you will actually use. These may store data separately. Sign in online, schedule a test game, then choose Start / resume. The owner or a coach with results permission can track. Select the option to keep the account signed in only on a trusted device. This stores the latest matchup shortcut and keeps this account signed in until sign-out. Sign out before handing over a device. Browser storage still retains game data. Do not use a shared device for sensitive data.

Open tracker, keep the scheduled team names and date, and start the game. Turn on airplane mode, record a basket, close the tab and reopen the same site. Choose Reopen on this device and resume the saved game. Verify the score. If this fails on your iPad, keep the tab open and use the existing standalone offline tracker as your fallback. Without trusted mode keep the tab open. Storage clearing, private browsing and browser eviction can prevent recovery. Save manual backups at breaks.

Finish game, close the postgame report and confirm Send final. A queued final retries when connected with that tracker open or when reopened. If interrupted, reopen the same matchup and check delivery or tap Retry. Confirm the record in Home. A conflicting posted score requires review. Editing the score on the dashboard is a separate manual correction. With backup and live sharing off, only final scores transfer. Use one tracker at a time. The original standalone and Apps Script trackers have separate storage.

To receive future updates, open the site online, close all its tabs and reopen it. The worker caches public assets only. The integrated engine is compiled from offline-app/dist by npm run build.


## Live staff rehearsal

After deployment open the site online, close all tabs for this site, then reopen and verify 9D.7. Use a test matchup and two approved accounts in the same program.

1. The coach with results permission selects Start / resume, opens the scheduled matchup and starts tracking. Tap Share live at the top and approve. Use one tracker only.
2. Any program member can choose Watch live for the same scheduled game. No invitation code is needed beyond program membership. Staff see both scores, team totals, splits, shot locations and jersey stats. Score and PPP use completed possessions. Shooting and fouls include pending events. Unassigned attempts count. A dash in Player means unassigned. Player points are calculated from shots. Manual score changes can make team totals differ.
3. Record a located shot and undo it. Check both devices. Try airplane mode on the tracker, score and reconnect. Gameplay saves locally. The viewer flags updates older than 35 seconds and hides the snapshot at two minutes. The tracker publishes on changes plus a 20-second heartbeat. Real latency depends on connectivity, device and Firebase service availability.
4. The tracker can stop sharing. Restart sharing after closing or reopening a game. If interrupted, the last snapshot can remain in Firestore. The head coach can clear a delayed snapshot from Watch live after confirming the original tracker is stopped. Clearing a snapshot does not transfer possessions. The head coach should check the score before posting the final.
5. Finish and Send final. Posting a final removes the feed and updates the record. Do not treat the feed as a backup. Keep manual backups. Confirm actual gym performance before game use.

Live sharing is optional and covers all current program staff, including read-only members. It transmits team metrics, jersey numbers, fouls and shot data. It omits player names and photos. Keep this pilot limited to test data. Watch Firebase read/write usage as viewers and games increase.

## 8C.26 · Head coach alerts

Update both devices. From the scheduled game, the assistant starts tracking and taps Share live. On the other iPad tap Watch live. The coach sees the two highest priority new alerts, with Show all for more. Attention, Watch and Positive are labeled in addition to color. Alerts are calculated on the viewing device from the latest counters, without additional polling. All program members who can watch can use them.

- Acknowledge clears a banner and keeps it available during a timeout. Dismiss also removes it from Timeout. History holds the latest 50 alerts seen while this viewer is open. It clears when the viewer closes. A continuing signal updates in place. A signal that ends and returns can alert again.
- Timeout immediately shows Fix and Keep Doing, up to three current items each. No extra tracking tap is needed. Questions and sounds default off. Settings saves thresholds and coaching questions for this browser, account and program. Sound requires enabling for each viewing session. Keep the site visible and check volume and silent mode.
- Set a threshold to zero to disable it. Early, first-half and all-game foul thresholds overlap. Paint warnings require tracked paint touches. Rebounding uses offensive boards allowed over five defensive trips. Margin compares the last five trips on each side. Current-five margin requires at least six consecutive recorded trips with the same five. Streaks reset at unresolved tracking gaps. Team points from manual score corrections are excluded from streaks.
- Alerts describe recorded plays. Missing tags or uncredited players can affect them. Treat delayed feeds as last known information. When offline, the tablet cannot hear about new plays. This is an in-app feature, with no background notifications.

On the viewing device use Test alert to check the pinned banner without adding plays. It tests the display only. The progress line shows the live unanswered point count and the configured threshold. A limited feed warning means the tracking device must update to send all counters. Test the default threshold with three made twos for one team separated by two scoreless trips for the other team. Tap an ended banner to open History. Restore defaults then Save alerts to reset custom thresholds.


## 8C.3 · Device handoff rehearsal

1. On device A, create a program and wait for Connected. Schedule a game, choose Start / resume and enable automatic backup only with school approval. Staff with results permission can read and download the full game, including player names and notes. Trusted sign-in and Share live are separate options.
2. Record a 6–2 score. Stop entering plays and wait for Synced. On device B, sign in online, select More → Cloud recovery on the same scheduled game and check the score, period, revision and save time. Download a copy if needed.
3. Choose Take over on this device and open the recovered game. Check the score before continuing. Restart Share live if needed. Unsent changes on A stay there. If A reconnects with additional plays, stop and reconcile them manually. Never run both trackers for a real game.
4. On B, go offline, score to 8–2 and send the final. Reconnect and verify the posted score and the final cloud copy. Previous cloud copies can contain up to three older revisions. A posted game no longer offers takeover. Removing a game deletes its cloud copies.

Run the automated rehearsal from this directory after building with Playwright and Chromium installed.

```sh
npx firebase emulators:exec --project demo-coachiq --only auth,firestore "python offline-smoke.py"
```

## 8C.4 · Review a final from another device

Open History to filter completed games by team, opponent or date (YYYY-MM-DD). Averages use all matching posted scores, including manual entries. Seasons are labels, so filter by date to narrow the sample.

On another device sign in as the owner or as staff with results access. Open Game report for a backed-up final while online. No takeover or local game import is needed. The report reads the locked cloud copy once. Reopen it to refresh. If someone corrected the posted score, the report shows both scores and keeps the original play data.

- Overview shows period scores, recorded coaching patterns and tracking gaps.
- Box score & shots includes player names, fouls, shooting splits and shot locations. Select a shooter on either team to filter the chart and splits. The player table still shows the whole team.
- Possessions filters completed trips by period, team and outcome. Technical free throws and manual adjustments affect the score separately.

Score-only games have no detailed cloud report. Read-only staff can see the posted results but cannot read private backups. Test with fictional rosters, and close the report and sign out before sharing a device.

## 8C.5 · Season analytics

On Home, Game Day or History, the owner or staff with results access can choose Season analytics. Select one team and optional inclusive dates, then Load finals while online. The app checks the posted stat board or private backup for each matching final, four at a time. Filter changes inside a loaded report reuse those reads. Close the report when finished. A schedule change affecting the results or loss of access closes the report.

In Tracker detail, the backup coverage count is for the selected team and dates before filtering by saved season label. Games with no label have a separate group. Score-only games, invalid copies, duplicate sources and unavailable reads are listed and omitted. Reload to retry. History remains the complete posted record. Corrections update the season record and scores but leave play-based statistics unchanged.

- Trends compares the latest five matching games with up to five earlier games, even when the dashboard window is shorter. The other comparisons use the selected window and the preceding group. PPP is recorded points per possession. Tracking gaps, unassigned plays and missing rebound outcomes limit the analysis.
- Practice suggestions require at least three gap-free games with possessions and points in that category from both sides. The same edge must appear in at least two thirds of comparable games.
- Shooting separates teams and three-point arcs. Players shows credited totals, individual game logs and cumulative charts. Names and jersey numbers must match. An unnamed jersey groups by number only. Narrow the dates when numbers change hands. Credits do not measure minutes played.
- Lineups uses recorded groups of five. Matchups compares opponents and venues. Choose an opponent for a scouting breakdown of scorers and actions.

Rehearse with fictional data. Compare a selected player's shot counts with Game report. On another device remove the assistant's results access and verify the open season report closes. This release uses existing recovery permissions and does not write analytics to Firestore.

## 8C.6 · Players

Deploy Hosting and Firestore rules together using the command above. Reopen the pilot online and confirm 9D.7. Use fictional names while testing.

1. In Teams, create the squads you use (for example Freshman, JV and Varsity). In Players the program owner can add one player or paste new players, one per line in the format `00, Jordan Lee`. The whole paste must pass validation. Active jerseys must be unique per team. 0 and 00 are distinct. The directory holds 500 players, including up to 20 active per team.
2. Edit the existing player to promote them, change their number, update position or graduation year, or mark them Inactive or Graduated. That keeps the same ID and releases the previous number. A player can have additional teams with separate numbers. Concurrent changes require reopening the directory. The owner manages the roster. Staff with results access can view it and print reports. Other staff cannot read it.
3. Start a new scheduled game. Check the filled roster before saving. Only exact name and jersey matches link to the program player when the game is created. Skipping the roster allows manual setup if the directory is unavailable. Reopening an existing game uses the saved roster. Enable cloud backup only with approval, then send the final.
4. On another device, open Players and select Profile. The first profile checks private finals across all teams. Further profiles reuse that snapshot until the directory closes. Career totals require matching program and player IDs. Earlier games without IDs remain available in History and are never guessed into a career. Tracking gaps, missed credits and score-only corrections can make box scores differ from posted scores.
5. Enter strengths, a development priority and the next practice goal. Print evaluation or use the browser's Save as PDF option. These fields clear on leaving the profile. Keep printouts private.
6. In Season analytics → Tracker detail → Players, compare ID-linked program totals with the game-day breakdown by name and jersey. The latter still includes legacy and unlinked credits. After changing teams, open the individual profile for the combined view.

## 8C.7 · Roster continuity and season rollover

Deploy Hosting and rules together. The existing directory requires no migration. Owners manage links and rollover from Players. Staff with results permission see the adjusted career and linked season totals. Only the owner can open archived rosters.

1. **Multi-team setup.** Add teams under Teams. Edit a player, expand Additional teams, and enter the jersey for each other squad. Leave the primary team blank in this section. Active assignments count toward each squad's 20-player limit. Clear a secondary number to remove it. Check both teams in new scheduled games.
2. **Review game links.** Select a backed-up final and check the date, opponent, score and original roster. Choose a player using their name, assignments and ID. Preview the changes, then confirm. The same player cannot take credit for two jerseys in one game. Choose Original and confirm to undo a manual association, or Remove credit to detach an incorrect original ID. This is a per-game correction. No automatic matching occurs.
3. **Check credits.** Reopen Players or reload Season analytics. Links affect ID-based totals only. Frozen game reports and game-day jersey breakdowns remain unchanged. Score-only games and finals with no roster cannot be linked. Loading analytics also checks a private association document per available backup.
4. **Season rollover.** Finish games in progress first. Choose the new season label, mark a graduating class if desired, then check each returning player's team, jersey and status. Promotions drop the old primary assignment. Other secondary assignments carry over. Preview validates all assignments. Archive and start season saves the old roster and updates the season and directory together. Roster archives are permanent snapshots. They include all players and their statuses at the time of rollover.
5. **Verify.** In Roster archives check the outgoing roster. Reopen Players to verify new assignments. Already saved games retain their labels. Unstarted games use the program season at setup. Use the season filter for detailed reports. Home and History still cover all posted scores.

## 8D · Practice center

Deploy Firestore rules and Hosting together. Reopen online and check the PILOT 13 label. Use fictional records during the pilot. No migration is required. Practice needs an online connection. Times use gym local time with no timezone conversion.

1. In Staff grant **Practice** to a verified assistant. This grants program-wide roster reads, planning, shared recaps and attendance. Existing staff start without this grant. **Development** additionally grants program-wide player goals, readings and evaluations. It requires Practice. Only results staff and the owner can analyze game backups. Read only blocks all grants.
2. Choose Practice, a team and a date. Create a drill in Library. Add it to a practice, reorder blocks and assign leads. Check the weekly calendar and My assigned practices. Game insights can draft a practice when backed-up finals show a repeated pattern. Check the plan before saving. Shared plans may contain coaching cues derived from results.
3. Open a saved practice. Print plan includes the agenda, location, focus and staff assignments. Keep private notes out of these fields. Duplicate or save a template to reuse assignments without attendance, completion or recap. The timer runs on one device and pauses on block changes. Save session shares completion, reps and recap.
4. Record attendance. The first save snapshots active players and jerseys. Reopen Practice to refresh roster changes and use Include new players to extend the roll. Only completed sessions count. Present, late and limited count toward participation. Absent counts against it. Unmarked and excused are excluded.
5. Grant Development separately. Select a player, create a measurable goal, log progress and save an evaluation. Reviews and progress readings are permanent in the app. Avoid sensitive details. History follows player IDs across seasons and teams. Verify access on another device, then revoke the grant and confirm the panel closes.
6. Open the same practice on two devices. Save an edit on one and check the second rejects a stale save. Copy unsaved notes before reopening the latest record. Changes to staff, teams or season close open practice panels. Verify on physical devices before wider use.

## 8E · Scouting and game preparation

After merging, run the deployment block at the top once. Reopen online and check PILOT · 9D.7. The rehearsal below uses fictional names and two approved test accounts.

1. Schedule a matchup. Open Game plan on the matchup or choose Scouting and select a game. Owners have access. Other staff need the new Scouting permission, which covers all program teams and starts off. Read only blocks it. It grants shared editing of plans, including staff notes. It does not grant roster, evaluation or game backup access.
2. Check earlier final scores for the same team and opponent across seasons. Names ignore case and extra spaces. Games on the same date are excluded because the schedule has no tipoff time. With results access, Analyze opponent checks up to ten recent meetings for shared logs or backups. Check coverage notes. Review individual player shooting and tagged actions by game, plus recurring patterns within each season. Incomplete tracking can limit the report.
3. Record keys, offensive and defensive plans, special situations and personnel matchups. Assign staff tasks and add measurable objectives. Save before closing. Scouting requires a connection. Reopen after a schedule or permission change. Another coach can mark a task complete. A stale save must be rejected.
4. With Practice and Scouting enabled, Draft practice opens an unsaved agenda for the current season using the five team strategy sections. Review the date and content before saving to all practice staff. Print team brief includes strategy, personnel and objectives. Review those fields for sensitive information. Staff tasks, notes, historical analysis and postgame review are excluded. Keep fictional records until privacy and retention review.
5. Open a final in History. Score-based objectives follow the posted score, including corrections. Enter coach-tracked values and postgame adjustments in Edit game plan. Plans remain editable after a final. In the next meeting, reuse a previous plan and recheck goals. Assignments reset to open and unassigned. Personnel, private notes and readings stay with the original.
6. Revoke scouting while the second device has a plan open and confirm it closes. Removing a scheduled game also removes its scouting document through the updated app.

## Phase roadmap

| Phase | Scope |
| --- | --- |
| 8A | Coach accounts and private staff lists |
| 8B | Program headquarters, teams and staff permissions |
| 8C.1 | Integrated GameDay and offline reopening |
| 8C.2, 8C.25 and 8C.26 | Watch live, timeout priorities, alert banners and run diagnostics |
| 8C.3 | Private game backups, recovery and device handoff |
| 8C.4 | History and cloud postgame reports |
| 8C.5 | Season analytics, player trends and matchup scouting |
| 8C.6 | Program rosters, permanent player IDs and career reports |
| 8C.7 | Multi-team assignments, owner-reviewed historical links and season rollover |
| 8D | Practice calendar, drills, assignments, attendance and player development |
| 8E | Opponent scouting, game plans, staff checklists, objectives and postgame review |
| 8F | Device checks, privacy and access review, usage counts and pilot rehearsal |
| 9 | Coaching dashboard, game schedule and editable roster imports |
| 9B | Live scoring layout, optional keyboard controls and Game Pulse with team shot maps |
| 9C | Game story replay, team comparisons, shot filters, player and lineup analysis |
| 9D | Coaching dashboard, season comparisons, player progress, lineup rankings and opponent preparation |
| 9D.1 | Per-game iPad assignments and live viewer stations |
| 9D.2 | Shared stat entry, synchronized box score and corrections |
| 9D.3 | Per-person stat picker, game-only manager invitations and live assignment changes |
| 9D.7 | Final reports, scoring runs, lineup comparisons and coach and player PDFs |
| 9D.6 | Coach priorities, timeout comparisons, opponent tendencies and rotation reads |
| 9D.5.2 | Optional play clock switch, Coach and game settings |
| 9D.5.1 | One iPad setup, shot location prompts and optional shot clock |
| 9D.5 | Game rosters, rotations, shared clock, tactical observations and Coach view |
| 9D.4 | Temporary device pairing, assigned objectives, timeout and halftime views, final grades and trends |
| 12 | Practice intelligence, development plans and staff printouts |

## PlayerIQ

Open **PlayerIQ** in the program owner's navigation. Add active players in Players first. Create a one-use invitation and share it privately. Each player uses a separate verified email or Google account. Invitations expire after 48 hours. A request never counts as approval. Refresh PlayerIQ, verify the email and roster identity independently, review **View as Player** and approve. Use **Manage access → Revoke access** to remove the published account and its responses. Revoke departing players explicitly, including after roster changes. An inactive roster listing alone does not revoke access.

Each verified player account connects to one roster identity. Do not use a coach email for an athlete. Pending and active player accounts are excluded from staff access. The owner selects which events, personal stats, approved portrait, messages, feedback and assignments to publish. Reopen to refresh sources after changing a schedule, practice or scorebook. Publish again to update the private snapshot. Check scores and shared-game jersey credits each time. Record dates use the program's season date filter. Without dates, all available finals are considered. Player averages use shared games only.

Only use school-approved external HTTPS film or playbook links. Those services control access separately. Confirm directions and calendar times in the team's local time zone. The public team update under Settings is separate from private PlayerIQ. No direct messages or student records belong in public links.

Include playerAccounts and playerInvites in school access, backup, retention and deletion procedures. Do not restore stale permissions from a backup. Expired invitation records may remain in the database. Revoke access before deleting programs. Online access is required to check private player pages. No change to on-device court recovery.

### 17D · Full rosters and game preparation

Players shows active capacity for each team. The 20-player limit is per team, including additional assignments. The program directory holds up to 500 records across statuses. Each shared game freezes its first nonempty roster. The 10-device setup limit is independent.

On Scouting, analyze prior meetings to compare scoring by twos, threes and free throws. Repeated film prompts require three or more reconciled meetings and agreement between the aggregate margin and the recurring direction. Select priorities and save a plan. Staff with practice access can expand Build a timed rehearsal to review drills matched to built-in objectives, choose minutes and open an editable practice. Private notes, assignments, matchups and grades stay out of the practice draft.

Deploy Hosting and Firestore rules together for 17D. Scout plans support up to 20 matchups. Objectives and checklist tasks stay at 12 each. Refresh older clients before saving expanded plans.

### Phase 18 · Competition day

Open Pregame check from the featured matchup or Staff to start the walkthrough on that game. Published assignments are not proof that another device is paired, online or synced. Compare live revisions and pending counts separately on each iPad. Walkthrough marks reset when the matchup, result or assignment version changes.

Find game or tool (Ctrl/Command + K) searches across teams and permitted tools. Games take priority on Enter. Game Day and History display 16 rows per section at first. Search and averages use the whole filtered schedule. Find game can surface an older result directly.

For regular staff, use Staff → Review or Permissions. An access preset only fills the form. Verify the email, role and individual permissions before saving. Assign shared stat entry separately. For a game-only manager, pair the signed-out iPad from Assign stats instead.

### Phase 18B · Competition setup

Basketball owners can open Settings → Competition setup. Counts reflect active primary and secondary assignments. Five players is a useful minimum, not clearance to compete. Verify the actual game roster, duties and each device in Pregame check. The panel reads the directory and schedule from the server on demand. Close and reopen for changes made by other coaches.

Load schedule file accepts a JSON object of up to 80 KB and 120 games. For example

```json
{"format":"CoachIQ schedule 1","program":"West","season":"2026–27","games":[
 {"team":"Varsity","day":"2027-01-08","opponent":"East","site":"Away","time":"19:30","review":"Verify gym"}
]}
```

Times and review notes are optional display hints. Team, date, opponent, site and optional 24-hour local tip time are saved as unscored games. Deploy matching Firestore rules before loading timed games. Add missing teams first or map levels to existing teams. Check the source and destination seasons before confirming. Past dates, existing matchups and finals are skipped. Review notes and potential same-day conflicts start unchecked. Repeating a file uses the same deterministic IDs as Season setup. Avoid concurrent manual schedule changes during import. No school data ships with the app.

### Phase 18C · CoachIQ 1.0 competition rehearsal

After deploying, confirm LIVE 36F on both devices. Open Settings → Device checks → Open two-iPad gym check. Use a separate fictional program. Run the ten short checks and then a new four-period game. Use the printed play sequence with an independent paper book. Enter both observed running scores after every period. Confirm all 18 book values before posting and verify the manager loses access. Save the report privately. A run older than 24 hours needs a reset. Scores here are manual rehearsal entries, never live records.

The optional file comparison requires two fresh checks from the same origin, program and game. Files contain a game-specific browser marker, board and display comparison codes, plan, revision, timestamps and sync and storage indicators. Keep the files private. They omit raw IDs, operator details, names, scores and play data. A random seed stays in local browser storage. The codes support consistency checks only. Different browser profiles can run on one physical device, files can be edited, and a saved report cannot detect later changes or pending plays elsewhere. Compare every live screen in person before posting. Manual checks never unlock posting.

The emulator runs five full games and compares real device downloads in the regulation two-client game. Rehearse again on physical hardware over the gym network. Only a school owner can approve real competition use.

### Phase 18D · Import existing documents

In Game Day → Season setup, select a roster, a schedule or both. Choose documents separately or paste a table from Google Sheets. Players → Import roster and Competition setup → Load schedule file use the same reader. CoachIQ templates retain player IDs. CoachIQ schedule JSON stays available in Competition setup. Review conflicts and existing records before saving.

- Read XLSX, XLS, XLSM, ODS, CSV, TSV, plain text, DOCX tables and text PDFs. Choose a worksheet and adjust Match columns when necessary. Repeat for additional sheets. For cloud documents paste cells or download a copy. No cloud credentials required.
- Check the source lines and unused rows. Correct names, jersey numbers, dates, sites and times. Verify inferred years against a two-year season before selecting them. Multi-level schedules can use Varsity, JV and Freshman time columns. For existing players with changed names or jerseys use the current roster export to retain IDs.
- Processing runs locally. The on-demand document reader requires a connection on first load. Original documents, pasted source rows and comparison previews are never saved to the program. Only reviewed records enter the existing save flow. Use school-approved files and review all entries before saving.
- Limits include 10 MB per document, 30 PDF pages, 500 player entries and 120 games per review. Use values instead of formulas. Images, scanned pages, encrypted files, complex layouts and shared links can require copying text or exporting a simpler table. On iPad use Live Text for images. No automatic OCR or remote document service.

### Phase 18E · Courtside

In a live shared game, staff with report access can open Entry or Box score and tap **Huddle** for a period or game read. After marking a timeout in Coach, choose **Since timeout**. The clock keeps its current state. The shot strip shows up to six field goal attempts per team, newest on the right. Game goals and rotation alerts use the full game. The current five score starts at the last recorded lineup change. Treat reads as provisional until every station syncs.

Use **Views** on narrow screens to jump to a board. **Focus** stays active while switching views in the same session. In **Play log**, filter by team and jersey to check a player's entries before correcting a play.

### Phase 19A + 19B · Film Room

Staff with results access can open **History → Film Room** on a completed basketball game. The final log is verified online. Choose a local recording. A shared board supplies individual stat times. A locked solo backup supplies possession end times, with one clip per trip. Score-only games do not have enough detail.

1. Pause at the selected play and choose **Sync here**. All continuous footage uses that offset. The optional play clock is never required.
2. Check each period against the recording. If the camera stopped, select the first known basket in the new period, find it on video and sync again. Enable **Match each period separately** for edited recordings. Pin a late entry individually. Clips outside the video or across conflicting sync points stay unavailable.
3. Choose a playlist, period, team or jersey. Select a shot on the map, play the list or star plays for a teaching tape. **Draw** pauses the video for temporary markup.
4. Reopen the original file each visit. The recording stays on the device. Optional browser storage remembers timing and stars for the account, program, final revision and file metadata. Verify the file when restoring. Uncheck Remember to remove that saved selection before leaving a shared device.

These are estimated clip windows. The app does not recognize players or detect plays from pixels. Different device clocks, stat entry delays, missing footage and edits within a period may need individual pins. Use a continuous recording and automatic device time for the best results.

### Coach onboarding and search · 19C

Use **Find game or tool** to search by task, such as “import schedule”, “pair iPad”, “help” or “film”. Tool results reflect staff permissions. Completed game results open in History and clear previous filters. The program walkthrough also links to Film Room on a selected final for staff with results access. For new coaches, **Settings → Coach help** opens the walkthrough. Owners with teams can start Season setup directly under Competition setup in Settings.

### Coach help · Phase 20

Choose **Help** before sign-in or in the basketball workspace. Managers can still pair without an account. The nine-step practice game is a small local simulation with scripted feedback. No game, program, device pairing or permission is created. Use the gym checklist for real sync, offline recovery and final verification.

**Start here** uses the current program and role to offer setup shortcuts. **Larger controls** is a browser preference shared by users of that browser. Change it in Help or Settings → This device. Browser storage restrictions may prevent it from surviving a reload.

**Videos** searches 54 written lessons. The nine narrated chapters in public/coach-*.mp4 are fictional public examples, loaded one chapter at a time on selection. Keep student records and school-specific footage out of this directory. Only the text and rehearsal ship in the offline shell. The videos need connectivity. Release verification checks all 17 hosted files, including the MP4s. No Firestore changes or imports are required.

## Football · Depth chart

Select Football → Depth chart and choose the team level. Use **Roster** to set positions and availability first. Chart changes require a connection. A head coach can allow roster viewing and separately grant **Edit depth charts and packages** in Staff. Chart editors can view rosters without editing player records. Hub partners have no school access from Hub membership.

- Start on the field or open Depth list. Tap a spot, choose Starter, First backup or Second backup, then search by name, number or position. Each tap on an eligible player saves the selection. Use Make starter to swap ranks. Selecting a starter at another position opens a review before moving or swapping.
- **Suggest players** previews available position matches for vacant spots. It preserves existing choices. Suggestions use roster codes and available slots, without performance rankings. Check lineup flags missing players, starter availability, jersey conflicts and thin coverage. A reserve covering multiple positions is flagged.
- **Next up** proposes replacing out or missing starters with available reserves in depth order. It skips starters already on the field and uses each reserve once. Review before applying. Limited and unconfirmed starters require a coaching decision.
- **+ Package** starts from a layout or a copy. Matching labels may carry over when changing templates. Copies are independent. Give each spot a unique label. Each team supports 36 packages across offense, defense and special teams. Keep one per unit.
- Compare packages within a unit to see substitutions. **Player roles** shows assignments across all packages at the selected level. **Print chart** shows the selected package for printing or saving as a PDF. Keep printed rosters private.
- **Undo last change** is local to the open chart. Leaving the chart, switching team or receiving another coach’s update clears undo. If a save conflicts, review the new chart and retry. A removed roster player leaves a flagged spot until reassigned. Changing the player’s name or jersey keeps their existing assignments.

### Football Coordinator and photos · Phase 25C

Choose a level and add a game to Schedule. Under Coordinator choose that game, a unit and a package. Set availability under Players for all three units in this matchup. Calls and substitutions belong to the selected unit. Workload counts planned assignments. Final scores lock the plan, while personnel continues to reflect the current depth chart. Print a copy before changing the lineup if you need a permanent record. Use an online connection for planning.

Staff need roster and plan visibility to open Coordinator. Editing plans is a separate grant. The owner manages football headshots. Only upload approved images. Roster readers can view them. Reupload the original to widen a saved crop. The basketball tracker can show linked school headshots without putting them into game data.

### Phase 26A · Football GameDay

Open GameDay on a football matchup from Home or Schedule. The head coach starts the game and can cover all jobs or assign program members. Offense and defense cover scrimmage plays, punts and field goal decisions. Special teams handles kickoffs, conversions and setting overtime possessions. The head coach can override, undo, correct the game, advance the period and lock the final. Other staff can follow live. Keep notes appropriate for all staff.

Enter spots from the perspective of the team with the ball after the play. Use the official next spot on penalties, punts and changes of possession. Set the next receiver when starting a new half or overtime. The optional clock records a reading. Totals exclude return yardage, yards before lost fumbles and penalties. Corrections repair the current state. Use Undo to replace an incorrect play. Print from Stats or Drives. Official overtime procedures and unusual rulings remain the coach’s responsibility.

GameDay needs internet. Each save checks the game and version. If a save is interrupted, reconnect and confirm the last recorded play before retrying. The school stores a shared log (up to 1,200 entries) separately from basketball. Assigning a scorer authorizes live updates for that game without granting roster editing. Removing a game deletes its log. A tracked final locks both the log and score. Manual scores remain available for untracked games.

### Football GameDay · Player stats and ball placement

Tap the field at the end of the play, choose Run, Complete or Sack, and check the spot. Or tap the play first and enter the new yard line using Own or Opponent relative to the offense. Use the one-yard controls for fine positioning. The preview shows yardage and the next situation. A white marker shows the selected spot and the yellow line marks the first down.

Jerseys are optional on either team. With roster access, use the selector to distinguish teammates sharing a number. Authorized users see the current name for the stored roster ID. Game records store only numbers and optional IDs for player credits. Number-only entries remain separate from linked entries. The head coach can correct player credits under Drives before locking the score. Review missing credits under Players before finishing. Old plays remain uncredited until assigned. Numbers in notes are not automatically interpreted.

Passing and receiving yards reflect the same completed play. Sacks count against team net yards and separately as sacks taken. Shared tackles award assists, with half credit for shared sacks and tackles for loss. No return yards, fumble yardage or season rollup is inferred.

### Football · Phase 26C Coach

From a tracked game, choose Coach. Offense shows your snaps. Defense shows the opponent with the ball. Special teams covers both kicking units. The opening view follows your staff role until you choose a unit. Customize saves card choices locally per account and program. Time filters apply to the selected offense. Last 10 uses scrimmage plays only and omits full-drive red-zone counts. Down and distance filters apply to their own card.

A successful play gains at least half the yards needed on first down, 70% on second or converts on third or fourth. Explosive gains start at 10 rushing yards and 20 passing yards. Dropbacks include sacks and interceptions. Lost fumbles have no known play type. Pressure counts sacks, credited hurries or a pressure tag once per dropback. Only an explicit Clean tag counts as clean. Add optional tags while scoring or use Edit players & tags as head coach before locking the game.

Halftime uses the recorded Q1 and Q2 events. A live preview is available before Q3. When the head coach advances to Q3 a shortcut appears on Track. Review the first half anytime in Coach → Halftime, including after the game. Later scores do not change the report. Undo and first-half credit edits recompute it. Print or save PDF from that view.

### Football Playbook · 27A and 27B

Open Football → Playbook, pick a level and tap **Design play**. No roster or scheduled game is required. Start with Smash against Cover 3. Choose a formation or front to reset that unit. Apply a concept or coverage to replace its assignments. Line blocking changes only the five linemen. The starting point is a template, not a live analysis of the edited diagram.

Drag markers to align them. Select a player on the field or position strip, then choose a job or draw your own. Tap each turn or drag a path. Adjust the white dots and tap Done. Flip field mirrors both sides. Check spacing, leverage, eligibility and matchups after edits. Coverage targets are fixed points and do not follow a moved receiver. Save the named diagram online. Use Save as new play for a variation.

Plays are stored under programs/{program}/footballPlays with a team filter. As with Coordinator, viewing requires viewRoster and viewPlan across program levels. Editing also requires editPlan. Only the owner can delete. Transactions reject stale edits. Keep the dialog open on an unsuccessful save. This release requires Hosting and Firestore rules together. Diagrams are independent of the game log.

### Football Playbook · 27C and 27D

Open a play and tap **Watch → Play**. Use At snap, the timeline, speed and loop controls to teach an assignment. Select a marker or position to see its instructions. Pre-snap motion finishes at the player's diagram spot. Add the starting point first, then up to seven turns. Release controls the delay after the snap. Playback is illustrative and uses the drawn paths. It does not infer reactions, collisions, passing or game results.

**Organize play** saves the side, call number, personnel, folder, installs, situation and sideline reminder with the diagram. Separate multiple installs with commas. Player links use the current team roster IDs. A removed player shows Check roster until reassigned. Use distinct position labels or check left and right from the diagram's perspective. A formation reset clears assignments for that unit.

Print the visible results or include plays across filters for one print selection. The selection and custom print heading last only for this session. Call sheets, install diagrams and position cards omit roster names unless a coach typed them into a field. Choose Player card to include an assigned player's name. Handle printed or exported materials under school privacy policy.

No Firestore rule changes from 27B. Update all editors before adding motion and roster links. Older diagrams remain readable. No edits to the basketball workspace, live stats, Film Room or PlayerIQ are required.

### Football 30A and 30B · GameDay and play effectiveness

In Football GameDay, pick an optional team play on a run, pass, sack or turnover. The picker follows possession. Override formation or front and personnel for that snap, or enter just those details. Coaches with Playbook viewing access can use this while tracking. The head coach can fix links in Edit players & tags before the final. Keep the existing link when changing a player credit.

Coach and Stats → Play effectiveness uses the live log. Football → Analytics loads one team's tracked finals across its schedule. Choose a game to isolate it. Manually scored games and inconsistent finals are excluded with a notice. Select a comparison row to narrow the report and compare another dimension. Small samples are flagged. Review snaps for the evidence. A defensive stop means the opponent missed the success threshold on that snap. Packages describe the reported call, not a verified eleven-player lineup. The concept or coverage is the starting template.

Deploy Firestore rules and Hosting together. Existing plays need no migration. Private call snapshots live under programs/{program}/footballCalls/{game}, separate from the general staff log. Linking and log writes share a transaction. Private snapshots contain no assignments, routes or roster IDs. Only references on the current game log count. Removing a game removes the private document too. Prior games without links retain general analytics.

### Football 30C / 30D · Coordinator review

- GameDay → Coach → Offense or Defense shows earlier snaps on the same down in the same distance band (1–3, 4–6, 7+). The recent strip compares consecutive groups of five for that unit. Other windows and completed games switch to a recap. Tap a line to audit the plays. Choose a halftime topic per unit to print a first-half review.
- Analytics → Self-scout counts runs vs dropbacks on offense and recorded blitz vs no blitz on defense. Patterns require 75% and at least five classified snaps. Untagged defensive calls are unknown. Adjust the minimum, date range and situation before drawing conclusions. Printing omits the long play lists.
- Trends pools matching snaps. Tap a game bar for the same unit, situation and game in Breakdown. Staff report compares both units to up to three strictly earlier tracked games within the selected dates. Same-day games never enter each other's baseline. Staff notes last only in the current Analytics view. Print to keep them. Protect printed call details as you would the playbook.

### Football 30E · Offensive formations

Open Football → Playbook → + Formation. Drag the 11 players, tap a label to edit it, and use the arrow buttons for small adjustments. Move to line of scrimmage puts the selected player at the starting line. Save a unique name for this team. For a variation, create a new formation and choose the original under Start from.

Open Offensive formations → Design play or select a formation inside a play. Changing the alignment resets the offense, including jobs, motion and assigned players. Undo reverses that change. Save this alignment as a formation copies positions and labels from a play without saving the play itself. Playbook permissions apply. The head coach can delete templates. Saved plays and GameDay call records keep their own copy.

### Basketball · scoring on one iPad

- Use Standard tracking or Quick Entry. Record a missed 2 or 3. **Who got the rebound?** keeps your team on the left. Tap one of your five to credit the player and the team together, or tap a team if you missed the number. An offensive rebound continues the possession. A defensive rebound gives the other team the ball. The alternating possession arrow stays separate.
- On a dead ball, choose **Our ball** or **Their ball**. Neither adds a rebound. For free throws, keep entering attempts until the last live miss. A generic **No score** does not identify a missed shot.
- If play moves on, tap **Skip for now**, then use **rebounds to review** at the next whistle. Corrections across periods, different lineups or tracking gaps can update totals without rewriting later possessions. Check the possession log after a late correction.
- Tap **Steal + turnover** on defense and choose the player. That records both stats. Do not add another turnover. If you already recorded the turnover, use the optional Steal credit instead. Use Assist after a basket, Block after a miss and Foul drawn after a foul. The foul picker shows prior personal fouls.
- With shared assignments, the rebound prompt offers only the duties assigned to this device. A new play replaces the prompt. The single-tracker review list is separate. If devices are disconnected, agree who records each rebound and check the log on reconnect.

**Quick Entry with a lineup** · Tap **Choose five** before tipoff. Record a shot normally, then tap a jersey to credit our player. On a miss, answer the rebound question first. The jersey row labels the shot you are crediting, even if the other team now has the ball. You can keep scoring without choosing a number. Quick Entry skips locations. Use regular entry for shot charts.

To rehearse the basketball tracker from the repository root, build the offline app and run `python3 offline-app/tools/solo-game.py` with Playwright Chromium installed. This uses an isolated local game with fictional players.
