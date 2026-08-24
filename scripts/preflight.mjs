#!/usr/bin/env node
/**
 * Preflight: check .env before you waste a deploy.
 *
 * Catches the four failures that account for most first-time deployments going
 * wrong, and tells you the exact fix rather than a cryptic stack trace.
 *
 *   node scripts/preflight.mjs
 *
 * Zero dependencies on purpose — this must run before `npm install` finishes.
 */

import { readFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

const RED = "\x1b[31m", GREEN = "\x1b[32m", YELLOW = "\x1b[33m", DIM = "\x1b[2m", OFF = "\x1b[0m";
const problems = [];
const warnings = [];

const fail = (what, why, fix) => problems.push({ what, why, fix });
const warn = (what, why, fix) => warnings.push({ what, why, fix });

// --- load .env (or use the real environment, e.g. on CI) -------------------
let env = { ...process.env };
if (existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
} else {
  fail(".env", "No .env file found.", "cp .env.example .env, then fill it in.");
}

const placeholder = (v) =>
  !v || /replace-me|your-|xxxx|another-long-random|PASSWORD/i.test(v);

// --- 1. Database URLs ------------------------------------------------------
const db = env.DATABASE_URL;
const direct = env.DIRECT_URL;

if (placeholder(db)) {
  fail("DATABASE_URL", "Missing or still the example value.",
    "Supabase -> Project Settings -> Database -> Connection string (Transaction, port 6543).");
} else {
  if (!db.startsWith("postgres")) fail("DATABASE_URL", "Doesn't look like a Postgres URL.", "It must start with postgresql://");
  if (db.includes(":5432") && db.includes("pooler"))
    fail("DATABASE_URL", "Points at port 5432 (direct) but the app needs the pooler.",
      "Use the port 6543 connection string here. 5432 belongs in DIRECT_URL.");
  if (db.includes("6543") && !db.includes("pgbouncer=true"))
    fail("DATABASE_URL", "Uses the pooler but is missing the pgbouncer flag.",
      "Append ?pgbouncer=true&connection_limit=1 — without it Prisma throws \"prepared statement s0 already exists\".");
  // unencoded special characters in the password
  // greedy up to the LAST @, so a password containing @ is caught rather than truncated
  const pw = db.match(/postgresql:\/\/[^:]+:(.*)@/)?.[1] ?? "";
  if (/[@#/?\[\]]/.test(pw))
    fail("DATABASE_URL", "The password contains a character that breaks URL parsing.",
      "URL-encode it (@ becomes %40), or reset the Supabase password to letters and numbers only.");
}

if (placeholder(direct)) {
  fail("DIRECT_URL", "Missing or still the example value.",
    "Same connection string, but the Session one on port 5432. prisma migrate needs it.");
} else if (direct.includes("6543")) {
  fail("DIRECT_URL", "Points at the pooler (6543).",
    "Migrations need a real session — use port 5432 here.");
}

// --- 2. JWT secret ---------------------------------------------------------
const secret = env.JWT_SECRET;
if (placeholder(secret)) {
  fail("JWT_SECRET", "Missing or still the example value.",
    "Generate one: openssl rand -base64 32");
} else if (secret.length < 32) {
  fail("JWT_SECRET", `Only ${secret.length} characters — too short to be safe.`,
    "Use at least 32: openssl rand -base64 32");
}

// --- 3. Cloudinary ---------------------------------------------------------
const cloud = env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
const key = env.CLOUDINARY_API_KEY;
const cSecret = env.CLOUDINARY_API_SECRET;

if (env.NEXT_PUBLIC_CLOUDINARY_API_SECRET)
  fail("NEXT_PUBLIC_CLOUDINARY_API_SECRET", "Your Cloudinary secret has a NEXT_PUBLIC_ prefix.",
    "Rename it to CLOUDINARY_API_SECRET. NEXT_PUBLIC_ ships the value to every browser — rotate this key in Cloudinary now.");

if ([cloud, key, cSecret].every(placeholder))
  warn("Cloudinary", "Not configured — photo uploads will show \"uploads aren't set up\".",
    "Fine for now. Everything else works. See docs/06-deployment.md Step 2.");
else if ([cloud, key, cSecret].some(placeholder))
  fail("Cloudinary", "Partially configured — some keys are set and some aren't.",
    "Set all three: NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET.");

// --- 4. Email --------------------------------------------------------------
if (placeholder(env.RESEND_API_KEY))
  warn("Resend", "No API key — emails will print to your terminal instead of sending.",
    "Deliberate default. Add RESEND_API_KEY when you want real delivery.");
else if (!env.RESEND_API_KEY.startsWith("re_"))
  fail("RESEND_API_KEY", "Doesn't start with re_.", "Copy the key again from resend.com -> API Keys.");
else if ((env.RESEND_FROM ?? "").includes("onboarding@resend.dev"))
  warn("RESEND_FROM", "Using Resend's shared sender.",
    "Delivery is limited to your own signup address until you verify a domain. Fine for testing.");

// --- 5. App URL and cron secret -------------------------------------------
const appUrl = env.NEXT_PUBLIC_APP_URL ?? "";
if (!appUrl) fail("NEXT_PUBLIC_APP_URL", "Missing.", "http://localhost:3000 locally; your real URL in production.");
else if (process.env.VERCEL && appUrl.includes("localhost"))
  fail("NEXT_PUBLIC_APP_URL", "Still localhost in a deployed environment.",
    "Set it to your live URL, then redeploy — email links point here.");

if (placeholder(env.CRON_SECRET))
  warn("CRON_SECRET", "Not set — the overdue job endpoint is unauthenticated.",
    "Anyone who finds the URL could email every resident. Generate one: openssl rand -base64 32");

// --- report ----------------------------------------------------------------
console.log("");
for (const p of problems)
  console.log(`${RED}✗${OFF} ${p.what} — ${p.why}\n  ${DIM}Fix: ${p.fix}${OFF}\n`);
for (const w of warnings)
  console.log(`${YELLOW}!${OFF} ${w.what} — ${w.why}\n  ${DIM}${w.fix}${OFF}\n`);

if (problems.length) {
  console.log(`${RED}${problems.length} problem${problems.length > 1 ? "s" : ""} to fix before this will run.${OFF}\n`);
  process.exit(1);
}

// --- 6. can we actually reach the database? --------------------------------
console.log(`${DIM}Checking the database connection…${OFF}`);
try {
  execSync("npx prisma migrate status", { stdio: "pipe", env: { ...process.env, ...env } });
  console.log(`${GREEN}✓${OFF} Database reachable and migrations are applied.\n`);
} catch (e) {
  const out = `${e.stdout ?? ""}${e.stderr ?? ""}`;
  if (out.includes("not yet been applied") || out.includes("following migration")) {
    console.log(`${YELLOW}!${OFF} Database reachable, but migrations haven't run.\n  ${DIM}Run: npx prisma migrate dev --name init${OFF}\n`);
  } else if (out.includes("P1001") || out.includes("Can't reach")) {
    console.log(`${RED}✗${OFF} Can't reach the database.\n  ${DIM}Check the host and password in DATABASE_URL. If the Supabase project is paused, open its dashboard to wake it.${OFF}\n`);
    process.exit(1);
  } else {
    console.log(`${YELLOW}!${OFF} Couldn't verify the database.\n${DIM}${out.trim().slice(0, 500)}${OFF}\n`);
  }
}

console.log(`${GREEN}Preflight passed.${OFF} ${DIM}Next: npm run dev${OFF}\n`);
