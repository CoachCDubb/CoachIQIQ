# GameDay release and recovery

GameDay supports a single scorekeeper using a dedicated browser profile. Anyone with access to the unlocked profile can see local rosters and game records. Use a school-managed device, a screen lock and approved private storage. The public Pages site serves the static app. GameDay does not provide a school account login or synchronize one live game between devices.

## Before an update or tournament

1. On the Games screen choose **Backups & device check**. Check for successful storage writes. A browser space estimate does not guarantee future storage. If a write fails, stop tracking on this device and back up the readable records before troubleshooting.
2. Download every part. Check Files and keep an approved copy off-device. These JSON files contain identifiable data in plain text. They cover saved games and unfinished possessions. Photos, device defaults, linked-team settings, drill records, practice plans, huddle notes and the local previous-save slot are separate. Use the drill library export for drills.
3. Test a restore using a separate profile and sample data. Import each part with **Import file**. Each file is applied in one transaction. If a game ID already exists, the existing game wins. Compare scores, play counts and the unfinished possession. Never clear the original profile to test recovery.
4. Reopen online after publishing. Close older tabs and Home Screen windows. Run **Prepare for offline** from the actual Home Screen app. Check the build on **Backups & device check**.
5. On a physical iPad, use airplane mode, close and reopen from Home Screen and resume a test game with an unfinished possession. Check a substitution, shot, rebound and free throw. Restart the device and compare the game and report. Record device model, iPadOS, build, date and outcome before using it for a real game.

## If a game goes wrong

- **Two tabs** — stop entering plays, tap **Open latest save**, review the last play, and enter only the missing action. Continue in one window.
- **Last change was wrong** — use **More → Recover previous save**. Compare the two entries and back up the current game before restoring. The single local slot rotates on each save, including settings and report changes. Export locking clears the slot. Deleting the game removes its recovery copy and local huddle and practice notes.
- **Lost device or cleared site data** — use the downloaded files on a clean profile. A local recovery copy cannot survive removal of browser data.
- **Release regression** — stop rollout. Preserve device data. Revert the affected code in a reviewed PR, assign a fresh build number, rebuild and run the checks below. Retest an offline reopen. Do not delete browser storage.

## Release checks

Run from the repository root using Node 24 and an isolated Python environment.

```sh
npm ci --prefix offline-app
npm --prefix offline-app run build
npm run check:syntax
npm test
npm --prefix offline-app test
node offline-app/tools/check-release.cjs
git diff --exit-code -- offline-app/dist
python -m pip install playwright==1.56.0
python -m playwright install --with-deps chromium webkit
python offline-app/tools/tablet-smoke.py
BROWSER=webkit python offline-app/tools/tablet-smoke.py
```

The browser test uses synthetic data, a loopback server and isolated browser profiles. CI checks the generated app before a main-branch Pages release. PR builds have read-only repository access. The deploy job alone requests Pages and identity-token write permissions. Apps Script and the production spreadsheet use a separate release process. See [deployment and health](DEPLOYMENT_AND_HEALTH.md) and [iPad setup](OFFLINE_GAMEDAY_SETUP.md).
