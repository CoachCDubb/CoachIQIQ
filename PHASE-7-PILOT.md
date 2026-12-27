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
