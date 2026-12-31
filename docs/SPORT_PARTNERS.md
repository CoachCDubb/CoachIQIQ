# CoachIQ sport partners · Football

Start with a coach who knows the sport. Give them one job to complete on their own. Watch where they hesitate before explaining how the app works.

## Pick the right access

- **Coach or designer** — Open the fictional Football preview in a browser. No account required. Try the tabs, team selector, dark mode and roster filters. The preview explains actions that would save changes.
- **Hands-on tester** — Use a separate fictional program on a test Firebase project. The owner copies the link under Staff, sends it privately and verifies each request before approval. Everyone approved can see all team levels, staff and schedules in that program. Start with Read only. Select a coaching role and check only the specific permissions needed. Roster access covers every level and editing includes viewing. Remove access at the end. Never invite outside testers into a school program.
- **Developer** — Fork the public repository, use a short branch per change and submit a pull request with a fictional example, test evidence and a basketball regression check. Test with the demo emulators described in the [foundation guide](../foundation/README.md). Keep credentials, production data and signing access private. The owner reviews shared navigation, database rules and release changes before merging.

## Five-minute partner rehearsal

1. In an existing basketball account open Settings → Program → + Program. Select Football before saving. Choose High school and create Emberbay Comets, 2027, Varsity. Add JV under Settings. Use a fictional logo you own.
2. Open Roster → Download template. Keep the header row. Fill in a few names and numbers. Include a WR who also plays CB, a kick returner and a shared number. Use Available, Limited, Out or Unconfirmed. Import one team per sheet. Review players and shared numbers before saving. Repeat the file to check that players stay unique.
3. Select Two-way and look for the WR. Switch to JV and check that the varsity names disappear. Change a player's availability. If another coach saved a change first, reopen the latest roster before retrying.
4. Open Schedule. Add Friday's home game against Flintvale. To import several games, include Date, Opponent, Location, Team and Kickoff headings. Use a date with a year, a stadium-local time and Home, Away or Neutral. Review each row. Enter a fictional final score. Confirm the team record on Home.
5. Have a read-only partner try to edit the score. Confirm they cannot open the roster. Give a position coach roster viewing only. Confirm they can filter players but cannot edit. Remove their access and confirm the program disappears.
6. Switch back to Basketball. Confirm the correct schedule and players. Use a practice game for scoring checks. Keep real games untouched.

Football setup needs a connection. Presets describe standard quarter lengths. Live football scoring, depth charts and offline sideline sync are future work.

## Feedback

[Submit a sport suggestion after merge](https://github.com/CoachCDubb/CoachIQIQ/issues/new?template=sport-feedback.yml) or send the owner private notes. GitHub issues and pull requests are public. Never include real names, rosters, school screenshots, private playbooks, links, codes or credentials. Send security concerns privately to the owner.

A useful note gives a job, an observed problem and a way to test the change. For example, “As a position coach I looked for all defensive backs. I had to search CB and S separately. I want one filter showing both.”
