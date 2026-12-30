#!/usr/bin/env bash
# Serves the original Knockout app from git history so the parity suite can run against it.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
legacy_commit="9b9de49"
mkdir -p .legacy
git archive "$legacy_commit" src | tar -x -C .legacy
exec node_modules/.bin/vite preview --outDir .legacy/src --port 8091 --strictPort
