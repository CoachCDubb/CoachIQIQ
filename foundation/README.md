# Phase 8C.1 · Scheduled GameDay

Upgrade the existing 8B development project after merging. Run in Google Cloud Shell with the same account as last time. This publishes the development Hosting site and replaces its Firestore rules. It leaves the original tracker, Apps Script and Sheets alone. No separate Firebase login is needed when Cloud Shell already has access.

```sh
workdir=$(mktemp -d) &&
git clone --depth 1 https://github.com/CoachCDubb/CoachIQIQ.git "$workdir/coach" &&
cd "$workdir/coach/foundation" &&
npm ci && npm run build &&
npx firebase deploy --project coachiq-development-c5e14 --only firestore:rules,hosting
```

## Rehearsal

1. Open https://coachiq-development-c5e14.web.app and sign in with the original account. Existing programs keep their IDs, members and owner. Existing assistants start without edit permissions. Use Settings to rename a varsity-only program for the school, set a season label, color and optional logo. The season is a label only. Changing it keeps all games in the record.
2. Add Varsity and JV under Teams. Schedule two test games, enter one final and confirm the Home record changes when you filter by team. Scheduled includes games awaiting a score. The standalone link remains separate. Use Start / resume to connect a scheduled game.
3. In Staff copy the invitation link. Open it on another device under a different verified account. Tap Request access. The owner checks the verified email and assigns a display name, role and permissions. The link alone grants no access. It can be reused. No automatic email is sent.
4. Try Read only, then enable schedule or results for an assistant. Roles are labels except Read only, which blocks both. Permissions apply to all teams. Only the owner manages settings, teams, staff and game removal. Remove access and check that the other screen loses the program. Staff see member IDs and display names. Only the owner can read pending request emails.
5. Keep this pilot limited to test data. School ownership checks, abuse prevention, player data, live game sync, scouting and practice remain outside this site.

## Local development

Use Node 24 and Java 25. Run npm ci, npm run build and npm test. Tests use a demo Firestore emulator. For browser testing run npx firebase emulators:start --project demo-coachiq --only auth,firestore and serve public on 127.0.0.1. Only that exact hostname selects emulators. Never include a service account key in the client.

## Offline game rehearsal

Use a normal browser on one personal iPad with a device passcode. Open the site from its root URL in the browser or Home Screen app you will actually use. These may store data separately. Sign in online, schedule a test game, then choose Start / resume. The owner or a coach with results permission can track. Select the option to keep the account signed in only on a trusted device. This stores the latest matchup shortcut and keeps this account signed in until sign-out. Sign out before handing over a device. Browser storage still retains game data. Do not use a shared device for sensitive data.

Open tracker, keep the scheduled team names and date, and start the game. Turn on airplane mode, record a basket, close the tab and reopen the same site. Choose Reopen on this device and resume the saved game. Verify the score. If this fails on your iPad, keep the tab open and use the existing standalone offline tracker as your fallback. Without trusted mode keep the tab open. Storage clearing, private browsing and browser eviction can prevent recovery. Save manual backups at breaks.

Finish game, close the postgame report and confirm Send final. A queued final retries when connected with that tracker open or when reopened. If interrupted, reopen the same matchup and check delivery or tap Retry. Confirm the record in Home. A conflicting posted score requires review. Editing the score on the dashboard is a separate manual correction. Only final scores transfer. No live play sync, cloud recovery of plays or simultaneous input. The original standalone and Apps Script trackers have separate storage.

To receive future updates, open the site online, close all its tabs and reopen it. The worker caches public assets only. The integrated engine is embedded from the repository GameDayBundle.html by npm run build.
