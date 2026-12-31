#!/bin/bash
set -euo pipefail
umask 077
: "${ASC_KEY_ID:?Missing ASC_KEY_ID}" "${ASC_ISSUER_ID:?Missing ASC_ISSUER_ID}" "${ASC_PRIVATE_KEY:?Missing ASC_PRIVATE_KEY}"
[[ $ASC_KEY_ID =~ ^[A-Z0-9]{10}$ && $ASC_ISSUER_ID =~ ^[0-9a-fA-F-]{36}$ ]] || exit 2
work="$RUNNER_TEMP/coach-release"
export API_PRIVATE_KEYS_DIR="$work/api"
mkdir -p "$API_PRIVATE_KEYS_DIR"
key="$API_PRIVATE_KEYS_DIR/AuthKey_$ASC_KEY_ID.p8"
trap 'rm -f "$key"' EXIT
printf '%s\n' "$ASC_PRIVATE_KEY" > "$key"
unset ASC_PRIVATE_KEY
xcrun altool --upload-app --type ios --file "$work/CoachSense.ipa" --apiKey "$ASC_KEY_ID" --apiIssuer "$ASC_ISSUER_ID" > "$work/upload.log" 2>&1 || {
  echo 'Apple upload failed. Check the app record, API key role, active agreements and version. Check TestFlight before retrying.'
  grep -Eo '(ITMS-[0-9]+|STATE_ERROR[.A-Z_]+)' "$work/upload.log" | sort -u || true
  exit 1
}
echo "Apple received build $BUILD_NUMBER. Wait for processing in App Store Connect → TestFlight." >> "$GITHUB_STEP_SUMMARY"
