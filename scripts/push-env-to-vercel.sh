#!/usr/bin/env bash
# Push every variable from .env into Vercel, instead of typing ten of them
# into a web form and mistyping one.
#
#   npm i -g vercel && vercel login && vercel link
#   bash scripts/push-env-to-vercel.sh production
#
# Safe to re-run: existing values are removed first, then re-added.
set -euo pipefail

TARGET="${1:-production}"

command -v vercel >/dev/null 2>&1 || {
  echo "The Vercel CLI isn't installed. Run: npm i -g vercel"
  exit 1
}
[ -f .env ] || { echo "No .env file here."; exit 1; }

# NEXT_PUBLIC_APP_URL is deliberately skipped: your .env holds localhost, and
# production needs the real deployed URL. Set that one by hand afterwards.
SKIP="NEXT_PUBLIC_APP_URL"

echo "Pushing .env -> Vercel ($TARGET)"
echo

while IFS= read -r line; do
  case "$line" in \#*|"") continue ;; esac
  [[ "$line" != *=* ]] && continue

  name="${line%%=*}"
  value="${line#*=}"
  value="${value%\"}"; value="${value#\"}"   # strip surrounding quotes

  [ -z "$value" ] && { echo "  skip  $name (empty)"; continue; }
  [ "$name" = "$SKIP" ] && { echo "  skip  $name (set this to your live URL by hand)"; continue; }

  vercel env rm "$name" "$TARGET" --yes >/dev/null 2>&1 || true
  printf '%s' "$value" | vercel env add "$name" "$TARGET" >/dev/null 2>&1
  echo "  set   $name"
done < .env

cat <<MSG

Done. Two things left:

  1. vercel env add NEXT_PUBLIC_APP_URL $TARGET
     ...with your real https URL, once you know it.

  2. vercel --prod
     Environment variable changes only take effect on a new deploy.

MSG
