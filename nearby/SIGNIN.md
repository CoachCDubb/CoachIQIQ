# CoachSense 0.9 · Sign-in setup

One school site update and one iPad build. Keep your current app record, Bundle ID, Firebase project and signing certificate. No new program or database. Never put a secret, password or sign-in token in an issue, commit, chat or screenshot.

## 1 · Update the school sign-in screen

After merging, publish the LIVE 34A school Hosting build following [production release steps](../foundation/PRODUCTION.md). No rules change. Sign out only after syncing any pending games. Check LIVE 34A in Program while online. Build 102 will still use email inside the app and Google in Safari. The sign-in screen only offers native options reported by the new build.

## 2 · Enable Google

1. Open [Firebase project settings](https://console.firebase.google.com/project/coachiq-production-33346/settings/general). Under Your apps, select the iOS app matching your **actual** App Store Connect Bundle ID. If missing, add an Apple app under this same project using that ID. Skip SDK installation. CoachSense uses the existing Firebase web account through a native system sign-in window.
2. Confirm Google is enabled in Firebase Authentication → Sign-in method. In [Google Cloud Clients](https://console.cloud.google.com/auth/clients?project=coachiq-production-33346) choose the **iOS** OAuth client for that same bundle, or create one with the correct Team ID and bundle. Check Google Auth Platform audience and test users if the client is in testing. Copy the Client ID ending in .apps.googleusercontent.com. Use the iOS client, never the Web client, reversed client, Firebase App ID or client secret.
3. In [GitHub → Settings → Environments](https://github.com/CoachCDubb/CoachIQIQ/settings/environments) → testflight → Environment variables, add GOOGLE_IOS_CLIENT_ID with that value. The release process generates the callback scheme. Leave it unset to omit the Google button.

## 3 · Enable Apple

1. At [Apple Identifiers](https://developer.apple.com/account/resources/identifiers/list) open the existing explicit app identifier. Enable Sign in with Apple, configure it as the primary App ID if this is your only app, and save. Review any warnings about existing profiles before confirming.
2. Under [Profiles](https://developer.apple.com/account/resources/profiles/list) generate a replacement App Store Connect distribution profile using the same App ID and the same distribution certificate as build 102. Keep your existing key. Save the new profile as CoachSense-Apple.mobileprovision in your private CoachSenseSigning folder.
3. In Terminal on your approved Mac run the following command. If there is an error stop. Paste only into the existing testflight environment secret STORE_PROFILE using its edit button. Save and clear the clipboard with pbcopy < /dev/null. Keep clipboard sharing disabled.

```bash
/usr/bin/base64 -i "$HOME/CoachSenseSigning/CoachSense-Apple.mobileprovision" | tr -d '\n' | pbcopy
```

4. Register the same iOS Bundle ID in Firebase. Enable Apple under [Firebase Authentication providers](https://console.firebase.google.com/project/coachiq-production-33346/authentication/providers). For native Apple credentials use the iOS configuration. This flow has no Safari Apple redirect or browser Services ID. If using private relay, register the Firebase sender with Apple before relying on forwarded email. See [Firebase Apple setup](https://firebase.google.com/docs/auth/ios/apple).
5. The release script detects Sign in with Apple from the profile entitlement. The previous profile keeps the Apple button hidden. Confirm the Apple provider is enabled before distributing this build.

## 4 · TestFlight

1. Run [CoachSense TestFlight](https://github.com/CoachCDubb/CoachIQIQ/actions/workflows/testflight.yml) on main in sign-only mode. Approve the intended revision. Under Sign and verify private iPad package look for “Provider configuration • Apple True • Google True”. False means that button will be missing. This check only verifies packaging.
2. Start a fresh upload workflow, approve the same revision, wait for Apple processing, review export compliance for this new build, add the build to your internal group and choose Update in TestFlight. Leave build 102 installed until ready. No manual app deletion.
3. Try Google on a personal iPad with the account already used in Safari. Confirm the same school and roster. If the team is missing, sign out and verify the original account. Avoid creating a duplicate program. To add Apple to an existing verified account, first sign in the original way and open Settings → Account & privacy → Connect Apple. Confirm only an Apple account you own. Hide My Email can create a separate identity if used directly on the sign-in screen. No automatic program merge.
4. Leave Stay signed in off on shared devices. On a personal iPad enable it before signing in. Tap the padlock in the iPad toolbar and enable app lock. Background and reopen. Test cancellation and device passcode fallback. App lock protects local screens, including offline scoring. Anyone with the iPad passcode can unlock. It does not replace Firebase authentication. Sign out before handing a device to someone else.
5. Check both sports, offline reopen, paired scoring, cancellation, a staff invitation, the original password route and Safari. Do not repeatedly trigger Firebase throttling. Real Apple and Google accounts and physical devices are required to confirm those flows.
