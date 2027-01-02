# Football · Friday night check

Use CoachSense **0.16.0** on every iPad. Finish and export earlier games before updating. The Football workspace saves a local game separately from the Program schedule. It does not upload the final to the school. Only the lead keeps the roster names. Everyone paired can see the play log and notes.

## Rehearse with two iPads

1. Leave Wi-Fi and Bluetooth on, allow Local Network access and keep both apps open. Disconnect from the router and hotspot for the test. Turn on Stay awake.
2. On the lead, open **Football**, enter two fictional teams and tap **Start local game**. Choose the first possession. Keep offense and special teams on the lead. Give defense to iPad 2 during setup or under **Staff → Change assignments**.
3. On the lead tap **Devices → Pair iPads**. On iPad 2 enter the nine digits under **Assistant iPad → Join game**. Compare the second number on both screens. Approve only if they match. Check for **2 iPads synced** and resume.
4. Record a kickoff, a run and a punt on the lead. Check that iPad 2 now offers entry. Record a completion there. Compare the score, down, spot and Drives on both screens. Open **Coach → Defense** on iPad 2.
5. Lock iPad 2 for at least 20 seconds. Record one play on the lead. Open iPad 2 again. Verify the missed play appears exactly once. If needed, cancel pairing on the helper and pair the same iPad number again in Devices. After a cold restart use fresh codes for the original numbers.
6. Change the defense assignment back to the lead. Verify the helper can follow but cannot enter the next play. Check **Coach → Halftime** after two quarters and again after a third-quarter play. The first half should stay unchanged.
7. Check both logs before finishing. Verify both finals agree and export the lead game file from Devices to approved storage. Keep an independent scorebook during the first field trial.

## Larger crews

Repeat pairing with a separate code for each additional helper through iPad 8. One iPad can cover several units. One helper at a time can record a given unit. The lead can always enter a play, so agree on a handoff before taking over. Special teams handles kickoffs and tries. The current offense or defense scorer records punts and field goals. Unassigned iPads can follow Coach or Stats.

## If a device drops

Keep recording on the lead. An unconfirmed helper play stays on that iPad. If the lead changed the game, compare Drives before resolving the waiting play under Devices. Have the lead enter a missing play only once. A stale helper cannot replace a newer log. Check sync before finishing. If a helper is permanently unavailable, disconnect all rooms and use the manual scorebook check only after reconciling every play. Unsent requests stay on the missing device.

If the recovery copy fails, keep the primary game, free local space and tap **Devices → Retry recovery copy**. A valid primary takes precedence on restart. If offered an older recovery copy, verify its score and last play against your independent record.

## Automated coverage

Run `node nearby/build.cjs`, `npm --prefix nearby test`, `node --test foundation/gridiron.test.js` and `python nearby/Tests/friday.py` with foundation dependencies and Playwright installed. The eight-page drill uses the bundled offline interface with simulated device storage and transport. The separate four-quarter test exercises 160 scrimmage snaps. Confirm radio range, school restrictions, lock and reopen on actual hardware before relying on the crew in competition.
