#!/bin/bash
# Run from nearby/. The same Release archive is exercised in pull requests.
set -euo pipefail
mode=${1:?Choose rehearsal or signed}
: "${BUILD_NUMBER:?}" "${BUNDLE_ID:?}" "${RUNNER_TEMP:?}"
[[ $BUILD_NUMBER =~ ^[1-9][0-9]*$ && $BUNDLE_ID =~ ^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$ ]] || exit 2
work="$RUNNER_TEMP/coach-release"
mkdir -p "$work"
sign=(CODE_SIGNING_ALLOWED=NO)
if [[ $mode == signed ]]; then
  sign=(CODE_SIGN_STYLE=Manual "DEVELOPMENT_TEAM=$APPLE_TEAM_ID" "CODE_SIGN_IDENTITY=Apple Distribution" "PROVISIONING_PROFILE_SPECIFIER=$(cat "$work/uuid")")
elif [[ $mode != rehearsal ]]; then
  exit 2
fi
python3 Release/providers.py "$mode" "$work"
xcodegen generate --spec project-release.yml
xcodebuild -version
xcodebuild -project CoachIQNearby.xcodeproj -scheme CoachIQNearby -configuration Release \
  -destination 'generic/platform=iOS' -derivedDataPath DerivedData -archivePath "$work/CoachSense.xcarchive" \
  "CURRENT_PROJECT_VERSION=$BUILD_NUMBER" "PRODUCT_BUNDLE_IDENTIFIER=$BUNDLE_ID" "${sign[@]}" \
  archive > "$work/compile.log" 2>&1 || {
    grep -E 'error:|fatal:' "$work/compile.log" | head -15 | cut -c1-230 || true
    exit 1
  }
app="$work/CoachSense.xcarchive/Products/Applications/CoachIQNearby.app"
python3 Release/check.py "$app" "$BUNDLE_ID" "$BUILD_NUMBER"
