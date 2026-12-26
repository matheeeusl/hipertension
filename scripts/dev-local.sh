#!/usr/bin/env bash
# Runs the app on http://localhost:3001 with a local Supabase and made-up readings.
# Needs Docker. Values set here win over .env, so the real project isn't used.
set -euo pipefail
cd "$(dirname "$0")/.."

pnpm exec supabase start
if [ "${1:-}" = "--reset" ]; then pnpm exec supabase db reset --local; fi

# Runs on its own first, so that a failure stops here and never falls back to .env.
status=$(pnpm --silent exec supabase status -o env 2>/dev/null)
read_value() { sed -n "s/^$1=\"\(.*\)\"$/\1/p" <<<"$status"; }
url=$(read_value API_URL)
key=$(read_value ANON_KEY)
case "$url" in
  http://127.0.0.1:* | http://localhost:*) ;;
  *) echo "The local Supabase didn't give a local address. Stopping." >&2; exit 1 ;;
esac
[ -n "$key" ] || { echo "The local Supabase didn't give a key. Stopping." >&2; exit 1; }

echo "Sign in with demo@example.com or empty@example.com, password: local-only"
NEXT_PUBLIC_SUPABASE_URL=$url NEXT_PUBLIC_SUPABASE_ANON_KEY=$key \
NEXT_PUBLIC_SITE_URL=http://localhost:3001 SUPABASE_SERVICE_ROLE_KEY='' \
  exec pnpm exec next dev --turbopack --port 3001
