# Phase 44 · Pregame rehearsal

Use two iPads on the same CoachSense build (0.18.0), with LIVE 44 in Program. Use fictional teams and a local game for practice. A local final stays off the school schedule.

1. Turn on Wi-Fi and Bluetooth and allow Local Network on both iPads. For the offline test disconnect from internet access while keeping both radios on.
2. In Basketball choose Host local game. On the other iPad choose Join game. Compare the pairing details. Assign rebounds to the helper. Record a miss, a rebound and a made basket. Check the same period and score on both screens.
3. Lock the helper for 30 seconds. Check sync on the lead, keep scoring on the lead and reconnect the helper. Confirm the play log shows each play once. In Game check review any missing jersey or shot location, then return to Entry. Compare against the official book before advancing.
4. Finish and save the practice game. Repeat in Football with Start local game. Pair the assistant from Devices and assign a unit. Record a touchdown. Check for a pending conversion, then record a good kick. Verify seven points, both scoring plays and the player credit. Return from Coach with Back to play.
5. Reopen both games after restarting the app. Verify the score, period, log and final. Keep the lead copy until exports or school reports are verified.

For competition open the school schedule while online and start from the scheduled game. Confirm team names, roster, assignments and the local copy before leaving coverage. Reconnect after the game and verify the school report before clearing any copy.

## Automated coverage

From nearby, run node build.cjs and npm test. With Playwright and WebKit installed, run python Tests/two-ipads.py and python Tests/friday.py. These exercise the bundled pages with simulated native messages. They cannot verify physical pairing, iPadOS permissions, radio range or background suspension.
