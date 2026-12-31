#!/bin/bash
# Use the same universal binary and adjacent setting presets on both Mac architectures.
set -euo pipefail
cd "${RUNNER_TEMP:?}"
curl --fail --silent --show-error --location --retry 3 --max-time 90 \
  https://github.com/yonaskolb/XcodeGen/releases/download/2.49.1/xcodegen.zip -o xcodegen.zip
echo '85a9fc411a8d0c1679093b9cd56f6cc4d6b360758eb8a0819cc730e10730f63b  xcodegen.zip' | shasum -a 256 -c -
unzip -q xcodegen.zip
chmod +x xcodegen/bin/xcodegen
xcodegen/bin/xcodegen --version
echo "$RUNNER_TEMP/xcodegen/bin" >> "$GITHUB_PATH"
