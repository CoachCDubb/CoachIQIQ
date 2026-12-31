# CoachSense · 31A

CoachSense is a working name pending clearance. This release applies the first CS concept to the school website and basketball tracker. The iPad target has a new display name and icon. The same school account still opens basketball and football. Team colors, photos and logos remain school settings.

## Before rollout

- Use the existing Firebase project and domain. This change needs no new rules or database migration. Follow foundation/PRODUCTION.md. Test with fictional data first.
- Finish syncing, save backups and close all old tabs between games. Reopen on the same device and browser profile. Never clear website data to refresh a logo.
- Verify LIVE 31A on the school site. Open an existing basketball game and check the score and roster. Switch to football and open the existing depth chart. Check both orientations with larger buttons.
- On a test iPad, reopen an offline game after an update. Verify the score before entering new plays. On a second device check that an older device report still imports.
- Rebuild and sign the iPad target separately for physical testing. Check the icon, pairing and offline replay before distributing it. A Hosting update cannot update an installed native binary.

## Compatibility

Keep the existing application IDs, URL scope, storage keys, pairing service and file format signatures. Old download paths still serve the templates. The legacy Apps Script interface and previously recorded lessons may still say CoachIQ. Updating those materials, legal clearance and store submission are separate work.
