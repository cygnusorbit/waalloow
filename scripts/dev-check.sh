#!/bin/bash
# One-shot setup and verification for WaallooW. Run from anywhere:  bash scripts/dev-check.sh
# Starts MySQL in Docker, installs packages, applies the migration, then runs typecheck, lint, tests and build.
# Everything is logged to scripts/logs/ so it can be read afterwards.
export PATH="/opt/homebrew/bin:/usr/local/bin:/Applications/Docker.app/Contents/Resources/bin:$PATH"
cd "$(dirname "$0")/.." || exit 1
mkdir -p scripts/logs
LOG=scripts/logs/dev-check.log
SUM=scripts/logs/summary.txt
: > "$LOG"; : > "$SUM"

step() {
  local name="$1"; shift
  echo "=== $name ===" >> "$LOG"
  "$@" >> "$LOG" 2>&1
  local rc=$?
  if [ $rc -eq 0 ]; then echo "PASS  $name" >> "$SUM"; else echo "FAIL  $name (exit $rc)" >> "$SUM"; fi
  return $rc
}

{ echo "started $(date)"; echo "node $(node -v 2>&1)  npm $(npm -v 2>&1)  docker $(docker --version 2>&1)"; } >> "$SUM"

# run a command but give up after N seconds (macOS has no `timeout`)
tmo() { local n="$1"; shift; perl -e 'alarm shift; exec @ARGV' "$n" "$@"; }

echo "=== diagnose ===" >> "$LOG"
{ ls /Applications ~/Applications 2>/dev/null | grep -i -E 'docker|orbstack|rancher|colima|podman'
  echo "context: $(tmo 10 docker context show 2>&1)"
  ls -la /var/run/docker.sock ~/.docker/run/docker.sock ~/.orbstack/run/docker.sock ~/.colima/default/docker.sock 2>&1 | head; } >> "$LOG" 2>&1

docker_ok() { tmo 15 docker info >/dev/null 2>&1; }
if ! docker_ok; then
  echo "Docker daemon not answering, trying to start it..." >> "$LOG"
  for app in "Docker" "OrbStack" "Rancher Desktop"; do
    open -a "$app" >> "$LOG" 2>&1 && { echo "opened $app" >> "$LOG"; break; }
  done
  command -v colima >/dev/null 2>&1 && tmo 120 colima start >> "$LOG" 2>&1
  for i in $(seq 1 40); do docker_ok && break; sleep 3; done
fi
if ! docker_ok; then
  echo "FAIL  docker daemon unreachable (see dev-check.log diagnose section)" >> "$SUM"
  echo "finished $(date)" >> "$SUM"; echo DONE; cat "$SUM"; exit 1
fi

# Stop the WaallooW test server (port 3100) if "Start WaallooW" left one running, so the build can replace it.
for pid in $(lsof -ti tcp:3100 2>/dev/null); do kill "$pid" 2>/dev/null; done

step "docker compose up mysql" tmo 300 docker compose up -d --wait
# The check uses its own database so it never touches the accounts and data of the dev database "waalloow".
docker compose exec -T mysql mysql -uroot -pwaalloow_dev -e "CREATE DATABASE IF NOT EXISTS waalloow_check" >> "$LOG" 2>&1
export DATABASE_URL="mysql://root:waalloow_dev@127.0.0.1:3306/waalloow_check"

# Local development settings, created once. Random values; .env.local is git-ignored.
if [ ! -f .env.local ]; then
  {
    echo "DATABASE_URL=$DATABASE_URL"
    echo "BETTER_AUTH_SECRET=$(openssl rand -base64 32)"
    echo "BETTER_AUTH_URL=http://localhost:3000"
    echo "SECRETS_KEY=$(openssl rand -base64 32)"
    echo "PLATFORM_HOSTS=localhost"
    echo "SMTP_HOST=127.0.0.1"
    echo "SMTP_PORT=1025"
    echo "EMAIL_FROM=\"WaallooW <no-reply@waalloow.local>\""
    echo "SEED_MASTER_EMAIL=master@waalloow.local"
    echo "SEED_MASTER_PASSWORD=$(openssl rand -hex 12)"
  } > .env.local
  chmod 600 .env.local
  echo "created .env.local (local Master login: master@waalloow.local, password is inside that file)" >> "$SUM"
fi

# Add the local email catcher settings to an .env.local made before it existed.
grep -q '^SMTP_HOST=' .env.local || {
  echo "SMTP_HOST=127.0.0.1" >> .env.local
  echo "SMTP_PORT=1025" >> .env.local
  echo "EMAIL_FROM=\"WaallooW <no-reply@waalloow.local>\"" >> .env.local
}

# Quote EMAIL_FROM in files made by an earlier version of this script (the < > break shell sourcing).
sed -i.bak 's|^EMAIL_FROM=WaallooW <no-reply@waalloow.local>$|EMAIL_FROM="WaallooW <no-reply@waalloow.local>"|' .env.local && rm -f .env.local.bak

# The node_modules created earlier inside this folder was a partial install; replace it.
rm -rf node_modules
step "npm ci" npm ci --no-audit --no-fund
step "db migrate" npm run db:migrate
step "db seed (platform tenant, plans, Master)" npm run db:seed
step "typecheck" npm run typecheck
step "licence check" node scripts/licence-check.mjs
step "lint" npm run lint
step "tests (unit + real MySQL isolation)" npm test
step "next build" npm run build
step "smoke test (real pages + Master sign-in)" bash scripts/smoke.sh

echo "finished $(date)" >> "$SUM"
echo "DONE"
cat "$SUM"
