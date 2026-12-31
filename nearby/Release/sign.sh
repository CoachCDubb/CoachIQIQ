#!/bin/bash
# Only on a fresh GitHub-hosted macOS runner after protected environment review.
set -euo pipefail
umask 077
: "${DISTRIBUTION_KEY:?Missing DISTRIBUTION_KEY}" "${STORE_PROFILE:?Missing STORE_PROFILE}"
: "${APPLE_TEAM_ID:?Missing APPLE_TEAM_ID}" "${BUNDLE_ID:?Missing BUNDLE_ID}"
work="$RUNNER_TEMP/coach-release"
mkdir -p "$work"
keys="$work/signing.keychain-db"
profiles="$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"
mkdir -p "$profiles"
cleanup() {
  security delete-keychain "$keys" >/dev/null 2>&1 || true
  if [[ -f "$work/uuid" ]]; then rm -f "$profiles/$(cat "$work/uuid").mobileprovision"; fi
  rm -f "$work"/{private.pem,sign.p12,certificate.der,cert.pem,profile.plist,profile.mobileprovision}
}
trap cleanup EXIT
printf '%s' "$STORE_PROFILE" | base64 -D > "$work/profile.mobileprovision"
printf '%s\n' "$DISTRIBUTION_KEY" > "$work/private.pem"
unset STORE_PROFILE DISTRIBUTION_KEY
security cms -D -i "$work/profile.mobileprovision" > "$work/profile.plist"
python3 Release/check.py profile "$work"
openssl x509 -inform der -in "$work/certificate.der" -out "$work/cert.pem" -checkend 0
pw=$(openssl rand -hex 24)
export P12_PASS="$pw"
# Apple Security.framework expects legacy PKCS12 encodings on some runners.
openssl pkcs12 -export -inkey "$work/private.pem" -in "$work/cert.pem" -out "$work/sign.p12" \
  -keypbe PBE-SHA1-3DES -certpbe PBE-SHA1-3DES -macalg sha1 -passout env:P12_PASS
unset P12_PASS
security create-keychain -p "$pw" "$keys"
security set-keychain-settings -lut 1800 "$keys"
security unlock-keychain -p "$pw" "$keys"
security import "$work/sign.p12" -k "$keys" -P "$pw" -T /usr/bin/codesign >/dev/null
security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$pw" "$keys" >/dev/null
security list-keychains -d user -s "$keys" "$HOME/Library/Keychains/login.keychain-db"
security find-identity -v -p codesigning "$keys" | grep -q 'Apple Distribution' || { echo 'Check Apple Distribution key and certificate.'; exit 1; }
cp "$work/profile.mobileprovision" "$profiles/$(cat "$work/uuid").mobileprovision"
bash Release/archive.sh signed
xcodebuild -exportArchive -archivePath "$work/CoachSense.xcarchive" -exportPath "$work/export" \
  -exportOptionsPlist "$work/ExportOptions.plist" > "$work/export.log" 2>&1 || {
    echo 'Export failed. Check the Apple Distribution certificate and profile validity.'
    exit 1
  }
files=("$work"/export/*.ipa)
[[ ${#files[@]} == 1 && -s "${files[0]}" ]]
mv "${files[0]}" "$work/CoachSense.ipa"
ditto -x -k "$work/CoachSense.ipa" "$work/verify"
app="$work/verify/Payload/CoachIQNearby.app"
codesign --verify --deep --strict "$app"
python3 Release/check.py "$app" "$BUNDLE_ID" "$BUILD_NUMBER" --signed
