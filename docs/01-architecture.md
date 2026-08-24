# Stage 1 — Architecture and tradeoffs

## What a "backend" actually is here

Four jobs, and it helps to name them separately because people usually blur them:

1. **Answering HTTP requests.** Something listens on a URL, reads the request, and returns JSON or HTML.
2. **Deciding who is allowed.** Reading the session, checking the role, refusing politely.
3. **Talking to the database.** Turning "give me this resident's complaints" into SQL and back into objects.
4. **Doing things that aren't the response.** Sending email, running a nightly job.

In this project all four live inside the Next.js app. There is no separate server process.

---

## Decision 1 — Next.js API routes vs a separate Express server

**Chosen: Next.js API routes.**

A file at `app/api/complaints/route.ts` that exports `GET` and `POST` *is* the endpoint. Next.js maps the folder path to the URL.

| | Next.js routes | Separate Express server |
| --- | --- | --- |
| Repos to run | one | two (or a monorepo) |
| Types shared with the UI | automatically | duplicated or published as a package |
| Deploys | one | two, and they must stay in sync |
| Long-running work (queues, websockets, cron loops) | awkward — serverless functions are short-lived | natural |
| Cost of switching later | moderate — the logic is in `lib/`, only the transport changes | — |

**Why it's right here:** this app is request/response. A resident submits a form, an admin flips a status. Nothing runs for minutes. The one background thing — the overdue job — is a single HTTP endpoint a scheduler pings, which serverless handles fine.

**When you'd regret it:** if you later add live technician tracking (websockets), or a job queue with retries. Then you'd add a small worker service alongside, not replace this.

**The mitigation that makes that cheap:** business logic lives in `lib/` (`overdue.ts`, `settings.ts`, `email.ts`), not inside route handlers. Route handlers are thin: parse input → check permission → call a function → return JSON. Moving to Express would mean rewriting the thin layer only.

---

## Decision 2 — PostgreSQL vs MongoDB

**Chosen: PostgreSQL.**

The shape of this data is the argument. A complaint *belongs to* a resident. Events *belong to* a complaint. Those relationships are the whole product.

**Foreign keys.** `Complaint.residentId` is declared as pointing at `User.id`. Postgres then physically refuses to store a complaint whose `residentId` doesn't match a real user. Not "the code checks" — the database rejects the write. Bad data becomes impossible rather than unlikely.

**Enums.** `status` is a Postgres enum. `"resolvd"` is rejected at the database level. In Mongo you'd validate that in application code, and any script that skipped your code could write garbage.

**Transactions.** Creating a complaint writes two rows — the complaint and its first history event. Wrapped in `$transaction`, either both land or neither does. There is no state where a complaint exists with no history.

| | PostgreSQL | MongoDB |
| --- | --- | --- |
| Relationships | native, enforced | manual, by convention |
| Flexible/varying fields | needs a migration | free |
| Multi-row transactions | native | supported but fiddlier |
| Aggregate counts | `GROUP BY`, indexed | aggregation pipeline |

**When Mongo would win:** if every complaint category had wildly different fields and you were still discovering them. Ours are uniform. Postgres.

---

## Decision 3 — Prisma as the ORM

You write TypeScript; Prisma writes SQL. `prisma.complaint.findMany({ where: { status: "OPEN" } })` becomes a real `SELECT`. The payoff is that your editor knows the column names — misspell one and it's a red squiggle, not a 2am production error.

**The cost:** an abstraction layer between you and SQL, and for a handful of exotic queries you'll drop to `prisma.$queryRaw`. Worth it.

---

## Decision 4 — Cloudinary vs S3 vs storing images in the database

**Never store image bytes in Postgres.** Backups balloon, queries slow, everything gets worse. Store the *URL*.

| | Cloudinary | Supabase Storage | AWS S3 |
| --- | --- | --- | --- |
| Setup | minutes | already there if using Supabase | IAM, buckets, CORS |
| Resize/compress on the fly | built in | no | needs CloudFront + Lambda |
| Free tier | generous | 1 GB | 12 months |

**Chosen: Cloudinary**, with **signed direct upload**:

1. Browser asks our server "may I upload?"
2. Server signs the upload parameters with the secret and returns a signature.
3. Browser POSTs the file **straight to Cloudinary**.
4. We store only the returned URL.

**Why not just proxy the file through our own API?** It's simpler to write, and it's the version most tutorials show — but Vercel caps a serverless request body at ~4.5 MB, and a modern phone photo can exceed that. Direct upload sidesteps the limit entirely and keeps image bytes off your server's critical path.

**The rule that matters:** `CLOUDINARY_API_SECRET` has no `NEXT_PUBLIC_` prefix, so it is never bundled into browser code. Anything prefixed `NEXT_PUBLIC_` is visible to anyone who opens devtools. Treat that prefix as "publish this to the world".

---

## Decision 5 — Overdue detection: polling vs cron vs derived

This is the most interesting choice in the project, and the usual instinct is the wrong one.

The instinct: add an `isOverdue` boolean, run a nightly job that sets it to true.

**Better: don't store it.** A complaint is overdue if `status ≠ RESOLVED` and `now − createdAt ≥ threshold`. That's a pure function of data you already have.

| Approach | What breaks |
| --- | --- |
| Client polling (`setInterval` re-fetch) | wasted requests; the browser must be open; still needs a server-side truth |
| Cron sets a stored flag | the flag is stale between runs; change the threshold from 5 days to 3 and every existing row is wrong until you backfill; if the job fails silently, nothing is ever flagged |
| **Derived on read (chosen)** | needs a threshold lookup per page — one tiny indexed query, cached trivially |

With the derived approach the admin can change the threshold in Settings and **every list is correct on the next page load**. No backfill, no stale flags, no job that must succeed.

So what is `app/api/cron/overdue` for? Exactly one thing the derived approach can't do: **notice a transition and send an email about it.** A pure function can't email you. The job finds complaints that crossed the line and haven't been told, appends an `OVERDUE_FLAGGED` history row, emails the resident, and stamps `overdueNotifiedAt` so re-running it is harmless. If that job never runs, the UI is still completely correct — only the emails are missing.

**Webhooks aren't an option here.** A webhook is someone else's system telling yours something happened. Nothing external knows a complaint aged. Time passing is not an event anyone can notify you about; you have to go and look.

---

## Decision 6 — Sessions: how they actually work

1. You send email + password.
2. Server bcrypt-hashes the password and compares it to the stored hash. bcrypt is one-way — a database leak never reveals passwords.
3. On a match, the server makes a **JWT**: a small JSON payload `{userId, role}` plus a signature computed with `JWT_SECRET`. Readable by anyone, forgeable by no one without the secret.
4. It goes into an **httpOnly cookie** — browser JavaScript cannot read it, so an XSS bug can't steal it. The browser attaches it to every request automatically.
5. On each request, `getSession()` verifies the signature and hands back the payload — no database lookup.

**The tradeoff:** stateless tokens are fast but can't be revoked early. Removing a committee member means waiting out the 7-day expiry, or rotating `JWT_SECRET` (which signs everyone out). Acceptable for a society. A bank would store a session row and check it every request, paying one query per request for instant revocation.

**Where the checks live:** `middleware.ts` is a cheap redirect gate at the edge — no cookie, bounce to `/login`. It is *not* the security boundary. The real checks are `requireUser()` and `requireAdmin()` inside every API route and page, because that's where data actually leaves the building. Hiding a button is not security.
