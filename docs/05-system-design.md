# Stage 5 — System design write-up

*Society Maintenance Tracker — complaint history, overdue detection, photo
handling, and notification flow.*

---

## Overview

A single Next.js (App Router, TypeScript) application serves both UI and API,
backed by PostgreSQL on Supabase through Prisma, with Cloudinary for photos and
Resend for email. One deployable unit, one database, one set of types end to end.
The app is request/response with a single scheduled job, so co-locating the API
with the frontend removes a service, a deploy pipeline and a class of version-skew
bugs at no cost to the product.

Authentication is a signed JWT in an httpOnly cookie. Middleware performs a cheap
edge redirect for unauthenticated page requests; the authoritative checks are
`requireUser()` / `requireAdmin()` inside every route handler. Tenancy is a WHERE
clause — a resident's query is scoped to `residentId` in the database, never by
hiding UI.

## Complaint history model

Current state and change history are deliberately separate tables. `Complaint`
holds where an issue is now (`status`, `priority`, `resolvedAt`); `ComplaintEvent`
holds how it got there — one append-only row per change carrying actor, timestamp,
`fromStatus`, `toStatus` and an optional note. The application never updates or
deletes an event.

The separation is what makes the audit trail trustworthy. Overwriting a single
status column would erase the fact that a complaint sat in progress for nine days
the moment it was resolved, and a history that can be edited is not a history.
Keeping both gives fast list reads and complete provenance.

Integrity is enforced by transactions rather than convention. Creating a complaint
writes the complaint row and its `CREATED` event inside one `$transaction`, so no
complaint can exist without an opening entry. Every status or priority change does
the same: update plus event, atomically. Two rules the database cannot express live
in the application layer — resolution is terminal (any later mutation returns
`409`), and `resolvedAt` is stamped exactly once. The audit log is then the evidence
those rules held.

`ComplaintEvent.actorId` uses `SetNull`, so removing an admin preserves the history
with an anonymous actor rather than deleting it. History outliving people is the point.

## Overdue detection

Overdue is **derived, never stored**. A complaint is overdue when it is unresolved
and `now − createdAt ≥ threshold`, with the threshold read from a `Setting` row that
the admin edits in the UI.

The obvious alternative — a boolean set by a nightly job — is stale between runs and
wrong for every existing row the moment the threshold changes. Computing on read
means changing the threshold from five days to three makes every list correct on the
next page load, and a failed job never leaves the system silently un-flagged.

Client polling was rejected for the same reason plus cost. Webhooks do not apply —
nothing external knows a complaint aged; time passing is not an event anyone can
notify you about.

The nightly cron therefore does the one thing a pure function cannot: notice a
transition and send mail. It selects unresolved complaints past the threshold with
`overdueNotifiedAt IS NULL`, appends an `OVERDUE_FLAGGED` event, emails the resident,
and stamps `overdueNotifiedAt` — making re-runs idempotent — with a batch cap so a
run cannot time out. Display never depends on it. The admin queue sorts overdue
first, then High → Low priority, then oldest, so the top of the list is always what
most needs attention.

## Photo handling

Image bytes never enter Postgres and never pass through the application server.
Uploads are signed and direct: the browser requests a signature from
`/api/uploads/signature` (authenticated, so quota cannot be burned by strangers),
the server signs the upload parameters with a secret that stays server-side, and the
browser POSTs the file straight to Cloudinary. Only the returned URL and `public_id`
are persisted.

Proxying uploads through an API route is simpler but collides with the ~4.5 MB
serverless request-body limit, which a modern phone photo routinely exceeds. Direct
upload removes that ceiling and keeps large transfers off the request path.
Cloudinary over S3 for on-the-fly transformation and a free tier needing no IAM
setup. Client-side type and size guards fail fast with a specific message.

## Notification flow

Email is a side effect, never part of a transaction. Status changes commit first,
then mail is sent: a slow provider must not hold a database lock, and a mail outage
must not lose a resident's update. Failures log rather than throw.

Three triggers: a status change emails the complaint's owner with before/after and
the admin's note; an important notice emails all residents via `Promise.allSettled`
so one bad address cannot abort the batch; the cron emails newly overdue complaints
once each. With `RESEND_API_KEY` unset, mail is logged to the console, so the whole
flow is developable before signing up for anything.

A few hundred inline sends is fine at society scale; past a few thousand the notice
fan-out moves to a queue or Resend's batch endpoint.

*(~780 words)*
