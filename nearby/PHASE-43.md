# Football · school games in CoachSense 0.17.0

Deploy the matching **LIVE 43** school build and Firestore rules together. Update the crew in TestFlight. Finish and export older local games before updating. Older standalone games have no school identifier and stay local.

## First rehearsal

1. While connected, sign in as head coach. Select your football program. Create a fictional matchup under **Schedule** and add two numbered roster players and a playbook call.
2. Choose **Start on iPad → Download and open Football**. Check the roster and call counts. Use **Resume on iPad** for an existing download. **Online GameDay** is a separate scoring option. Choose one scorer setup for this matchup.
3. Choose who gets the ball and assign units in **Staff**. Under **Devices** pair each helper separately. Only the lead gets the roster names and playbook choices. Helpers can enter numbers. At the final, unique numbers link to the downloaded roster. For duplicate numbers the lead should choose the player in Drives before locking.
4. Disconnect from the router, leaving Bluetooth and Wi-Fi enabled. Record a touchdown with a rostered player and a playbook choice, then a PAT. Check 7–0 and compare logs. Restart Football and confirm both entries. Repeat with the other team. Pair helpers again to the same numbers after relaunch.
5. Lock the final. The lead keeps the game while offline. Reconnect, unlock and open the original football program under the same account. Check **Football → Devices** for **Final saved to school**. If needed tap **Retry school save**. Keep the local game until you verify the website.
6. In a separate browser check **Schedule → Game report** and compare the score, quarter totals, player credits and drives. Check Analytics and Coordinator with the right team selected. Reopen twice to confirm the game counts once. Export if required, then clear the local copy on each iPad before downloading the next game.

The website receives the locked final. Nearby iPads see live updates during the game. Online scores and offline scores are never merged automatically. If a schedule change blocks publication, check the original team, opponent, date, time and site. Restore the original details only if correct. If the website already has a different game log, preserve both and export the local copy for comparison. Never delete the school record to force a retry.

## Automated checks

The Firestore suite in foundation/access.test.js exercises 12 fixtures, four quarters each, 960 scrimmage snaps, 192 private call links, duplicate deliveries and a schedule conflict. The bundled offline suite in nearby/Tests/friday.py covers the on-device handoff, play selection, storage, scoped receipts and separate eight-page crew rehearsal. Browser tests substitute the Swift transport. Physical iPads still need the field check above.

On the same lead iPad you can also download the next game after confirmation. Compare the prior final with the helpers and confirm **Start the new game**. If a schedule conflict cannot be reconciled, export the waiting final, check the file, then use **School record conflict** to keep the local copy without sending. This never replaces the school result.
