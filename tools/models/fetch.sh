#!/usr/bin/env bash
# Fetch the CC0 Quaternius sources (via a public GitHub mirror) into tools/models/.src, then build.
#   bash tools/models/fetch.sh && node tools/models/build.mjs
set -euo pipefail
DEST="$(dirname "$0")/.src"
if [ ! -d "$DEST/.git" ]; then GIT_LFS_SKIP_SMUDGE=1 git clone --depth 1 https://github.com/Dallolz/moorfall-assets "$DEST"; fi
echo "sources in $DEST"
