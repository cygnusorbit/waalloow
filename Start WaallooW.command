#!/bin/bash
# Starts the database, email catcher and the app at http://localhost:3000 (uses the build made by the check script).
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
set -a; . ./.env.local; set +a
export BETTER_AUTH_URL=http://localhost:3100
docker compose up -d --wait 2>&1 | tail -3
npm run db:migrate >/dev/null 2>&1
npm run db:seed >/dev/null 2>&1
mkdir -p scripts/logs
echo "Starting WaallooW on http://localhost:3100  (close this window or press Ctrl+C to stop)"
if [ -f scripts/.devai ]; then
  node --experimental-strip-types --no-warnings scripts/mcp-dev-server.ts >scripts/logs/devai.log 2>&1 &
  DEVAI_PID=$!
  trap 'kill $DEVAI_PID 2>/dev/null' EXIT
  export AI_MCP_URL=http://127.0.0.1:3200/mcp AI_IMAGE_PROVIDER=mcp
  command -v ffmpeg >/dev/null || echo "Note: ffmpeg not found, loop videos will fail (credits are returned)."
  echo "Dev AI server started (images, loop video, assistant)."
fi
node node_modules/next/dist/bin/next start -p 3100
