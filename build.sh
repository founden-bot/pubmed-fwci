#!/bin/sh
# Packs addon/ twice, the same bytes for the same files: dist/fwci-scholar-pubmed.zip for Firefox, as it is, and
# dist/fwci-scholar-pubmed-chromium.zip for Chrome and Edge, whose manifest leaves out the lines only Firefox reads.
set -e
cd "$(dirname "$0")"
rm -rf dist
mkdir -p dist/chromium
cp -R addon/. dist/chromium/
node -e '
  const fs = require("fs"), at = "dist/chromium/manifest.json", m = JSON.parse(fs.readFileSync(at, "utf8"));
  delete m.browser_specific_settings;
  delete m.background.scripts;
  fs.writeFileSync(at, JSON.stringify(m, null, 2) + "\n");
'
pack() {
  (cd "$1" && find . -type f ! -name ".*" -exec touch -t 202601010000 {} + &&
    find . -type f ! -name ".*" | sed 's#^\./##' | LC_ALL=C sort | zip -X -q -9 "$2" -@)
}
pack addon ../dist/fwci-scholar-pubmed.zip
pack dist/chromium ../fwci-scholar-pubmed-chromium.zip
rm -rf dist/chromium
