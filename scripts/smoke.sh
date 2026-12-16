#!/bin/bash
# Starts the production build on a spare port and checks the real pages over HTTP,
# including a real sign-in as the seeded Master. Exit code 0 = all good.
cd "$(dirname "$0")/.." || exit 1
KEEP_DB="${DATABASE_URL:-}"
set -a; [ -f .env.local ] && . ./.env.local; set +a
[ -n "$KEEP_DB" ] && export DATABASE_URL="$KEEP_DB"
PORT=3999
export BETTER_AUTH_URL="http://localhost:$PORT"
fail() { echo "SMOKE FAIL: $*"; [ -n "$PID" ] && kill "$PID" 2>/dev/null; exit 1; }

npx next start -p $PORT > scripts/logs/smoke-server.log 2>&1 &
PID=$!
for i in $(seq 1 30); do curl -s -o /dev/null "http://localhost:$PORT/login" && break; sleep 1; done

code() { curl -s -o /dev/null -w "%{http_code}" "$@"; }
[ "$(code http://localhost:$PORT/login)" = "200" ] || fail "/login is not 200"
[ "$(code http://localhost:$PORT/tenant)" = "404" ] || fail "/tenant should be hidden (404)"
curl -s "http://localhost:$PORT/api/auth/ok" | grep -q '"ok":true' || fail "/api/auth/ok did not answer ok"

# not signed in: the admin area must not show its content
BODY=$(curl -s -L "http://localhost:$PORT/admin")
echo "$BODY" | grep -q "Tenants" && fail "/admin content visible without signing in"

# wrong password is refused
[ "$(code -X POST "http://localhost:$PORT/api/auth/sign-in/email" -H "Content-Type: application/json" -H "Origin: $BETTER_AUTH_URL" -d "{\"email\":\"$SEED_MASTER_EMAIL\",\"password\":\"wrong-password-123\"}")" != "200" ] || fail "wrong password was accepted"

# real sign-in as the Master, then the admin area must show
JAR=$(mktemp)
[ "$(code -c "$JAR" -X POST "http://localhost:$PORT/api/auth/sign-in/email" -H "Content-Type: application/json" -H "Origin: $BETTER_AUTH_URL" -d "{\"email\":\"$SEED_MASTER_EMAIL\",\"password\":\"$SEED_MASTER_PASSWORD\"}")" = "200" ] || fail "Master sign-in failed"
ADMIN=$(curl -s -b "$JAR" "http://localhost:$PORT/admin")
echo "$ADMIN" | grep -q "Tenants" || fail "/admin does not show the dashboard for the signed-in Master"
echo "$ADMIN" | grep -q "Audit log" || fail "admin menu is missing"
rm -f "$JAR"

kill "$PID" 2>/dev/null
echo "SMOKE OK"
