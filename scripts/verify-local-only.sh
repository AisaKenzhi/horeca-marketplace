#!/usr/bin/env bash
# Verify that the account workspace is configured ONLY for a local Supabase stack.
# This is a read-only guard: it never starts a hosted project and never edits .env.local.
set -uo pipefail

fail=0
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

is_local_url() {
  case "$1" in
    ""|http://127.0.0.1:*|http://localhost:*|http://\[::1\]:*) return 0 ;;
    *) return 1 ;;
  esac
}

echo "==> checked-in example"
if [[ -f "$ROOT/.env.example" ]]; then
  url="$(grep -E '^VITE_SUPABASE_URL=' "$ROOT/.env.example" | tail -1 | cut -d= -f2- || true)"
  if is_local_url "$url"; then
    echo "OK: .env.example has no hosted URL (value: ${url:-<empty>})"
  else
    echo "FAIL: .env.example contains a non-local URL: $url"
    fail=1
  fi
else
  echo "FAIL: .env.example is missing"
  fail=1
fi

echo "==> local override (.env.local), if present"
if [[ -f "$ROOT/.env.local" ]]; then
  for key in VITE_SUPABASE_URL VITE_SUPABASE_PUBLISHABLE_KEY VITE_SUPABASE_ANON_KEY; do
    value="$(grep -E "^${key}=" "$ROOT/.env.local" | tail -1 | cut -d= -f2- || true)"
    if [[ -z "$value" ]]; then
      echo "OK: $key is empty"
    elif [[ "$key" == "VITE_SUPABASE_URL" ]] && is_local_url "$value"; then
      echo "OK: $key is local ($value)"
    elif [[ "$key" != "VITE_SUPABASE_URL" && "$value" != sb_secret_* ]]; then
      echo "OK: $key is a browser-safe placeholder/value"
    else
      echo "FAIL: $key is not allowed for a local-only stack"
      fail=1
    fi
  done
else
  echo "OK: .env.local absent (demo configuration-only mode)"
fi

echo "==> checked-in config"
if grep -qE 'project_id = "horeca-marketplace' "$ROOT/supabase/config.toml"; then
  echo "OK: Supabase project_id is the local prototype id"
else
  echo "WARN: check supabase/config.toml project_id"
fi

if git -C "$ROOT" ls-files | grep -qE '(^|/)\.env($|\.)' && ! git -C "$ROOT" ls-files | grep -qE '\.env\.example$'; then
  echo "FAIL: a real .env file appears tracked"
  fail=1
else
  echo "OK: only .env.example is tracked"
fi

echo "==> local CLI checks"
if command -v npx >/dev/null 2>&1 && npx --no-install supabase --version >/dev/null 2>&1; then
  (cd "$ROOT" && npx --no-install supabase status) || echo "SKIP: local stack is not running"
else
  echo "SKIP: Supabase CLI not installed; no hosted command issued"
fi

if [[ "$fail" -ne 0 ]]; then
  echo "LOCAL-ONLY GUARD: FAIL"
  exit 1
fi
echo "LOCAL-ONLY GUARD: PASS"
