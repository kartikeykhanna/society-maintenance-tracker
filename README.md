# Society Maintenance Tracker

![Next.js](https://img.shields.io/badge/Next.js-App%20Router-black?logo=nextdotjs) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Prisma-4169E1?logo=postgresql&logoColor=white) ![License: MIT](https://img.shields.io/badge/license-MIT-green)

Residents raise maintenance complaints with photos and follow them to close.
The committee works a prioritised queue, flags what's gone stale, and posts
notices. Every status change is written to an append-only history, and the
resident gets an email when their complaint moves.

Built with Next.js (App Router) + TypeScript, PostgreSQL via Prisma, Tailwind,
Recharts, Cloudinary and Resend.

---

## Quick start

```bash
git clone https://github.com/kartikeykhanna/society-maintenance-tracker.git
cd society-maintenance-tracker
npm run setup
```

`npm run setup` installs dependencies, creates `.env` with a real `JWT_SECRET`
and `CRON_SECRET` generated for you, and stops to ask for your two Supabase
connection strings. Paste those in, run it again, and it validates your config,
creates the tables and loads sample data.

Prefer doing it by hand:

```bash
npm install
cp .env.example .env         # fill in DATABASE_URL, DIRECT_URL, JWT_SECRET
npm run preflight            # checks your config before you waste a deploy
npx prisma migrate dev --name init
npm run db:seed
npm run dev                  # http://localhost:3000
```

Seeded accounts (password `password123` for both):

| Role     | Email                    |
| -------- | ------------------------ |
| Admin    | `admin@society.test`     |
| Resident | `resident@society.test`  |

You only strictly need `DATABASE_URL` and `JWT_SECRET` to run locally. With
`RESEND_API_KEY` blank, emails print to your terminal. Without the Cloudinary
keys, the photo picker returns a clear "uploads aren't set up" message and
everything else still works.

---

## Documentation

Read these in order — they are the mentoring track, not just reference.

| File | What's in it |
| ---- | ------------ |
| [`docs/01-architecture.md`](docs/01-architecture.md) | Why this stack, and what every backend piece actually does |
| [`docs/02-database.md`](docs/02-database.md) | The schema, foreign keys, and why history is a separate table |
| [`docs/03-api.md`](docs/03-api.md) | Every endpoint, in plain language |
| [`docs/04-frontend.md`](docs/04-frontend.md) | Server vs client components, and how each screen is built |
| [`docs/05-system-design.md`](docs/05-system-design.md) | The 800-word write-up for your submission |
| [`docs/06-deployment.md`](docs/06-deployment.md) | Local machine to live URL, step by step |

---

## Project structure

```
├── app/
│   ├── (auth)/                    # login + register (own layout, no nav)
│   ├── (app)/                     # everything behind a session
│   │   ├── complaints/            # resident: list, new, detail+timeline
│   │   ├── notices/               # notice board (admin sees the composer)
│   │   └── admin/                 # queue, analytics, settings
│   └── api/
│       ├── auth/                  # register, login, logout, me
│       ├── complaints/            # list + create, detail + PATCH
│       ├── notices/  settings/  stats/
│       ├── uploads/signature/     # Cloudinary signed-upload permission slip
│       └── cron/overdue/          # nightly flag + email job
├── components/
│   ├── ui/                        # button, field, card primitives
│   ├── complaint-form.tsx  photo-upload.tsx  complaint-timeline.tsx
│   ├── admin-actions.tsx  admin-filters.tsx  stats-charts.tsx
│   └── notice-composer.tsx  settings-form.tsx  badges.tsx  nav.tsx
├── lib/
│   ├── prisma.ts                  # one shared database client
│   ├── session.ts                 # edge-safe JWT sign/verify (middleware uses this)
│   ├── auth.ts                    # bcrypt + cookies (Node only)
│   ├── api.ts                     # requireUser / requireAdmin / error handling
│   ├── overdue.ts                 # derived overdue + admin sort order
│   ├── settings.ts  email.ts  cloudinary.ts  validation.ts  constants.ts  utils.ts
├── prisma/
│   ├── schema.prisma              # heavily commented — read this one
│   └── seed.ts
├── scripts/
│   ├── setup.sh                   # one-command local bootstrap
│   ├── preflight.mjs              # env + connection checks with exact fixes
│   └── push-env-to-vercel.sh      # bulk-upload env vars to Vercel
├── middleware.ts                  # route-level redirect gate
└── vercel.json                    # nightly cron schedule
```

---

## API reference

All responses are JSON. Errors are `{ "error": "message", "details"?: {...} }`.
Auth is a `smt_session` httpOnly cookie set at login; the browser sends it
automatically.

### Auth

| Method | Path | Who | Body | Returns |
| --- | --- | --- | --- | --- |
| POST | `/api/auth/register` | anyone | `{name, email, password, flatNumber}` | `201` + user, sets cookie |
| POST | `/api/auth/login` | anyone | `{email, password}` | `200` + user, sets cookie |
| POST | `/api/auth/logout` | anyone | — | `200`, clears cookie |
| GET | `/api/auth/me` | anyone | — | `{user}` or `{user: null}` |

### Complaints

| Method | Path | Who | Notes |
| --- | --- | --- | --- |
| GET | `/api/complaints` | any signed-in | Residents get only their own. Admins get all, overdue-first. Filters: `status`, `category`, `priority`, `from`, `to`, `q` |
| POST | `/api/complaints` | resident | `{title, description, category, photoUrl?, photoId?}` → `201`. Writes the complaint **and** its `CREATED` history row in one transaction |
| GET | `/api/complaints/:id` | owner or admin | Complaint + full history, oldest first |
| PATCH | `/api/complaints/:id` | admin | `{status?, priority?, note?}`. Appends history, emails the resident on status change. Returns `409` if already `RESOLVED` |

### Notices, settings, stats, cron

| Method | Path | Who | Notes |
| --- | --- | --- | --- |
| GET | `/api/notices` | any signed-in | Pinned first, then newest |
| POST | `/api/notices` | admin | `{title, body, isImportant}`. If important, emails every resident |
| GET | `/api/settings` | any signed-in | `{overdueThresholdDays}` |
| PATCH | `/api/settings` | admin | `{overdueThresholdDays}` (1–90) |
| GET | `/api/stats` | admin | Totals by status/category/priority, overdue count, avg days to resolve |
| POST | `/api/uploads/signature` | any signed-in | Short-lived Cloudinary upload signature |
| GET | `/api/cron/overdue` | cron secret | Flags newly-overdue complaints and emails once each |

### Status codes used

`200` fine · `201` created · `400` bad request · `401` not signed in ·
`403` signed in but not allowed · `404` missing (or not yours) ·
`409` conflict (duplicate email, or editing a resolved complaint) ·
`422` validation failed, with per-field messages in `details`.

---

## Database schema

| Table | Purpose | Key columns |
| --- | --- | --- |
| `User` | Residents and committee members | `email` (unique), `passwordHash`, `role`, `flatNumber` |
| `Complaint` | The current state of one issue | `residentId` → `User.id`, `status`, `priority`, `category`, `photoUrl`, `resolvedAt`, `overdueNotifiedAt` |
| `ComplaintEvent` | Append-only history | `complaintId` → `Complaint.id`, `actorId` → `User.id`, `type`, `fromStatus`, `toStatus`, `note`, `createdAt` |
| `Notice` | Notice board | `authorId` → `User.id`, `isImportant` |
| `Setting` | Runtime config | `key`/`value` — currently just `overdueThresholdDays` |

Enums (`Role`, `Category`, `Status`, `Priority`) are real Postgres enums, so an
invalid value is rejected by the database, not just by application code.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Local dev server |
| `npm run build` | Generate client, apply migrations, build |
| `npm run db:migrate` | Create and apply a migration from schema changes |
| `npm run db:studio` | Browse the database in a GUI |
| `npm run db:seed` | Load the admin, resident, and sample data |
| `npm run setup` | Fresh clone to running app, in one command |
| `npm run preflight` | Validate `.env` and the database connection, with specific fixes |
| `bash scripts/push-env-to-vercel.sh` | Copy every `.env` value into Vercel instead of typing them |

## License

[MIT](LICENSE)
