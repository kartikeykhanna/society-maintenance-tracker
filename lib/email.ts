import { Resend } from "resend";

// ---------------------------------------------------------------------------
// EMAIL IS A SIDE EFFECT, NOT PART OF THE TRANSACTION.
//
// If Resend is down, a resident's status update must still save. So every send
// is wrapped in try/catch and failures are logged, never thrown. The database
// write is the promise we keep; the email is a courtesy on top of it.
//
// With no RESEND_API_KEY set, we print the email to the terminal instead. That
// means you can develop the whole notification flow without signing up first.
// ---------------------------------------------------------------------------

const apiKey = process.env.RESEND_API_KEY;
const resend = apiKey ? new Resend(apiKey) : null;
const FROM = process.env.RESEND_FROM ?? "Society Desk <onboarding@resend.dev>";
const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

type Mail = { to: string; subject: string; html: string };

async function send({ to, subject, html }: Mail) {
  if (!resend) {
    console.log(`\n[email:dev] To: ${to}\n[email:dev] Subject: ${subject}\n`);
    return;
  }
  try {
    await resend.emails.send({ from: FROM, to, subject, html });
  } catch (err) {
    console.error("[email] send failed", err);
  }
}

const shell = (heading: string, body: string, cta?: { href: string; label: string }) => `
  <div style="font-family:ui-sans-serif,system-ui,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#16181D">
    <p style="font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#6B7280;margin:0 0 16px">Society Maintenance Desk</p>
    <h1 style="font-size:20px;margin:0 0 12px">${heading}</h1>
    <div style="font-size:15px;line-height:1.6;color:#3F4450">${body}</div>
    ${
      cta
        ? `<p style="margin:24px 0 0"><a href="${cta.href}" style="background:#16181D;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;font-size:14px">${cta.label}</a></p>`
        : ""
    }
    <p style="margin-top:28px;font-size:12px;color:#9AA0AA">You are receiving this because you are registered with your society's maintenance desk.</p>
  </div>`;

const STATUS_TEXT: Record<string, string> = {
  OPEN: "Open",
  IN_PROGRESS: "In progress",
  RESOLVED: "Resolved",
};

export function sendStatusChangeEmail(args: {
  to: string;
  residentName: string;
  complaintId: string;
  title: string;
  from: string;
  to_: string;
  note?: string | null;
}) {
  const body = `
    <p>Hello ${args.residentName},</p>
    <p>Your complaint <strong>"${args.title}"</strong> moved from
       <strong>${STATUS_TEXT[args.from] ?? args.from}</strong> to
       <strong>${STATUS_TEXT[args.to_] ?? args.to_}</strong>.</p>
    ${args.note ? `<p style="border-left:3px solid #F2C230;padding-left:12px;margin:16px 0">${args.note}</p>` : ""}`;
  return send({
    to: args.to,
    subject: `Your complaint is now ${STATUS_TEXT[args.to_] ?? args.to_}`,
    html: shell("Status updated", body, {
      href: `${APP_URL}/complaints/${args.complaintId}`,
      label: "View the full history",
    }),
  });
}

export function sendImportantNoticeEmail(args: {
  to: string;
  title: string;
  body: string;
}) {
  const body = `<p>${args.body.replace(/\n/g, "<br/>")}</p>`;
  return send({
    to: args.to,
    subject: `Important notice: ${args.title}`,
    html: shell(args.title, body, { href: `${APP_URL}/notices`, label: "Open the notice board" }),
  });
}

export function sendOverdueEmail(args: {
  to: string;
  residentName: string;
  title: string;
  complaintId: string;
  days: number;
}) {
  const body = `
    <p>Hello ${args.residentName},</p>
    <p>Your complaint <strong>"${args.title}"</strong> has been open for ${args.days} days and has been flagged for the committee's attention.</p>`;
  return send({
    to: args.to,
    subject: "Your complaint has been flagged as overdue",
    html: shell("Flagged as overdue", body, {
      href: `${APP_URL}/complaints/${args.complaintId}`,
      label: "View the complaint",
    }),
  });
}
