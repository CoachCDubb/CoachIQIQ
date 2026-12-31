# School release and recovery

The development URL remains a rehearsal site. Run this checklist with the school administrator before admitting real players. Record the release commit, approver, date, project, backup owner and test outcome in the school's private records.

## Before building

1. Agree on permitted fields, consent, retention periods, access requests, secure downloads, device custody, incident reporting and who can authorize deletion. Review the in-app data notice with the school. Supply a school contact and any required privacy policy before rollout.
2. Create a separate school-controlled Firebase project. Limit console roles, protect admin accounts with MFA and establish a second recovery administrator. Set billing alerts, usage monitoring and support ownership. Choose an approved Firestore location and Native mode. Start with locked rules.
3. Register a Web app. Enable Google and email/password sign-in for staff and Anonymous for paired managers. Review authorized domains, reset and verification templates, password policy and email enumeration protection. Use the primary Hosting site. This build supports only the default project web.app and firebaseapp.com domains.
4. Enable scheduled Firestore backups and agree on retention and acceptable data loss. Consider point-in-time recovery. Test restoring to a separate database before use. [Firestore backups](https://firebase.google.com/docs/firestore/backups) cover database records. Protect Auth identities and provider settings separately. Keep Hosting, rules and configuration under change control.
5. Use [School project setup](SCHOOL.md) to check the default database and Web app automatically. For a project with multiple Web apps, save the selected Web configuration as plain JSON outside the checkout. Never put an admin key, service account, school exports or real rosters in the repository or Hosting folder.

## Build and verify

If School project setup already printed a release folder, skip this build block. For a manual build from foundation on the reviewed commit, set PROJECT to the approved project ID.

```sh
npm ci
npm run build:production -- "$PROJECT" "$HOME/coachiq-web.json"
```

The build prints a unique release folder. Check its .firebaserc, firebase.json, rules and public folder against the intended project. The build validates common configuration mistakes. Verify the API key and Web app in Firebase Console yourself. Do not deploy from foundation/public to a school project.

Only after release approval, from foundation set RELEASE to the printed folder name. This command replaces Hosting and rules for the selected project.

```sh
(
  set -eu
  cli="$PWD/node_modules/.bin/firebase"
  node verify-release.js "$PROJECT" "${RELEASE:?select the reviewed release folder}"
  cd "$RELEASE"
  test "$(node -p "JSON.parse(require('fs').readFileSync('.firebaserc')).projects.default")" = "${PROJECT:?select the approved project}"
  "$cli" deploy --project "$PROJECT" --only firestore:rules,hosting
  cd ..
  node verify-release.js "$PROJECT" "$RELEASE" --hosted
)
```

Verify LIVE 24C and the project ID in Settings. Use fictional accounts first. Test password reset, email verification, denied access, manager pairing, offline queue replay, staff revocation and the full two-iPad scrimmage against a paper book. Check a cold restart after all tabs close. On a regression, pause entry and preserve unsynced devices. Roll Hosting back to a known compatible release and review rules compatibility separately. Never relax access to recover availability.

## Your program

The new project has separate identities and records. Use the intended school account. Check the program switcher before creating a program. Follow [Return to your program](README.md#return-to-your-program). Invite and verify each staff member separately. Review permissions before collecting data. Re-pair managers per game. Do not copy pilot memberships, tokens or browser storage into production.

## Recovery drill

- **Single tracker** · Enable automatic backup with approval before tipoff. Wait for Synced. Stop the original device. On a second Results account or device choose Settings → Backup & recovery and compare the latest revision, time, score and period with the book. Confirm the last play on the original device. Take over only from the latest valid unposted save. Record one test play and verify synchronization and rejection of further writes from the original tracker.
- **Earlier copies** · Check Previous cloud copies even if the latest fails. Download a revision to approved private storage. Check the JSON locally against the scheduled game. This checks readability, matchup and score, without proving origin or completeness. Earlier copies are download-only. If the latest is damaged, preserve all devices, stop entry and ask the administrator to reconcile records before resuming.
- **Shared board** · Verify each station online with no pending changes. Compare the play log and final with the paper book. Switching devices cannot recover unsent entries. Keep the original browser and account until reconciled.
- **Database loss** · Stop writes, capture incident time and select a clean backup. Restore to a new restricted database and verify program membership, rosters, games, reports, practice, development and access boundaries. Compare counts and review changes since backup, including revocations and deletions. The app uses the default database. Plan a reviewed migration back with the administrator before reopening. A single-game JSON cannot restore a program.
- **Departure or lost device** · Reassign active games, remove staff access, revoke manager pairings and have an administrator disable compromised accounts and revoke sessions. Check previously downloaded data and local games separately. For a departing owner, arrange an administrator-led ownership transition first. Account deletion does not erase Firestore records. Process corrections and deletion requests under the approved retention policy, including copies and backups. Document and verify the result.
