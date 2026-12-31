# CoachSense on two iPads
**Private two-sport test · Version 0.9 · Phase 34A

[Configure native sign-in and app lock](SIGNIN.md) before the next upload.**

A merge prepares the release tools. Apple still needs a signed upload. TestFlight is the installer. CoachSense is the app you will open. Neither a Firebase deployment nor Add to Home Screen installs the native build.

## 1. Check the school iPad before spending money

- On each iPad check Settings → General → About. CoachSense targets iPadOS 16 or newer. Check that the current [Apple TestFlight app](https://apps.apple.com/us/app/testflight/id899247664) is compatible with both devices.
- Ask school IT whether they allow TestFlight, private beta apps, an eligible ordinary Apple Account, Bluetooth, Wi-Fi and Local Network access. Get approval for school records separately. Managed Apple Accounts cannot be used for TestFlight testing. Do not remove device management or put personal credentials on school equipment against policy.
- If the school permits neither an eligible account nor TestFlight, use a second approved personal device for this pilot. Ask IT about [Custom Apps through Apple School Manager](https://developer.apple.com/custom-apps/) for later managed distribution. That route involves separate Apple review.
- While waiting, after merging [PR #360](https://github.com/CoachCDubb/CoachIQIQ/pull/360), open [CoachSense TestFlight in GitHub Actions](https://github.com/CoachCDubb/CoachIQIQ/actions/workflows/testflight.yml). Choose Run workflow → main → rehearsal → Run workflow. This checks the Release build without Apple credentials. It creates no invitation.

## 2. Establish the Apple owner

- If already enrolled, use the existing account. Otherwise visit [Apple Developer enrollment](https://developer.apple.com/programs/enroll/). Use two-factor authentication. Choose Individual if you personally own the product, or have the authorized organization enroll if it owns it. Individual membership uses your legal name as seller. The standard US price is $99 per year, subject to local terms. TestFlight itself is free to testers. A qualifying educational organization can check Apple's fee waiver.
- Wait for activation. Accept outstanding Apple agreements. Find the ten-character Team ID under [Membership details](https://developer.apple.com/account/). This is different from your Firebase project or Apple email.
- Check who owns the app, and clear the working name before marketing. Apple name availability does not settle trademark rights. The school, a partner and you should agree on ownership before distributing builds.

## 3. Register one iPad app

1. Visit [Identifiers](https://developer.apple.com/account/resources/identifiers/list) → + → App IDs → App. Use an explicit Bundle ID. If you have registered this app before, use its exact existing identifier. Otherwise try `com.coachcdubb.coachsense` if available. Keep it unchanged for all future builds. Use the default capabilities. Register.
2. Open [App Store Connect](https://appstoreconnect.apple.com/apps) → Apps → + → New App. Choose iOS, an available app name, English (US), that Bundle ID and a unique SKU such as `CS-IPAD-001`. Choose access appropriate to your team. Click Create. No public store release is needed.
3. If an existing app uses an older App ID prefix that differs from your Team ID, pause here. This signing check supports modern matching prefixes only.

## 4. Lock down GitHub before adding keys

Sign in to GitHub as **CoachCDubb**. This repository is public. Never put keys in chat, a screenshot, source files, issues, workflow inputs or repository-wide secrets. Use only the protected environment described below. Request an authorized release helper if you cannot use these settings.

1. Go to [Settings → Environments](https://github.com/CoachCDubb/CoachIQIQ/settings/environments) → New environment. Name it exactly `testflight`.
2. Under deployment protection rules, enable Required reviewers. Add only the user CoachCDubb. Leave Prevent self-review unchecked so the owner can approve their own run. Turn off Allow administrators to bypass configured protection rules. Save.
3. Under Deployment branches and tags choose Selected branches and tags. Add one **branch** rule named `main`. Do not add a tag or wildcard. Protect main against unreviewed changes and review the workflow, project and signing scripts at the exact commit before approving a deployment.
4. Under Environment variables add `APPLE_TEAM_ID` and `BUNDLE_ID` with your values from steps 2 and 3. The workflow checks the protection rules before it asks for signing approval. If the environment check fails, stop and fix the settings. Keep those protections enabled.

## 5. Set up signing once, without Xcode

Use an approved, private Mac where you may use Terminal and store signing keys. No Xcode, Homebrew or administrator password is required locally. If your work laptop disallows that, use a personal Mac or an authorized release administrator. Turn off clipboard managers and Universal Clipboard during this step. Do not reuse an existing company signing key without permission.

1. Open Terminal. Run these lines once to create a private folder and certificate request. Stop if the folder already exists. Keep the key private and backed up in an approved encrypted store. Only the request goes to Apple.

```bash
(
  set -eu
  umask 077
  mkdir "$HOME/CoachSenseSigning"
  cd "$HOME/CoachSenseSigning"
  /usr/bin/openssl req -new -newkey rsa:2048 -nodes -subj "/CN=CoachSense Distribution" -keyout distribution.key -out CoachSense.certSigningRequest
  open .
)
```

2. In [Apple Certificates](https://developer.apple.com/account/resources/certificates/list) choose + → Apple Distribution. Upload **CoachSense.certSigningRequest** only. Download the certificate for your records. Do not revoke existing certificates to make room.
3. In [Profiles](https://developer.apple.com/account/resources/profiles/list) choose + → Distribution → App Store Connect (formerly App Store). Choose the explicit CoachSense App ID and the certificate just created. Name it CoachSense TestFlight and generate. Download it and save it in the folder above as `CoachSense.mobileprovision`. This profile includes the public certificate. No iPad device IDs are required.
4. In the protected testflight environment choose Add environment secret. Name it `DISTRIBUTION_KEY`. Run the next command in Terminal, then paste directly into that secret's value box and save.

```bash
pbcopy < "$HOME/CoachSenseSigning/distribution.key"
```

5. Create another environment secret named `STORE_PROFILE`. Run this command, paste into the secret and save. Clear the clipboard afterward with `pbcopy < /dev/null`.

```bash
/usr/bin/base64 -i "$HOME/CoachSenseSigning/CoachSense.mobileprovision" | tr -d '\n' | pbcopy
```

6. Open [CoachSense TestFlight](https://github.com/CoachCDubb/CoachIQIQ/actions/workflows/testflight.yml) → Run workflow → main → **sign-only**. When rehearsal passes, open that run → Review deployments → testflight → Approve and deploy. This checks the signature and export on a temporary GitHub Mac. The private package is discarded. Nothing is sent to Apple in this mode.

## 6. Upload the beta to Apple

1. In [Users and Access](https://appstoreconnect.apple.com/access/users) → Integrations → App Store Connect API, the Account Holder may need to request API access. Under **Team Keys** generate a dedicated key called CoachSense Upload with the Developer role for build uploads. Team keys can reach multiple apps. Confirm organizational approval first. Do not choose Admin just to upload.
2. Save the private .p8 file securely. It can be downloaded only once. Copy Key ID and Issuer ID into **environment variables** `ASC_KEY_ID` and `ASC_ISSUER_ID`. Save the downloaded file as `Upload.p8` in your private CoachSenseSigning folder.
3. Add `ASC_PRIVATE_KEY` as an **environment secret** using the next command. Paste into that value box, save, then clear the clipboard with `pbcopy < /dev/null`. Do not share the actual key.

```bash
pbcopy < "$HOME/CoachSenseSigning/Upload.p8"
```

4. Use [Run workflow](https://github.com/CoachCDubb/CoachIQIQ/actions/workflows/testflight.yml) → main → **upload**. Review the exact commit and approve the testflight deployment. The workflow assigns a build number automatically. A new upload attempt needs a new Run workflow, not Re-run jobs.
5. Wait for the upload step to pass and for Apple processing in Apps → your app → TestFlight → iOS. Complete any Missing Compliance questions based on the app's actual use of Apple encryption, HTTPS and bundled code. Get help from the account holder if unsure. No compliance answer is submitted by this workflow. Check Apple processing emails for rejections. Review school privacy obligations and App Privacy answers separately.
6. Leave automatic tester distribution off until ready. Upload does not submit an App Store release. Avoid running uploads near game time.

## 7. Install the same build on both iPads

### Personal iPad — lead

1. In App Store Connect → Apps → your app → TestFlight, choose + next to Internal Testing. Create a private group such as CoachSense Bench. Add the processed build, enter what to test, then invite your own eligible App Store Connect user.
2. Install [TestFlight](https://apps.apple.com/us/app/testflight/id899247664) from the App Store. Open the invitation on the iPad, tap View in TestFlight → Accept → Install. Open CoachSense. Tap the question mark in the top bar and note the version and build.
3. Use your existing school program email and password in CoachSense. If you used Google before, use Continue with Google on a configured build. Never create a second school program to fix sign-in.

### School iPad — manager

1. Use only the account arrangement approved by school IT. If the same eligible tester account is allowed on both, open TestFlight there and install the same build from its apps list after accepting the invitation. Do not share a password with staff.
2. If a different approved ordinary Apple Account is needed, use TestFlight → External Testing → + → create a private group → add the build and the approved tester email. Complete Beta App Review information and submit if requested. Allow time for review. Do not grant a manager developer access just for installation.
3. For review use fictional data. Suggested notes appear below. If Apple needs authenticated access, provide a dedicated approved demo account with no student records through Apple's review fields only. Never use a real coach password.
4. Open the invitation on the school iPad → View in TestFlight → Accept → Install. Open CoachSense, tap the question mark and compare the build number. Keep the manager signed out of the school program.

## 8. Run the first game together

- Before travel, sign in online on the lead. Open Program → Basketball → Game Day. Use a fictional scheduled game. Tap Two iPads → Set up two iPads. Assign rebounds and fouls to the manager. Tap Show join code. Wait for Saved to school.
- On both iPads keep Wi-Fi and Bluetooth on, allow Local Network access and keep CoachSense open. On the manager choose the top Basketball tab → Join game. Enter the nine digits. Compare the second number on both screens before the lead taps Numbers match.
- Look for Synced on both. Set the starting five. Disconnect from internet while keeping the radios on. Record a made two on the lead, then an opponent miss and a defensive rebound on the manager. Check both logs for a 2–0 score and one rebound. Open Sync details. Check for zero waiting plays.
- Manager taps Ready for final. Lead checks the book and saves the final. Export both copies to an approved place. Reconnect the lead to the internet and open the original program. Confirm Final saved to school and the result in History before clearing anything.
- Without a school login use Basketball → Host local game on the lead instead. These games never upload. For football, follow the [Friday night guide](FRIDAY.md). Local football does not upload to school.

## Beta notes and updates

**What to Test** — Pair two iPads, assign rebounds and fouls, verify both scores, reconnect after an interruption, and confirm the box score after reopening. Report the version, build, iPadOS and steps using fictional team names only.

**Review notes** — For an unsigned basketball test, tap Basketball → Host local game. Enter fictional teams and jersey numbers and create the game. A second iPad can use Join game. Allow Local Network on both. A school account is required for Program features.

TestFlight builds expire 90 days after upload. Check the expiration date and install updates on both devices between games. Back up games first. A new build normally needs only step 6.4 onward. Renew Apple membership and signing assets before expiration. If a key is exposed, revoke it at Apple, replace its dependent profile and update environment secrets.

[Apple TestFlight help](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/) · [Tester instructions](https://testflight.apple.com/) · [Apple developer enrollment](https://developer.apple.com/support/enrollment/) · [Apple build uploads](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds/)
