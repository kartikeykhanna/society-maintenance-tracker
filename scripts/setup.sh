#!/usr/bin/env bash
# One command from a fresh clone to a running app.
#   bash scripts/setup.sh
set -euo pipefail

say() { printf "\n\033[1m%s\033[0m\n" "$1"; }

say "1/5  Installing dependencies"
npm install

if [ ! -f .env ]; then
  say "2/5  Creating .env"
  cp .env.example .env

  # Generate a real JWT secret so you never ship the placeholder.
  if command -v openssl >/dev/null 2>&1; then
    SECRET=$(openssl rand -base64 32)
    CRON=$(openssl rand -base64 32)
    # portable in-place sed (GNU and BSD)
    sed -i.bak "s|^JWT_SECRET=.*|JWT_SECRET=\"$SECRET\"|" .env
    sed -i.bak "s|^CRON_SECRET=.*|CRON_SECRET=\"$CRON\"|" .env
    rm -f .env.bak
    echo "Generated JWT_SECRET and CRON_SECRET for you."
  fi

  cat <<'MSG'

  .env created. Open it and paste in your two Supabase connection strings:

    DATABASE_URL  ->  the port 6543 (Transaction) string, plus
                      ?pgbouncer=true&connection_limit=1
    DIRECT_URL    ->  the port 5432 (Session) string

  Cloudinary and Resend can stay blank for now — the app runs without them.
  Then run this script again.

MSG
  exit 0
else
  say "2/5  .env already exists — leaving it alone"
fi

say "3/5  Checking your configuration"
node scripts/preflight.mjs || {
  echo "Fix the problems above, then run this script again."
  exit 1
}

say "4/5  Creating tables and seeding sample data"
npx prisma migrate dev --name init
npm run db:seed

say "5/5  Ready"
cat <<'MSG'

  Start it with:  npm run dev
  Then open:      http://localhost:3000

  Sign in as admin@society.test  or  resident@society.test
  Password for both: password123

MSG
