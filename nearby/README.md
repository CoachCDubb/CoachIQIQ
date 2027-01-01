# CoachSense · Basketball GameDay for 1–8 iPads

## Basketball for iPad · 0.14.0

- Restyle the start screen, scoreboard, team cards and Coach tools. Keep scoring and last-play corrections together.
- Use Fast shots for result → shooter. Tap it again for the original shot chart. The preference stays on this game and device. Existing Quick Entry and drag controls remain available.
- Open Timeout view without logging a timeout. Toggle whole game and current period, see shooting, scoring runs, turnovers, rebound totals and foul counts, then compare real fives. Offense and defense require five field goal attempts by the corresponding side, margin requires five each, and rebounding requires five recorded rebounds. Substitution differences are informational.
- Check both devices against an independent overtime book after each period. Rehearse photo rosters, fast scoring, rebounds, switching back, refresh, assignment changes and recovery.

One TestFlight upload after merge. Use the same version on every iPad. Keep the existing LIVE 40 school deployment from #369. No new school configuration, security rules or data migration. Test real radios and large text on physical devices before live competition.
## Basketball • 0.13.0
- Start or resume from GameDay and reopen the saved book through My games.
- Preview an opponent file offline before using the roster. Show names with jerseys and available photos on rebound and scoring choices.
- Give coaches a period breakdown, team comparison, individual lines, scouting notes, season trends and a shareable game report. PDF player names are opt-in. Check notes and team names before sharing.
- Recover a lead game export into an independent local game. This does not send a second school result or restore device links.

## Release checks
Run nearby unit, offline WebKit, overtime, crew and football regression suites. On both physical iPads update between games, verify a real school roster and helper photo permission, reopen after disconnect, and inspect PDF pagination in Files. No hosting or rules change. Football, Film Room and PlayerIQ are out of scope.
## Phase 38 · Basketball controls

See [the screen and button comparison](PHASE-38.md). With LIVE 37 already deployed, install version 0.12.0 together between games. No new Firebase deployment or Apple credentials are required.


## Phases 35A through 36F

Finish active games and verify school saves before updating. Publish Hosting **LIVE 37** from the merged branch and install **0.11.0** on every iPad via TestFlight. No rules changes. Older builds and regular browsers retain the previous solo entry route.

- **Classic GameDay** — When the lead tracks field goals, select Offense or Defense, then Make or Miss, a spot on the court or the shot value, then a jersey. Use 1 pt for a made free throw. Switch sides after free throws if needed. Quick Entry opens individual stats. Classic GameDay switches back. The choice stays on this device for the game.
- **Existing game** — Resume the matchup from Program → Game Day online on the original lead. Approved headshots load automatically. Older saves match the original jersey and abbreviated name. New games also check player IDs. Helper sharing remains optional. No reimport is needed.
- **Switch or test** — Reopening the same matchup resumes it. To try a separate one-iPad game with this roster, tap Game options → One-iPad test game → Pause and switch. Test plays stay local. Tap Return to go back. Other paused games are under Game options → Saved games. Check pending plays before switching and re-pair any helpers on return. School uploads only run for the active game. Export completed games before clearing local copies to make room.
- **School game** — The owner opens Program → Game Day and selects One iPad or 2–8 iPads on a fresh matchup while online. Approved roster headshots load automatically on the lead. Wait for Saved to school. Use More → Original tracker for games already started there. A local game cannot be attached to a scheduled game afterward.
- **Local rehearsal** — Tap Basketball → One iPad · Local game or Host local game. Use fictional teams. For multiple devices, select the count including the lead. Open Choose who tracks each stat to adjust any suggestion. A helper with no entry duties opens the Coach Board.
- **Pair** — Keep Wi-Fi and Bluetooth on, allow Local Network, keep the app open and use automatic time. Give each helper the nine digits for their iPad number. The helper taps Basketball → Join game while signed out. Compare the second number in person before approving that device. Check Sync details for every assigned device.
- **Adjust** — Game options → iPads & assignments. Change any responsibility during a stoppage. New devices start as observers until assigned duties. Suggest assignments will redistribute duties. Removing one gives its responsibilities back to the lead. Check logs and resolve waiting plays first. An absent device can still have unsent plays. No automatic takeover on signal loss.
- **Photos** — In the same menu, enable photos individually after a helper connects, with school approval. Names and logos remain on the lead. Helpers receive jersey numbers, team color and game data. Approved portraits stay in helper memory and are excluded from helper saves and game exports. A new pairing requires fresh approval. Protect all devices as school records.
- **Recover** — Leave the apps open to retry. A restarted helper needs a new code for that iPad. A restarted lead needs to re-pair the group. Resolve any waiting play against the log. If a device is lost, review with the book before removing it. There is one authoritative lead. A helper cannot replace a lost lead automatically.
- **Finish** — Every active helper, including observers, taps Ready for final. Check Sync details, compare against the book and finish on the lead. Verify Final saved to school online before clearing copies.
- **Test coverage** — Tests/two-ipads.py includes eight offline browser contexts with a substituted native bridge. Rehearse the intended number of physical devices in the gym before competition. Apple radio capacity, interference, wake and school restrictions need physical validation.
- **Separate shot tracker** — The scorer taps Make or Miss. The location tracker selects Map last shot, places the dot and saves it. Play log → Add location also maps a previously recorded shot. Mapping never adds another attempt.
- **Possession** — Use Offense or Defense for your team. Made field goals, turnovers, steals and rebounds update the banner. Use Switch sides to correct it or set possession after free throws. The alternating arrow is independent. Tap its selected direction again to clear it. Check the Credit to line for stat ownership, especially on the second iPad.
- **Shots** — Use Map shot to tap or drag on the high-school court. Confirm the value with Make or Miss. Quick buttons skip mapping. Shot chart filters both teams by jersey, zone, result, shot value and period. Optional assists, blocks and steals require a tap. A rebound prompt appears on the assigned device.
- **Coach** — Customize game totals and optional numeric targets. These settings, the arrow and optional Game options → Shot clock are shared within the local game. Use automatic time on both iPads. Zero never records a turnover.

[Phase 34A · Native sign-in and app lock](SIGNIN.md)

Use a fictional program and a paper scorebook for the first scrimmage. Tap the current workspace name in the top bar to switch. **Program** opens the school account. **Basketball** and **Football** open local scoring. Keep the app open on both iPads.

## Phase 34B + 34C · 0.9.1

Update both iPads in TestFlight between games. Check **?** on both for the same version and build. Leave the school iPad signed out when it serves as a manager. Keep Wi-Fi and Bluetooth on and allow Local Network access. No internet service is needed for the local rehearsal. Sign-in and school uploads still need internet.

### Five-minute bench check

1. Use a fictional matchup with no live games on either device. On the personal iPad tap **Basketball → Host local game**. On the school iPad tap **Basketball → Join game**. Type the nine digits, compare the second number in person and approve only if it matches.
2. Set the starting five. Have the lead score a two and the manager record a rebound. Check **Sync details** on both. Verify one basket and one rebound.
3. With the devices away from a router, leave both radios on. Background one app long enough to see a disconnect on the other. Record one more assigned stat. Reopen, unlock and wait for the same pair to reconnect. Compare both logs. Never enter a waiting play twice. After a restart or sport change use **Pair again** with a new code on the lead.
4. Export both test copies before clearing. Rehearse **Football** separately. Start on the lead, tap **Devices → Pair iPads**, join on the assistant, compare numbers and assign a unit in **Staff**. Only the lead keeps entering plays during a disconnect. Check **Devices** and compare **Drives** before finishing. If an assistant cannot return, cancel pairing and check every play against the official book before confirming the manual check. A new edit invalidates that check.
5. Tap the padlock on a personal iPad. Confirm the unlock method, try **Lock now**, then switch apps and reopen. Verify your previous tab and game return. Anyone with the iPad passcode can unlock. Use school-approved storage for exports.

The approved pair is remembered only during the active session. A nearby sync confirms local copies only. For a scheduled basketball game check **Final saved to school** before clearing. Local football stays on the devices.

## Phase 33C + 33D · 0.8

[Rehearse local football](FRIDAY.md) with one lead and one assistant. Use separate saves and pairing channels for each sport. Switching sports disconnects the current pair.

[Start here for TestFlight](TESTFLIGHT.md). Tap the question mark in the iPad toolbar for the installed version and pairing guide.

Install the same build on both iPads. The Program tab opens your school website. Use the Basketball tab for the following steps. The sun button keeps the screen awake while the app is active. Tap it to allow normal auto-lock.

- **Sync details** shows the local play count, connection, waiting plays and school upload separately. Plays waiting on the manager are saved there. Never enter them a second time on the lead.
- Keep the app open on both devices. If a reply is missing the manager retries the original play ID. After a prolonged silence, check the lead and use **Pair again**. After relaunch, the lead opens a new code. On the manager use **Reconnect to lead**. Always compare the confirmation numbers.
- If a save fails, compare the play log with paper before entering a missing play. A backup warning alone means the primary save succeeded. Make room on the device.
- If a saved game cannot open, unlock and tap **Retry saved game** first. When a valid recovery copy is available, check its teams, score, period and waiting count against paper. Only then choose **Use recovery copy → Restore game**. The last plays may be missing. If neither copy opens, preserve both devices, use the paper book and ask for support. Never reinstall or clear storage to fix this.
- Each new save replaces the on-device recovery copy. Clearing the game clears both copies. Export separately before clearing. The recovery copy cannot help with a lost or wiped device.
- A conflicting log pauses pairing. Preserve both logs and compare with the book before choosing what to correct. No automatic merge of unrelated play histories.

## Hand the iPad to a first-time coach

On the school sign-in page tap **Try iPad scoring**. Already signed in? Choose **Help → Try iPad scoring**. No pairing or school record is needed. This uses the two-iPad app’s lead screen with all stats assigned to one person. Safari’s live Shared stats and solo screens are different.

1. Ask a new coach to run the short sample without a demonstration. Let them decide when to use **Show hint**. **Retry step** keeps the earlier correct plays.
2. Check for Emberbay 3, Flintvale 2. Our #00 should have 2 points, #0 one defensive rebound and #5 one free throw. Flintvale has 2 points without a jersey.
3. Ask which team gets the next stat, how to change a two to a three and where to check missing jerseys. Note any hesitation or mis-taps. Exit practice to discard the sample.

This checks scoring skills. Test the connection separately with the installed app before relying on it at a game.

## At a timeout or period break

- On the installed iPad scoring screen tap **Coach**. Switch between this period and **Whole game**. The foul list counts the whole game. Four fouls is a reminder to check the book, regardless of your league’s disqualification limit.
- On the website in **Shared stats**, open **Box score → Compare this period and the whole game**. To give a player credit for a team stat, tap the team's **Review** button. On the installed screen use **Box score → Find missing jerseys**. Use **Correct**, tap the jersey and check the score preview. The five shown are the players recorded at the time. A legitimate team rebound can stay blank.
- After a lineup or assignment change on the installed screen, check the highlighted team. If asked, choose the jersey again or tap **Team only**. If a sent play is still waiting while connected, use **Retry waiting plays**. Repeating the stat would create a new play.
- On the installed lead use **Next period** or **Finish game → Compare with paper scorebook**. Enter each team's running total including all periods. A mismatch pauses that button. Cancel and check the log before proceeding. The comparison is optional and cleared when the dialog closes. On the website use **Check scorebook** in Game settings, which also asks for points in each period.

## Before you travel

1. Confirm **LIVE 31C** on the school sign-in screen. Install the same signed CoachSense build on both iPads. A Safari shortcut cannot use the direct connection.
2. Sign in on the lead iPad with the head coach’s CoachSense email and password. The embedded sign-in screen does not support Google popups. Keep the manager signed out.
3. On the lead, open **Program → Game Day** and choose an unstarted basketball game. Use **One iPad** for the regular solo tracker. For two devices tap **Two iPads → Set up two iPads**. The schedule and jerseys load from school. An existing solo backup, live game or device plan must use its original workflow.
4. Check the stats for the manager. The lead handles everything else. Tap **Show join code**. Wait for **Saved to school** before traveling. This reserves the game for this lead. Do not start another tracker or delete the game.
5. On the manager iPad tap **Basketball → Join game**. Enter the nine digits from the lead. Compare the second number on both screens and tap **Numbers match** only if identical. Allow Local Network access on both iPads. Keep codes private.

## At the gym

- Keep Wi-Fi and Bluetooth switched on. You can disconnect from the gym network and turn off cellular and Personal Hotspot. The direct connection carries plays even when neither device has internet.
- Wait for **Synced** on both. On the lead tap **Set our starting five**. Select five jerseys and confirm. Select the team and jersey before each stat. The team stays selected. A stat without a jersey goes to the team only.
- Use **Change five** after substitutions. The lead can reassign stats in **Game options**. For a wrong jersey, team or shot, tap **Correct** on the last play or in **Play log**. Check the score preview before saving. Use **Undo** only to remove a play. Use **Box score → Find missing jerseys** to check team-only entries. Wait for both iPads to sync before changing the five, duties or period.
- **Synced** refers to the two iPads. **Saved on this iPad · Waiting for school sync** means the school account is behind. Keep scoring. The lead retries automatically when online, signed in with the same program open.
- If the iPads separate, plays wait locally. Keep both apps open. If the link does not return, use **Game options → Pair again** on both and enter the new code. After a restart use the lead’s new code and **Reconnect to lead** on the manager. Never enter a waiting play twice. If duties, period or lineup changed, compare the play with your book before discarding or correcting it.

## Finish and check

1. Check both box scores and logs against paper. Manager taps **Ready for final**. Lead taps **Finish game → Save final**. Wait for FINAL on both.
2. Use **Save game file → Save to Files** on both iPads. The JSON file is for review. There is no in-app file restore. Protect it like a school record.
3. Reconnect the lead to the internet. Keep the app open. If necessary open **Program**, sign back in and select the original school. Return to **Basketball** and wait for **Final saved to school**. A long game can take several minutes. Check **Program → History → Box score** and season player totals. Do not enter a separate score.
4. Only after verification, clear the manager’s copy in **Game options**. The lead can replace a confirmed final when starting the next game. If sync is blocked, keep the app installed and both game copies intact. Check the original account and school game before trying again.

**Host local game** is for unlinked games. It never uploads to school. The full Program screen needs internet. The direct game is designed for one lead and one manager. Both are required to finish. There is one local game per device. A lost lead device or unresolved server conflict can prevent completion. Keep a paper book until physical device testing passes.

## Mac installation for the pilot

The website and the native app are released separately. Deploy the verified school build to coachiq-production-33346 first. The app is pinned to that school origin. TestFlight requires a signed distribution build and an Apple Developer team. No TestFlight invitation has been issued by this build.

1. Install Xcode with iOS support. Add your Apple account in Xcode settings. Use iPadOS 16 or later and check school device restrictions.
2. Download the **CoachIQ-Mac-project** artifact from the successful **CoachIQ iPad** GitHub Actions run. Extract it and open **CoachIQNearby.xcodeproj**. The project retains its internal name for compatibility. The Home Screen label is **CoachSense**.
3. Select the CoachIQNearby app target and **Signing & Capabilities**. Choose automatic signing and your team. Set a unique bundle identifier for your team if required. Connect an iPad, trust the Mac, enable Developer Mode if prompted, select the device and press Run. Repeat for the other iPad. Development builds can expire.
4. If building from source instead of the artifact, install XcodeGen with Homebrew. From the repository root run `npm ci --prefix foundation && node nearby/build.cjs`, then `cd nearby && xcodegen generate && open CoachIQNearby.xcodeproj`. The source kit already includes the bundled App/Court.html and starts in the nearby folder.

## What to verify before competition

With both radios on and both devices disconnected from networks, record a made shot on the lead and a rebound on the manager. Compare scores and player credits. Interrupt the link, restore it, and verify each waiting play arrives once. Correct a play, substitute, advance a period and finish offline. Reconnect only the lead. Check one final, one box score and the correct player credits on a laptop. Confirm the same final survives reopening the app. Check real device discovery, range, interruptions, files and school account access separately from automated checks.

## Coach → Best five

Compare groups that actually played together. Set the five before tipoff and update each substitution. Multiple shifts with the same jerseys count together. Plays before a complete five do not count. The current five is marked. Small samples stay unranked.

- **Best offense** ranks the most field-goal points per shot. **Best defense** ranks the fewest opponent field-goal points per shot. Both require five attempts on the relevant side. Free throws are excluded from these two rates. The single-device possession tracker uses points per completed possession instead.
- **Scoring margin** compares points scored minus points allowed, including free throws in Nearby. Five attempts per team are needed to rank. Longer shifts have more chances to build a lead.
- **Rebounding** compares our share of all recorded rebounds, with five boards needed to rank. Record both teams’ rebounds for a fair comparison.

## Phase 36 · Website and offline coverage

| Area | Available on the bench | Boundaries |
| --- | --- | --- |
| 36A · School | Program loads the existing school website. Open the scheduled game while online. | Sign-in, roster changes, season history and school uploads need internet. A local test never writes to school. |
| 36B · Navigation | The workspace menu keeps the current sport visible. Program returns to school. The browser sample offers Explore GameDay with the same local scorer. | Switching sports stops nearby links. Re-pair on return. Sample games clear on exit. |
| 36C · Entry | Tap Make or Miss, tap or drag on the court and select a jersey. Manual 2 PT and 3 PT skip location. Free throws saves one to three attempts as a group. And-one uses the last basket's shooter. | Record the foul separately. The last made free throw switches possession. Check the banner after technicals or retained possession. Individual FT controls remain available on split crews. |
| 36D · Devices | One lead, up to seven helpers. New games add paint touches, charges taken, loose balls and deflections under Quick Entry and assignments. Late locations attach to shot IDs. | Use matching builds. Existing games retain their original stat permissions. The earlier web-only possession tracker has a separate save format. Finish existing games where they started. |
| 36E · Review | Website shot chart, shot zones, player lines, targets, runs, best fives, box score and a shareable text report use the confirmed log. New scheduled games save selected scouting fields and objectives at setup for the lead only. | Targets stay with the local board. Manual goals require coach review. The nearby scorer does not replicate all legacy custom tags, tactical breakdowns, manual grading or season reports. Reports are snapshots. Verify pending plays before sharing. |
| 36F · Rehearsal | The guided web sample, independent overtime book, eight-page reconnect test and rules emulator exercise different parts of the flow. | TestFlight hardware checks remain necessary. Browser simulations substitute the file and radio bridge. |

### Physical acceptance check

Use fictional teams, with both iPads on the same build. Start a local two-device game. Leave Wi-Fi and Bluetooth on with no internet connection. Assign shot locations to iPad 2. Make a two on the lead and add its location on the helper. Both charts must show one attempt and the score must stay 2–0. Disconnect the helper, queue one assigned rebound, reconnect, then compare both logs before continuing. Verify a full restart and re-pair. Compare a saved final and the exported report to the paper book. Repeat on a disposable scheduled fixture with school access restored and verify History before relying on school sync. Rehearse the actual number of iPads intended for competition.

## 37 · Coach Board and scoring

- On Entry, choose Make or Miss. Drag the jersey or headshot onto the court. Release inside the court to save. Near the arc confirm the value. When another helper maps, the scorer enters the value and the helper maps that existing attempt.
- On Shot chart select the team in possession and the current period or all periods. Drag a jersey onto the chart and choose Make or Miss. Only the assigned scorer who owns locations can do this. Off-court drops cancel.
- On the lead, Tag possession adds the website action tags and a custom call or coverage. Choose next or last. Use stat controls for offensive rebounds, deflections and paint touches. A tag follows a shot, free throw or turnover. Correcting the scoring team or points retires affected tags. Recheck the log before retagging.
- Coach → Customize uses the website presets, card order, thresholds and previews. Lead changes apply to the current game across the crew. Program defaults are copied during setup. Each device can switch between Live, Timeout and Halftime independently. Mark timeout sets the comparison boundary. Stat targets keeps prior numeric goals accessible.
- The board estimates possessions from the shared play log. Offensive rebounds extend a trip. A recorded turnover counts once even when the steal is also credited. Free throws after a make by the same team are treated as a continuation. Technical shots, missing rebounds or out-of-order credits can affect possession-based cards. Compare against the book.
- Grade scheduled manual objectives on the lead using Yes, No or N/A. Undo removes the latest answer. Coach tracked counts Yes, Execution % excludes N/A and Best streak counts consecutive Yes answers separated by No. New scheduled games on LIVE 37 and 0.11.0 publish grades and tactical tags. Earlier games retain the previous permissions. Objective labels and choices appear in school reports. Keep labels appropriate for the crew. Private scouting notes remain on the lead.
- Season reports on the lead shows up to 100 previous team finals saved at setup. Open season analytics connects to the full website report for the signed-in school. Local games have no school season. Rehearse on the intended devices before using this build in competition.
