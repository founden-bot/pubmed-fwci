#!/bin/sh
# Packs addon/ into dist/fwci-scholar-pubmed.zip (one package for Firefox, Edge and Chrome): the same bytes for the same files.
set -e
cd "$(dirname "$0")"
mkdir -p dist
rm -f dist/fwci-scholar-pubmed.zip
cd addon
find . -type f ! -name ".*" -exec touch -t 202601010000 {} +
find . -type f ! -name ".*" | sed 's#^\./##' | LC_ALL=C sort | zip -X -q -9 ../dist/fwci-scholar-pubmed.zip -@
