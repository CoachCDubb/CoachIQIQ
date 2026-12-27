# School and staff pilot

Use one clean, separately permissioned workbook and bound Apps Script project per school. Never give another school a copy containing real staff, students, backups or game history. A directory saved with this release belongs to the current workbook. Older directories acquire this check when first saved. This check cannot isolate spreadsheet editors or prevent access to previously downloaded records.

## Install on top of Phase 6.5

1. Back up the project, workbook and games. Compare the live code with GitHub before replacing files. If live work differs, keep those changes when applying this update.
2. Use an isolated pilot workbook with fake players. Confirm its spreadsheet binding and verify that checkGameDayInstall reports 2026.10.30.57. That checks the prior GameDay build only.
3. Update SettingsService.gs, OnboardingService.gs, Scripts.html, Staff.html and OfflineGameService.gs together. Save, then use Deploy → Manage deployments → Edit → New version → Deploy. Verify checkGameDayInstall now reports 2026.10.30.58. Use the deployed /exec URL and approved school Google accounts. Run as the accessing user. Confirm file and deployment access separately.
4. Open Staff as the owner or a configured head coach. Verify the school and signed-in email. For a new directory, select Use my Google account as head coach and check the name. Save staff. Existing registered emails keep their current access.
5. Add a coach using their Google email, select a role, teams, positions and capabilities, and save. Blank team and position lists mean all. Head Coach and Manage settings grant broad program access. Only head coaches can change the staff directory after setup.
6. Choose Copy invitation. Share privately with the intended coach. No email is sent automatically. Have them open the link with the invited account, check the school and role, and select Accept and open CoachIQ. Invitations expire after 14 days. Saving Staff again renews expired invitations.
7. For a departing coach, check Pause access and save. Remove their Google file permissions separately and follow school policy for offline devices and downloaded files. Unpausing and saving requires a new acceptance. Changing another active coach's permissions takes effect on later authorized requests.

## Check before using real records

Test a JV-only coach, a wrong email, a paused account and a second school using synthetic data. Confirm that unassigned teams and underlying Google files are inaccessible. Try reopening Track, including previously cached games. A menu restriction cannot prevent direct sheet access. If Google sharing would grant a restricted coach access to other teams' records, stop the pilot for that user. Verify authorized backups and practice rollback to the previous deployment and matching directory snapshot in the isolated project.

A multi-school hosted service, automated provisioning, full authorization review, revocation of offline data and privacy approvals remain outstanding. Do not sell this pilot as a hosted multi-tenant service.

## Phase 7.3 guided setup

After #265, preserve your live code and apply the four updated files together in the pilot project. They are Onboarding.html, OnboardingService.gs, PlayerService.gs and Scripts.html. Run checkCoachIQSetup in the editor. Expect “CoachIQ 7.3 setup files found · GameDay ready · 2026.10.30.58”. This checks source markers and the embedded tracker. It cannot verify the deployed version, Google permissions or workbook contents. Create a new web app version under Manage deployments and reopen the deployed link.

Existing programs retain their settings. Open Getting Started or use the Scouting & Games home screen. A fresh installation starts with a three-step form. Basketball is preselected and the season suggestion assumes a July start. Edit both as needed. Use Staff to invite staff separately.

1. Choose a team. Check the names and numbers available for GameDay. Confirm the count against your roster, especially if you see skipped players.
2. As the head coach or initial owner, open Paste players by jersey number. Paste one player per line with jersey first, then first and last names. Use spaces, commas or spreadsheet columns. Review the preview and tap Add. This writes to the program roster. Use Players to correct existing records or manage grades, positions and other details.
3. Choose New game to open the selected team with its current linked roster. Add the opponent, choose tracking options and review the starting five. For a game already in progress on this device, choose Resume or review.
4. Test a second team and limited staff account before real use. Each team's unsaved paste stays separate only while the setup card remains open. The standalone Home Screen app still uses file import for transfers. No cross-device live game sync is included.

## Phase 7.4 · Game recovery at breaks

Starting from #266, save your current Apps Script source and replace OfflineGameService.gs and OnboardingService.gs together. Run checkCoachIQSetup. The setup label remains 7.3 and the GameDay build should end in .59. Deploy a new web app version. For standalone installations publish offline-app/dist separately.

1. Start a test game and record a basket. During a timeout or halftime tap Back up, or use Game options → Save a copy. Choose Save to Files if available. Otherwise check Downloads. Keep files private in school-approved storage because they include player data.
2. From Game center open Backups & device check. Select the JSON file. Matches this device means the saved data matches, excluding local save time and revision. Different copy can mean changes on either device. Compare the scores and possessions and take a fresh backup from the tracking device before switching.
3. On a second device in the same workspace type, check the file and tap Restore missing games. Open the restored game and confirm the score and pending play before continuing. Keep tracking on one device. Existing IDs are skipped even if the file has more plays. Never delete the original to try a restore.

This is a manual snapshot. It does not sync games, photos or device settings. Opening embedded Track requires connectivity. Test standalone offline reopening on your actual iPad before game day.
