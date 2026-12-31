# CoachIQ release review · GameDay 2026.10.30.77

**Recommendation — supervised pilot after deployment checks. Hold public sales.** This is a repository and browser review. Live Google tenant behavior, device retention, privacy compliance and sustained multi-school load remain unverified.

## What ships together

- The Live Game page opens the shared GameDay tracker in CoachIQ. Open a fresh setup to carry in the opponent, scouting and objectives. Use the roster checkbox on Live Game to include accessible team rosters when opening the library. A prepared matchup includes its own roster.
- A final is locked locally before the authorized result import. Imports create a completed record separate from the preparation. In integrated Track, Lock and send queues the result on this device. A queued result retries when Track reconnects or reopens online under the same account and team access. If delivery needs attention, open the final and retry the identical result. Standalone exports still require manual import. A completed import does not synchronize ongoing edits or every GameDay-only statistic with legacy reports.
- Integrated storage is local to browser, origin, spreadsheet, staff identity and access scope. A change in permissions, deployment origin or browser may make an old library unavailable. The namespace prevents accidental mixing and does not protect data against someone controlling the same browser profile. Use separate managed profiles. Take independent backups before changes.
- For offline reopening, prepare the standalone Home Screen app before travel. Existing standalone games stay there. Use backup export/import for deliberate migration. Never record one game in both libraries. There is no automatic merge, cloud backup or multi-writer live sync.
- Season filters scope opponent reports. Unlabeled seasons can span years. Automatic rematch history requires a season. Scouting uses recorded opponent events and jersey/name combinations. Gaps and missing attribution limit interpretation. Season trends compare the latest three eligible games with the preceding three.

## Phase 6.5 pilot update

For the subsequent Phase 7 staff and shot picker changes, see [the pilot guide](PHASE-7-PILOT.md).

For a project already running 2026.10.30.56, use the eleven changed Apps Script files in this release. Compare them with an exported copy of the live project first, especially where the live project has changes absent from GitHub. Preserve those changes. Test on an isolated copy with synthetic data and confirm its workbook binding before writing.

- Access and setup — SettingsService.gs, OnboardingService.gs
- Tracking and reports — OfflineGameService.gs, GameService.gs, GameReviewService.gs, AnalyticsService.gs, ScoutingService.gs
- Other workbook access — BackupService.gs, InsightService.gs, CoachTrainingService.gs, PracticeSessionService.gs

Run checkGameDayInstall in the Apps Script editor. Expect GameDay ready · 2026.10.30.77. Deploy a new test version. Before rolling out, verify that Google supplies the signed-in email, the owner can configure staff and a registered Head Coach can reopen settings. Ownerless workbooks with no configured staff will fail setup. Invalid staff JSON must be restored from a trusted backup. Preserve the prior deployment for rollback.

### Coach rehearsal

1. Find a saved matchup by opponent, switch between finals and in-progress games, then clear filters. Resume an unfinished game.
2. Use Game options → Backups & device check. Download and verify each file. Verification checks file readability and game validation. Also test full import in a clean browser profile.
3. Use Game options → Finish game. Compare each period with a paper scorebook. Check that a tie keeps the game open and a different official score displays a warning. Verify player totals independently, including offensive rebounds after free throws.
4. Use an independent tracker for a complete game. Record missed or repeated taps, ambiguous prompts, time to substitute and whether the coach can find the last lineup and timeout stats unassisted. Compare field goals, free throws, fouls, turnovers, possession counts and rebounds by side and player. Save any mismatch with its period and play number.

## Release procedure

1. Back up the spreadsheet, the current Apps Script version and local games. Build with `npm ci --prefix offline-app` and `npm --prefix offline-app run build`. The generated GameDayBundle.html contains only the static client. Never paste any roster into that file.
2. Merge and verify the Pages workflow. This publishes the standalone build only. Update the bound Apps Script project with Game.html, Scripts.html and OfflineGameService.gs from the same revision. Preserve the project's other files and configuration. Version and deploy the updated web app to a test school first.
3. With a test owner, limited coach and unauthorized account, check allowed teams, redacted roster fields, a denied team, and a revoked user. Use artificial data. Confirm the embedded frame, signed-in email, browser storage and server callbacks work under the actual Google sandbox.
4. Run a two-device rehearsal. Test in portrait and landscape, including an uncredited shot, dead ball, final FT, substitution, timeout, halftime, correction and final. Confirm a branded PDF has readable tables. Confirm Lock and send offline. Test both reconnecting with Track open and reopening Track online. Check for Saved to CoachIQ after each test. Verify exactly one final, correct score, player attribution, period and season in both views. Restore a backup on a clean device and compare the log. Run offline-app/READINESS.md on the standalone app.
5. Stop rollout on lost events, duplicates, unauthorized access, or a failed restore. Preserve both backups and the locked payload. Restore the prior Apps Script deployment and Pages build together. Do not clear device storage or delete staged import rows during rollback.

## Findings and work before sale

| Priority | Evidence and impact | Release condition |
| --- | --- | --- |
| Blocker | Setup checks workbook ownership and signed-in staff identity. Missing identity, invalid directory data and unlisted users now stop access through the shared staff check. The manifest still requests ANYONE and USER_ACCESSING. | Restrict deployments to approved users. Verify each role against the live web app and spreadsheet sharing. Check routes outside the common guard before admitting other schools. |
| Blocker | IndexedDB save history shares device failure and removal risks. No remote live-game recovery or conflict resolution across devices. | Define a recovery target, provide school-controlled backups and demonstrate restore after device loss. Separate local profiles and validate data removal on staff departure. |
| Blocker | Rosters, photos, scouting, exported files and generated PDFs may contain student records. | Establish school authorization, data retention, deletion, export controls, support access and incident procedures. Review student privacy requirements in each target market. |
| High | Browser simulation cannot establish Apps Script quotas, Sheet lock contention, response latency or origin stability. No representative fleet telemetry was reviewed. | Run consented load and failure drills, document quotas, monitor failed saves and retries without logging player data, and assign support and rollback owners. |
| High | Tracking coverage and lineup attribution depend on the operator. Automated tests do not certify official statistics. | Compare full recorded games against an independent scorebook and film. Measure missed events, correction time, PDF readability and substitution speed with unfamiliar staff. |
| High | The embedded tracker and standalone app use separate storage. Legacy analytics import only supported fields. | Publish a verified field mapping, reconcile totals in both systems, and test school onboarding and migrations before promising seamless continuity. |

## Evidence

Local clean installation reproduced the embedded bundle. The release validator, syntax checks, 363 main tests and 276 GameDay tests passed. Chromium tablet automation exercised the actual embedded bundle with simulated Google RPC, timeout card visibility, offline opponent reporting, logo upload and PDF output. npm audit reported no known dependency vulnerabilities for the checked lockfile. None of these checks certify a live deployment.
