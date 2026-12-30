# Phase 8 · Live staff view pilot

Upgrade from #267 by replacing OfflineGameService.gs, OnboardingService.gs and Scripts.html together in the pilot Apps Script project. Save a copy of your existing files first. Run checkCoachIQSetup and look for GameDay 2026.10.30.67 (the setup label stays 7.3). Update the web app deployment to a new version and reopen both iPads. Use the same program and two signed-in staff profiles with session permissions and access to the selected team.

## Rehearse with a test game

1. Assistant opens Track in CoachIQ, selects a configured team and starts a game. Tap Share live then Start sharing. Give the 10-character code privately to the coach.
2. Coach opens Track in CoachIQ and goes to Game center. Tap Watch live, enter the code and tap Watch game. Check the opponent and period. This screen only reads team totals.
3. Record a basket and finish the possession. Allow about 25 seconds plus network time for the two screens to agree. Undo it and compare again. PPP uses possession points and excludes score-only corrections. Untracked categories may show zero.
4. Turn off Wi-Fi on the assistant's iPad. Keep the tracker open. Record another basket. Look for Updates delayed on the coach's iPad after 30 seconds. Reconnect within a minute and check both scores.
5. Tap the sharing code and Stop sharing. Check the coach's screen on its next refresh. Test a restricted staff account too. It should be unable to view a different team's feed.

## Limits

Only the integrated tracker can share. The standalone offline app has no staff connection. The tracker publishes approximately every 12 seconds and the viewer checks every 10 seconds while visible. Closing the app, backgrounding it or losing connectivity can interrupt sharing. The temporary cache may disappear early and expires after two minutes without updates. Stop and restart sharing to issue a new code. The code alone grants no access.

Use one tracking device. The staff view cannot recover a game. Keep using Back up during breaks and send the final separately. This pilot does not include automatic cloud backup, editor handoff, billing or subscription enforcement. Verify Google account permissions, service quotas and performance on gym Wi-Fi before live use.
