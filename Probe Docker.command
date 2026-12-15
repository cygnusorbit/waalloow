#!/bin/bash
cd "$(dirname "$0")" || exit 1
# If scripts/.serve exists, start the app for browser testing instead of running the full check.
if [ -f scripts/.serve ]; then
  rm -f scripts/.serve
  exec bash "./Start WaallooW.command"
fi
bash scripts/dev-check.sh
read -r -p "Press Return to close..." _
