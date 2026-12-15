#!/bin/bash
export PATH="/opt/homebrew/bin:/usr/local/bin:/Applications/Docker.app/Contents/Resources/bin:$PATH"
cd "$(dirname "$0")"; mkdir -p scripts/logs; R=scripts/logs/restart-docker.log
{
 echo "restart begin $(date)"
 osascript -e 'quit app "Docker Desktop"' 2>&1; osascript -e 'quit app "Docker"' 2>&1
 for i in $(seq 1 20); do pgrep -f "Docker Desktop.app/Contents/MacOS/Docker Desktop" >/dev/null || break; sleep 2; done
 echo "force-stopping leftovers"
 pkill -9 -f "/Applications/Docker.app/Contents/MacOS/Docker Desktop" 2>&1
 pkill -9 -f "com.docker.backend" 2>&1
 pkill -9 -f "com.docker.virtualization" 2>&1
 sleep 5
 open -a Docker 2>&1
 for i in $(seq 1 60); do
   docker info >/dev/null 2>&1 & P=$!
   for j in $(seq 1 8); do kill -0 $P 2>/dev/null || break; sleep 1; done
   if kill -0 $P 2>/dev/null; then kill -9 $P 2>/dev/null; wait $P 2>/dev/null; sleep 3
   elif wait $P; then echo "docker ready $(date)"; break
   else sleep 5; fi
 done
 echo "restart end $(date)"
} > "$R" 2>&1
bash scripts/dev-check.sh
read -r -p "Press Return to close..." _
