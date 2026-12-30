# CoachIQ Nearby · Two-iPad pilot

Use this build in a scrimmage with a paper scorebook. The direct connection needs the native app installed on both iPads. The school site and its Home Screen shortcut still use internet sync. Deploying the website alone will not install Nearby.

## Prepare the iPads

Have someone with a Mac, Xcode and an Apple signing team install the same build on both devices. Use iPadOS 16 or later. For a managed school device, check with the device administrator.

1. Open Xcode once, accept the license and install iOS support. Add your Apple account in Xcode settings. Install XcodeGen with Homebrew using `brew install xcodegen`.
2. The downloaded source kit includes the bundled court screen. If building from the repository instead, run `npm ci --prefix foundation && node nearby/build.cjs` from the repository root, then `cd nearby`.
3. In Terminal, in the folder containing project.yml, run `xcodegen generate && open CoachIQNearby.xcodeproj`.
4. Select the CoachIQNearby target. In Signing & Capabilities select your team and automatic signing. Use a unique bundle identifier registered to your team. Connect each iPad in turn, trust the Mac, enable Developer Mode if prompted, select the iPad as the destination and press Run. A development build can expire. TestFlight distribution requires Apple Developer Program membership.

## Set up one game

1. Optional before leaving school, open a scheduled game that has no shared tracker. Choose **More → Save for nearby iPads → Save matchup**. Store the file locally on the lead iPad in Files. It carries the teams, date, time and up to 20 jersey numbers. Player names and staff credentials stay out of the file.
2. Leave Wi-Fi and Bluetooth switched on in Settings. No router, Wi-Fi network, cellular service or personal hotspot should be needed. For a real test disconnect both from networks, disable cellular data and turn off Personal Hotspot. Allow Local Network access when prompted. Keep both apps in front and both devices charged.
3. Lead taps **Host game**. Load the matchup file or type the teams and jerseys. Check what the manager will record for both teams. Tap **Create game**.
4. Manager taps **Join nearby game** and types the nine digits on the lead iPad. Compare the second number on both screens. Lead taps **Numbers match** only if identical. Keep codes private.
5. Wait for **Synced** on both. Lead taps **Set our starting five**, selects five jerseys and confirms. Tap a team, jersey and stat for each play. Choosing no jersey gives the stat to the team only. The team stays selected. Select the jersey again for each play.
6. Lead uses **Change five** before recording plays for a new group. **Game options → Apply duties** changes responsibilities when synced. The lead can correct the play log with **Undo**. Use **Next period** after comparing scores.

## Test the connection and finish

- Have the manager record a rebound. Check both box scores. Move out of range or close the manager app for a test. While disconnected record one play per device with the same five. Wait for both to sync and verify each appears exactly once. Never re-enter a waiting play just because the score has not changed.
- If pairing stalls, keep both game copies. Lead uses **Game options → Pair again** or **Resume hosting**. Manager uses **Pair again** or **Reconnect to lead** with the new code. After a restart repeat pairing on both iPads. Check Settings → Privacy & Security → Local Network if discovery fails.
- A change of five, period or duties can leave an earlier play waiting for review. Compare the paper book and log first. Save the game file before discarding. Discard removes a queued play. It does not restore a missing play to its original lineup. Record any discrepancy separately. Avoid changing lineups while plays are waiting.
- Check the score, both teams’ totals, player credits and the play log against paper. Manager taps **Ready for final**. Lead taps **Finish game → Save final**. Wait for both iPads to show FINAL and the same score. Use **Save game file → Save to Files** on both before clearing either. Protect these files like school records.
- One game is stored per device. The JSON export is for review, with no in-app restore yet. The app excludes its internal save from device backup. Do not delete or reinstall during a game. A lost lead or a missing manager can prevent a synced final. Keep the paper book.

## Coach → Best five

Compare groups that actually played together. Set the five before tipoff and update each substitution. Multiple shifts with the same jerseys count together. Plays before a complete five do not count. The current five is marked. Small samples stay unranked.

- **Best offense** ranks the most field-goal points per shot. **Best defense** ranks the fewest opponent field-goal points per shot. Both require five attempts on the relevant side. Free throws are excluded from these two rates. The single-device possession tracker uses points per completed possession instead.
- **Scoring margin** compares points scored minus points allowed, including free throws in Nearby. Five attempts per team are needed to rank. Longer shifts have more chances to build a lead.
- **Rebounding** compares our share of all recorded rebounds, with five boards needed to rank. Record both teams’ rebounds for a fair comparison.

## Scope and verification

This pilot covers one lead and one manager, period changes, core box-score stats, substitutions and lineup comparisons. Keep using the scoreboard for time. There is no shot chart or automatic school upload in Nearby. Enter the final score manually in the school schedule. Do not run a second school tracker for the same game. Nearby player stats do not populate school season totals.

From the repository root after building, run `npm --prefix nearby test` and `python nearby/Tests/two-ipads.py` with Playwright and Chromium available. The page test replaces the Apple transport and file bridge. Only a physical rehearsal can verify discovery, permissions, background interruptions and radio range. Verify both devices without internet before relying on this in competition.
