# Stage 4 — Frontend dashboards and forms

## The one idea that makes App Router click

Every component is a **server component** unless its file starts with
`"use client"`.

A server component runs on the server, can `await` a database query directly,
and ships **zero JavaScript** to the browser — the user receives finished HTML.
A client component ships JS and can hold state, listen to events, use hooks.

So the rule is: **interactive → client. Everything else → server.**

This is why the complaint list looks like this:

```tsx
export default async function MyComplaintsPage() {
  const complaints = await prisma.complaint.findMany({ where: { residentId } });
  return <>{/* ...markup... */}</>;
}
```

No `useEffect`, no loading spinner, no `fetch`. The page renders with data
already in it. There is no client-side "loading" state to design because there
is no client-side load.

**"But we built a REST API — why isn't the page calling it?"** Because calling
your own API from your own server is a round trip to yourself. The API exists
for the interactive parts (forms, filters, updates), for a future mobile app,
and because it's a deliverable. Read-only pages skip it and query directly.

**How the page updates after a change.** A client component PATCHes the API,
then calls `router.refresh()`. Next re-runs the server components for that
route and swaps in fresh HTML — no full reload, and no duplicated copy of the
data in browser state. Your database stays the single source of truth.

---

## The screens

### Auth (`app/(auth)/`)
`(auth)` in parentheses is a **route group**: it shares a layout without adding
`/auth` to the URL. The route is still `/login`. The split panel with the
product's thesis lives here and nowhere else, because the signed-in app doesn't
need a sales pitch.

### Resident — my complaints (`/complaints`)
Server component. Cards, newest first, each showing status, category, date, and
— if the complaint has aged past the threshold — a hazard-striped left edge and
an "Overdue · 9d" chip. The overdue state is computed at render time from
`createdAt` and the current threshold.

### Resident — raise a complaint (`/complaints/new`)
`ComplaintForm` is a client component (it holds form state). `PhotoUpload`
handles the three-step upload: ask our server for a signature → POST the file
directly to Cloudinary → keep the returned URL. The image bytes never touch our
server. On success the form redirects to the new complaint's detail page.

Note what the form does with failure: a specific message in place
("Keep the photo under 8 MB"), not a generic toast.

### Complaint detail (`/complaints/[id]`) — the signature screen
Two columns: the complaint on the left, the **history timeline** on the right.
The timeline is a works-ticket strip — a vertical rule, one dot per event,
monospaced timestamps, and notes set off with a hi-vis rule. Monospace because
these are *records*, not prose.

Admins additionally see `AdminActions`. When status is `RESOLVED`, that
component renders an explanation instead of a form — the UI reflects the server
rule rather than duplicating it.

### Admin — complaint queue (`/admin`)
Server component. Filters live **in the URL**, not React state
(`/admin?status=OPEN&priority=HIGH`). Two payoffs: the admin can bookmark and
share a filtered view, and changing a filter re-runs the server query rather
than filtering an array in the browser. `AdminFilters` is a thin client
component that only rewrites the query string.

Ordering is overdue → priority → oldest, so the top of the list is always the
thing that most needs attention. Overdue rows carry the hazard edge and a
tinted background: you can see the state of the society without reading a word.

### Admin — analytics (`/admin/analytics`)
Four metric cards, a status donut, a category bar chart. Recharts renders in the
browser, so `stats-charts.tsx` is `"use client"` — but the *counting* already
happened in Postgres via `groupBy`. The client component only draws what it's
handed.

### Notice board (`/notices`)
Shared by both roles; the composer only renders for admins. Pinned notices get
the hi-vis wash and a "Pinned" tag. The important checkbox states its
consequence in plain words — "emails every resident straight away" — because a
control that triggers a hundred emails should say so before it's clicked.

### Admin — settings (`/admin/settings`)
One number: the overdue threshold. The copy explains why the change is instant
("calculated when a page loads rather than stored"), which is the derived-state
decision from Stage 1 surfacing as a user-visible benefit.

---

## The design system, briefly

The visual language is **works order** — borrowed from maintenance itself.

- **Hi-vis yellow (`#F2C230`) is never decorative.** It marks overdue items and
  primary actions. Because it's rationed, it reads as "attention" rather than
  "brand colour".
- **Ink `#16181D` on cool paper `#F1F2F4`.** Institutional, not corporate.
- **Archivo** for headings (signage), **IBM Plex Sans** for body,
  **IBM Plex Mono** for anything that is a record — reference numbers,
  timestamps, status chips.
- **The hazard stripe** (`.hazard-edge`) on overdue rows is the one bold move.
  Everything else stays quiet so it lands.

Quality floor, unannounced: responsive to mobile, visible keyboard focus rings,
`prefers-reduced-motion` respected, semantic `<ol>` for the timeline.

Components live in `components/ui/` (button, field, card) with the same API
shape shadcn/ui uses, hand-rolled so there's no CLI step and nothing hidden.
Swapping in real shadcn later is a drop-in.
