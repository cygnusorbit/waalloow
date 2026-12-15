#!/bin/bash
cd "$(dirname "$0")" || exit 1
bash scripts/dev-check.sh
echo
echo "Finished. You can close this window."
read -r -p "Press Return to close..." _
