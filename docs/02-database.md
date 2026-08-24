# Stage 2 — Database schema and setup

Open `prisma/schema.prisma` alongside this. It is commented line by line; this
file explains the *reasoning*.

## The mental model

A `model` is a table. A field is a column. A field whose type is another model
is **not** a column — it's a relation, and Prisma uses the neighbouring `...Id`
column to look the other row up.

```prisma
model Complaint {
  residentId String                                    // <- the real column
  resident   User @relation(fields: [residentId],      // <- not a column
                            references: [id])
}
```

`residentId` is a **foreign key**. Declaring it makes Postgres enforce that the
value matches a real `User.id`. Insert a complaint pointing at a user who does
not exist and the database rejects it. That guarantee holds no matter what
writes to the database — your API, a migration script, someone in psql at
midnight.

`onDelete: Cascade` answers "what if the user is deleted?" — their complaints
and events go too. The alternative, `SetNull`, is used on `ComplaintEvent.actorId`:
if an admin account is removed, the history rows survive with no actor rather
than disappearing. **History outliving people is the point of an audit log.**

---

## The five tables

### `User`
`email` is `@unique`, so Postgres refuses a duplicate signup even if two
requests race each other past your application check. `passwordHash` never
holds a password. `role` decides everything the app will let you do.

### `Complaint` — current state
One row per issue. `status`, `priority`, `photoUrl`, `resolvedAt`. This table
answers "where is this complaint **now**".

### `ComplaintEvent` — how it got here
One row per change, appended forever, never updated or deleted by the app.

**Why separate?** If status changes overwrote a single column, the moment an
admin set `RESOLVED` you'd lose the fact that it sat in `IN_PROGRESS` for nine
days. The requirement is a *history*, and history that can be edited is not
history. Keeping current state on `Complaint` and change records in
`ComplaintEvent` gives you both: fast reads for lists, complete provenance for
the timeline.

Every event carries **who** (`actorId`), **when** (`createdAt`), **what**
(`fromStatus` → `toStatus`) and **why** (`note`) — the four things a resident
asking "what happened to my complaint?" actually wants.

`type` is a string rather than an enum on purpose: new event types
(`ASSIGNED`, `COMMENTED`) then need no migration. That's a deliberate exception
to the enum rule — the cost of a wrong value here is a slightly odd timeline
label, not corrupt state.

### `Notice`
`isImportant` drives two behaviours: pinned to the top of the board, and
emailed to every resident on creation.

### `Setting`
A tiny key/value table holding `overdueThresholdDays`. Why not an environment
variable? Env vars need a redeploy to change. A settings row takes effect on
the very next request, so the admin owns the threshold instead of you.

---

## Indexes, briefly

```prisma
@@index([status, createdAt])
@@index([residentId, createdAt])
```

Without an index, filtering by status makes Postgres read every row. With one,
it jumps straight to the matching rows — like a book's index versus reading
cover to cover. The columns indexed here are exactly the ones the admin filters
and sorts on. Add indexes for the queries you actually run; every index also
costs a little on every write.

---

## Running it

```bash
npx prisma migrate dev --name init   # creates SQL in prisma/migrations/ and applies it
npm run db:seed                      # admin + resident + sample complaints
npx prisma studio                    # browse the data in a GUI
```

**Migrations vs `db push`.** `migrate dev` writes a timestamped SQL file you
commit to git — a replayable history of how the schema evolved, and what
production will run. `db push` shoves the schema straight in with no record.
Fine for a scratch database, wrong for anything you deploy. Use `migrate`.

**Why two connection URLs.** `DATABASE_URL` points at Supabase's pooler
(port 6543). Serverless functions open many short-lived connections and would
otherwise exhaust Postgres's connection slots; the pooler multiplexes them.
`DIRECT_URL` (port 5432) is a real session, which `prisma migrate` needs to run
schema changes. Getting these backwards is the single most common Prisma +
Supabase deployment failure.

**Making an admin.** The signup form always creates residents — a form that can
choose its own role is a privilege-escalation bug. Admins come from the seed
script, or you flip `role` to `ADMIN` in Prisma Studio.
