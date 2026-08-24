# Stage 6 — Beginner deployment walkthrough

From your laptop to a live URL. Roughly 45 minutes the first time. Every service
here has a free tier that needs no card.

**What you'll end up with**

| Piece | Service | Free tier |
| --- | --- | --- |
| Database | Supabase (Postgres) | 500 MB, pauses after ~1 week idle |
| App (frontend + API) | Vercel | plenty for a society |
| Photos | Cloudinary | 25 credits/month |
| Email | Resend | 3,000/month, 100/day |
| Nightly job | Vercel Cron | 1 job/day on Hobby |

---

## Step 0 — Run it locally first

Never debug two unfamiliar things at once. Get it working on your machine, then
deploy the thing you know works.

```bash
npm run setup
```

That installs everything, creates `.env`, and generates a real `JWT_SECRET` and
`CRON_SECRET` so you never ship the placeholders. It then stops and asks for
your Supabase connection strings — get those in Step 1 and run it again.

Whenever you change `.env`, check it before doing anything else:

```bash
npm run preflight
```

It validates the ports on both database URLs, catches a Cloudinary secret that
accidentally got a `NEXT_PUBLIC_` prefix, spots a password with unencoded
special characters, and tries an actual connection — each with the specific fix
rather than a stack trace.

---

## Step 1 — Database on Supabase

1. Sign up at [supabase.com](https://supabase.com) → **New project**.
2. Give it a name, **set a database password and save it somewhere** — it's shown once and you need it in a moment.
3. Pick the region closest to your society. Wait ~2 minutes while it provisions.
4. **Project Settings → Database → Connection string → URI.**

You need **two** URLs, and this is the step people get wrong:

| Variable | Port | Used by |
| --- | --- | --- |
| `DATABASE_URL` | **6543** (pooler / "Transaction") | the running app |
| `DIRECT_URL` | **5432** (direct / "Session") | `prisma migrate` |

Copy each, replace `[YOUR-PASSWORD]` with your actual password, and append
`?pgbouncer=true&connection_limit=1` to the **6543** one only:

```env
DATABASE_URL="postgresql://postgres.abcd:MyPass123@aws-0-ap-south-1.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1"
DIRECT_URL="postgresql://postgres.abcd:MyPass123@aws-0-ap-south-1.pooler.supabase.com:5432/postgres"
```

**Why two?** Serverless functions open many short-lived connections and would
exhaust Postgres's slots; the pooler on 6543 multiplexes them. But schema
changes need a real session, which the pooler can't give — hence 5432 for
migrations only.

> **If your password has `@`, `#`, `/` or `?` in it**, URL-encode it
> (`@` → `%40`) or the connection string parses wrongly. Easiest fix: reset the
> database password to letters and numbers only.

Now create the tables:

```bash
npx prisma migrate dev --name init
npm run db:seed
npm run dev
```

Open <http://localhost:3000> and sign in as `admin@society.test` /
`password123`. **Everything except photos and real email works right now.** If
this step succeeds, deployment is mostly copying values.

---

## Step 2 — Photos on Cloudinary

1. Sign up at [cloudinary.com](https://cloudinary.com).
2. Dashboard → **Product Environment Credentials**. Copy Cloud name, API Key, API Secret.

```env
NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME="your-cloud-name"
CLOUDINARY_API_KEY="123456789012345"
CLOUDINARY_API_SECRET="your-api-secret"
CLOUDINARY_UPLOAD_FOLDER="society-maintenance"
```

Restart `npm run dev`, raise a complaint with a photo, and check the Media
Library — the image should be sitting in a `society-maintenance` folder.

> `NEXT_PUBLIC_` means "ship this to the browser". The cloud name is fine there;
> **the secret must never get that prefix.** That prefix is the difference
> between a config value and a public announcement.

---

## Step 3 — Email on Resend

1. Sign up at [resend.com](https://resend.com) → **API Keys** → **Create**.
2. Copy it immediately; it's shown once.

```env
RESEND_API_KEY="re_xxxxxxxxxx"
RESEND_FROM="Society Desk <onboarding@resend.dev>"
```

**Until you verify a domain, Resend only delivers to the email you signed up
with, and `from` must stay `onboarding@resend.dev`.** So test by registering a
resident with your own signup email, then change that complaint's status as
admin. To email real residents later: Resend → Domains → add yours → add the DNS
records → set `RESEND_FROM` to `desk@yourdomain.com`.

Leaving `RESEND_API_KEY` blank prints emails to your terminal instead — useful
while you're building.

---

## Step 4 — Push to GitHub

```bash
git init
git add .
git commit -m "Society Maintenance Tracker"
```

Create an empty repo on GitHub, then:

```bash
git remote add origin https://github.com/you/society-maintenance-tracker.git
git branch -M main
git push -u origin main
```

`.gitignore` already excludes `.env`. **Check that your `.env` is not in the
commit** — `git status` should not list it. A leaked database password in a
public repo gets found by bots within hours.

---

## Step 5 — Deploy on Vercel

1. [vercel.com](https://vercel.com) → sign in with GitHub → **Add New → Project** → import your repo.
2. Framework auto-detects as Next.js. **Don't deploy yet** — add environment variables first.
3. Add your environment variables. Either expand **Environment Variables** and paste each one in by hand, or skip the typing entirely:

```bash
npm i -g vercel
vercel login
vercel link                                   # connect this folder to the project
bash scripts/push-env-to-vercel.sh production
```

That copies every filled-in value from `.env` into Vercel and skips
`NEXT_PUBLIC_APP_URL` (which differs in production). If you're doing it by hand instead, note the two changes:

| Variable | Value on Vercel |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | `https://your-project.vercel.app` (fix after the first deploy) |
| `CRON_SECRET` | a fresh random string — `openssl rand -base64 32` |

Everything else is copied verbatim, including both database URLs.

4. **Deploy.** First build takes ~2 minutes.

`npm run build` runs `prisma generate && prisma migrate deploy && next build`,
so your migrations are applied to Supabase automatically on every deploy. You
never run migrations by hand in production.

5. When it's live, copy the real URL, update `NEXT_PUBLIC_APP_URL` in
   **Settings → Environment Variables**, then **Deployments → ⋯ → Redeploy**.
   (Env var changes need a redeploy to take effect — a classic hour-loser.)

---

## Step 6 — The nightly overdue job

`vercel.json` already contains:

```json
{ "crons": [{ "path": "/api/cron/overdue", "schedule": "0 3 * * *" }] }
```

Vercel picks this up on deploy — 3am UTC daily, visible under **Settings → Cron
Jobs**. Vercel sends `Authorization: Bearer $CRON_SECRET` automatically, which
is why that variable must exist.

**On Render/Railway instead?** Use [cron-job.org](https://cron-job.org): new
cronjob → URL `https://your-app.com/api/cron/overdue` → daily → add a custom
header `Authorization: Bearer <your CRON_SECRET>`.

Test it by hand:

```bash
curl -H "Authorization: Bearer YOUR_CRON_SECRET" \
     https://your-app.vercel.app/api/cron/overdue
# {"flagged":2,"thresholdDays":5}
```

Without the header you should get `401`. If you don't, your `CRON_SECRET` isn't set.

---

## Step 7 — Seed production and create your admin

Point your local machine at the production database once:

```bash
DATABASE_URL="<your production pooler URL>" \
DIRECT_URL="<your production direct URL>" \
npm run db:seed
```

Or skip seeding: register yourself through the live signup form, open **Supabase
→ Table Editor → User**, and change your `role` from `RESIDENT` to `ADMIN`.
Sign out and back in — the role is baked into your token, so a stale session
still shows the resident view until you get a fresh one.

---

## Step 8 — Check it end to end

1. Register a resident → land on My complaints.
2. Raise a complaint **with a photo** → it appears in Cloudinary.
3. Sign in as admin → the complaint is in the queue.
4. Set priority High, status In progress, add a note → **the resident gets an email**.
5. Open the complaint → the timeline shows filed → in progress, with your note.
6. Resolve it → the update form is replaced by the closed message; PATCHing again returns `409`.
7. Post an important notice → pinned to the top, residents emailed.
8. Settings → set the threshold to 1 → old complaints immediately show the hazard stripe. **No job ran.** That's derived state doing its job.

---

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `Can't reach database server` | wrong port or unencoded password | pooler on 6543 for `DATABASE_URL`, direct on 5432 for `DIRECT_URL`; URL-encode special characters |
| `prepared statement "s0" already exists` | pooler without the flag | append `?pgbouncer=true&connection_limit=1` |
| Build fails: `@prisma/client did not initialize` | client not generated | `build` must run `prisma generate` first — it already does; confirm the script wasn't edited |
| `Module not found: crypto` in middleware | `lib/auth.ts` imported into middleware | middleware may only import `lib/session.ts` — that split exists for exactly this reason |
| Photo upload says "not configured" | Cloudinary vars missing on Vercel | add all three, then **redeploy** |
| Emails never arrive | unverified domain | Resend only delivers to your signup address until you verify a domain; check the Resend dashboard's Logs tab |
| Everything 500s after a while | Supabase free project paused | open the Supabase dashboard to wake it |
| Env var change did nothing | not redeployed | Deployments → ⋯ → Redeploy |

---

## What you'd do next in the real world

- Rate-limit `/api/auth/login` (Upstash Redis) so passwords can't be brute-forced.
- Password reset via emailed one-time token.
- Move the notice fan-out to a queue past a few thousand residents.
- Soft-delete complaints instead of cascading hard deletes.
- Add a `Society` table and scope every query to it if you ever run more than one building.
