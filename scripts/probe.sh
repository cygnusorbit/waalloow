#!/bin/bash
export PATH="/opt/homebrew/bin:/usr/local/bin:/Applications/Docker.app/Contents/Resources/bin:$HOME/.nvm/versions/node/current/bin:$PATH"
cd "$(dirname "$0")/.." || exit 1
mkdir -p scripts/logs
OUT=scripts/logs/probe.log
{
  date
  echo "--- user/arch"; whoami; uname -m
  echo "--- node"; command -v node; node -v; npm -v
  echo "--- docker"; command -v docker; docker --version
  docker info --format 'server={{.ServerVersion}}' 2>&1 | head -3
  docker ps --format '{{.Names}} {{.Image}} {{.Ports}}' 2>&1 | head
  echo "--- port 3306"; lsof -nP -iTCP:3306 -sTCP:LISTEN 2>&1 | head -3
  echo "--- project"; ls -la | head -30
  echo "DONE"
} > "$OUT" 2>&1
