# CoachIQ 8A · Staff setup pilot

This is a separate test website for coach accounts and live program membership. Leave Apps Script and GameDay installed as they are. No player profiles, game records or Google Sheets are copied. Use test programs only. Any verified user can create a separate workspace. A school name does not prove ownership or link two programs.

## First deployment after merging

Use the account that owns coachiq-development-c5e14. Only proceed if the default Firestore database still has the original deny-all rules and the default Hosting site is unused. Deploying replaces those rules and that site. If you already have other content there, preserve it and review a separate deployment first. The pilot is publicly reachable. Do not enable billing for this exercise.

1. Open [Google Cloud Shell](https://shell.cloud.google.com/?project=coachiq-development-c5e14). Accept the startup prompt if shown.
2. Paste the following into the terminal. This uses a new temporary directory.

```sh
workdir=$(mktemp -d) &&
git clone --depth 1 https://github.com/CoachCDubb/CoachIQIQ.git "$workdir/coach" &&
cd "$workdir/coach/foundation" &&
npm ci && npm run build &&
npx firebase login --no-localhost
```

3. Follow the sign-in link with the project owner account. If asked for a code, enter it only in that terminal. Check the account and project before continuing. In the same terminal run

```sh
npx firebase deploy --project coachiq-development-c5e14 --only firestore:rules,hosting
```

4. Open [staff setup](https://coachiq-development-c5e14.web.app) after deployment succeeds. For a Google sign-in domain error, check Authentication → Settings → Authorized domains for coachiq-development-c5e14.web.app. Use the Firebase default domain for this pilot.
5. Sign in on one device and create a test program. On a second device, sign in with a different account. For email registration request a verification email, use the link, then tap I verified my email. The second account should see no programs yet.
6. On the second device copy the coach ID. On the first device open Manage assistants, verify the ID directly with the coach and add it. The second device should now show Assistant and no staff management controls. Remove the assistant on the first device and confirm the program disappears on the second. Sign out on shared devices.

Membership is by exact account ID. There is no email invitation or directory lookup. Anyone on staff can read the program name and member IDs. Only the creator can change membership. A typo can grant access to the wrong account. Keep your original tracker for all basketball operations.

## Local development

Use Node 24 and Java 25. Run npm ci, npm run build and npm test. Tests use a demo Firestore emulator. For browser testing run npx firebase emulators:start --project demo-coachiq --only auth,firestore and serve public on 127.0.0.1. Only that exact hostname selects emulators. Do not put a service account key in the app.

Before commercial use, review abuse prevention, account recovery, verified school onboarding, staff identity, retention and data privacy. The pilot does not implement game synchronization.
