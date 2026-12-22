#!/bin/sh
# Packs addon/ into dist/pubmed-fwci.zip (one package for Firefox, Edge and Chrome): the same bytes for the same files.
set -e
cd "$(dirname "$0")"
mkdir -p dist
rm -f dist/pubmed-fwci.zip
cd addon
find . -type f ! -name ".*" -exec touch -t 202601010000 {} +
find . -type f ! -name ".*" | sed 's#^\./##' | LC_ALL=C sort | zip -X -q -9 ../dist/pubmed-fwci.zip -@
