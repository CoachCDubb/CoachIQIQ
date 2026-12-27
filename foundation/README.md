# Phase 8B · Program headquarters

Upgrade the existing 8A development project after merging. Run in Google Cloud Shell with the same account as last time. This publishes the development Hosting site and replaces its Firestore rules. It leaves the original tracker, Apps Script and Sheets alone. No separate Firebase login is needed when Cloud Shell already has access.

```sh
workdir=$(mktemp -d) &&
git clone --depth 1 https://github.com/CoachCDubb/CoachIQIQ.git "$workdir/coach" &&
cd "$workdir/coach/foundation" &&
npm ci && npm run build &&
npx firebase deploy --project coachiq-development-c5e14 --only firestore:rules,hosting
```

## Rehearsal

1. Open https://coachiq-development-c5e14.web.app and sign in with the original account. Existing programs keep their IDs, members and owner. Existing assistants start without edit permissions. Use Settings to rename a varsity-only program for the school, set a season label, color and optional logo. The season is a label only. Changing it keeps all games in the record.
2. Add Varsity and JV under Teams. Schedule two test games, enter one final and confirm the Home record changes when you filter by team. Scheduled includes games awaiting a score. The GameDay link opens the separate standalone tracker. Scores and teams require manual entry. No automatic transfers.
3. In Staff copy the invitation link. Open it on another device under a different verified account. Tap Request access. The owner checks the verified email and assigns a display name, role and permissions. The link alone grants no access. It can be reused. No automatic email is sent.
4. Try Read only, then enable schedule or results for an assistant. Roles are labels except Read only, which blocks both. Permissions apply to all teams. Only the owner manages settings, teams, staff and game removal. Remove access and check that the other screen loses the program. Staff see member IDs and display names. Only the owner can read pending request emails.
5. Keep this pilot limited to test data. School ownership checks, abuse prevention, player data, live game sync, scouting and practice remain outside this site.

## Local development

Use Node 24 and Java 25. Run npm ci, npm run build and npm test. Tests use a demo Firestore emulator. For browser testing run npx firebase emulators:start --project demo-coachiq --only auth,firestore and serve public on 127.0.0.1. Only that exact hostname selects emulators. Never include a service account key in the client.
