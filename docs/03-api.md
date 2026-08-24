# Stage 3 — Backend API routes and logic

## How a route file becomes a URL

`app/api/complaints/route.ts` exporting `GET` and `POST` serves
`GET /api/complaints` and `POST /api/complaints`. `app/api/complaints/[id]/route.ts`
serves `/api/complaints/anything`, with `anything` handed to you as `params.id`.
No router configuration, no `app.get(...)`. The folder structure *is* the routing.

Every handler follows the same four beats:

```ts
export async function POST(req: Request) {
  return handle(async () => {          // 1. turn thrown errors into clean JSON
    const session = await requireUser(); // 2. who is this, and are they allowed?
    const input = schema.parse(await req.json()); // 3. is the input sane?
    /* ... do the work ... */            // 4. the actual work
    return ok({ ... }, 201);
  });
}
```

`handle()` (in `lib/api.ts`) catches everything. A thrown `HttpError` becomes
its status; a Zod failure becomes `422` with per-field messages; anything else
is logged server-side and becomes a generic `500` — never a stack trace leaked
to the browser.

**401 vs 403.** `401` is "I don't know who you are" (sign in). `403` is "I know
exactly who you are, and no." Getting this right makes frontend error handling
obvious.

---

## The endpoints

### `POST /api/auth/register`
Validates, checks the email isn't taken, bcrypt-hashes the password, creates a
`RESIDENT`, signs a JWT and sets the cookie. **`role` is hard-coded server-side.**
If the role came from the request body, anyone could POST `{"role":"ADMIN"}`.

### `POST /api/auth/login`
Look up by email, `bcrypt.compare` the password. On failure it returns the same
message either way — "Email or password is incorrect." Saying "no such user"
would let someone enumerate which residents have accounts.

### `POST /api/auth/logout`
Expires the cookie. There is no server state to clear — that's both the appeal
and the limitation of stateless JWTs.

---

### `GET /api/complaints`
One endpoint, two audiences:

```ts
if (session.role === "RESIDENT") where.residentId = session.userId;
```

That single line is the entire tenancy rule, and it's a **WHERE clause, not a
hidden button**. A resident who crafts their own request still cannot see
anyone else's complaints, because the query never selects them.

Admins get everything plus filters (`status`, `category`, `priority`, `from`,
`to`, `q`), then `sortForAdmin()` orders it: **overdue first, then High → Low
priority, then oldest first.** The date filter pushes `to` to 23:59:59 —
otherwise "until today" excludes everything raised today, a genuinely
maddening bug to chase.

### `POST /api/complaints`
The important part is the transaction:

```ts
await prisma.$transaction(async (tx) => {
  const created = await tx.complaint.create({ ... });
  await tx.complaintEvent.create({ complaintId: created.id, type: "CREATED", ... });
});
```

Two writes, one all-or-nothing unit. If the second fails, the first is rolled
back. There is no possible state where a complaint exists without its opening
history entry. Use a transaction whenever two writes must both be true.

### `GET /api/complaints/:id`
Fetches the complaint with its events ordered oldest-first, then:

```ts
if (session.role !== "ADMIN" && complaint.residentId !== session.userId)
  throw new HttpError("That complaint isn't yours.", 403);
```

Ownership is checked on the server on every read. Never rely on the client
having only been given links it's allowed to follow.

### `PATCH /api/complaints/:id` — the heart of the app
Admin-only. Three rules live here and nowhere else:

**1. Resolved is terminal.**
```ts
if (existing.status === "RESOLVED")
  return fail("This complaint is resolved and can no longer be changed.", 409);
```
Postgres cannot express "this column may not change once it equals X", so the
application owns the rule — and the audit log proves it was kept.

**2. Every accepted change appends history.** Status and priority changes write
separate `ComplaintEvent` rows, each with actor, timestamp, before/after and note.

**3. The row update and the history rows share one transaction.** State and its
explanation can never drift apart.

**The email is sent *after* the transaction commits, never inside it.** A slow
mail API inside a transaction holds a database lock open for as long as it
takes. Commit the truth first, then do the courtesy.

---

### `GET/POST /api/notices`
`orderBy: [{ isImportant: "desc" }, { createdAt: "desc" }]` — Postgres sorts
`false` before `true`, so `desc` on a boolean pins important notices to the top;
recency breaks ties within each group. No separate "pinned" table needed.

On an important notice, every resident is emailed via `Promise.allSettled`, so
one bad address can't abort the batch. Past a few thousand residents you'd hand
the list to a queue and return immediately.

### `GET /api/stats`
`groupBy` does the counting **in Postgres**:

```ts
prisma.complaint.groupBy({ by: ["status"], _count: { _all: true } });
```

Three rows come back instead of every complaint. At 50 complaints nobody
notices; at 50,000 it's the difference between a fast page and a timeout, and
it costs nothing to build correctly now.

### `POST /api/uploads/signature`
Returns a short-lived signature so the browser can upload straight to
Cloudinary. Requires a logged-in user — otherwise strangers burn your quota.
The API secret never leaves the server.

### `GET /api/cron/overdue`
Runs nightly. **It does not decide what is overdue for display** — that's
derived on read. It finds complaints past the threshold with
`overdueNotifiedAt: null`, appends an `OVERDUE_FLAGGED` event, emails the
resident, and stamps `overdueNotifiedAt` so re-running is harmless
(*idempotent*). `take: 200` bounds the work so one run can't time out.

Cron services can't log in, so authentication is a shared secret:

```ts
if (secret && auth !== `Bearer ${secret}`) return fail("Not authorised.", 401);
```

Without it, anyone who found the URL could spam every resident by refreshing.
