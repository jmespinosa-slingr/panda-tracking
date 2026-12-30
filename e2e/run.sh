#!/usr/bin/env bash
# Prints only failures and their first lines. Usage: e2e/run.sh legacy|react [playwright args]
project="$1"; shift
npx playwright test --project="$project" "$@" 2>&1 | grep -vE '^\s+✓' | grep -E '✘|passed|failed|Error:|Expected|Received|Locator:|^\s+>|pixels|rror ' | head -120
