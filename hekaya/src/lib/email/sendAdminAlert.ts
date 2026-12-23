import "server-only";
import { resend, FROM, ADMIN_ALERT } from "./resend";
import { esc } from "./escape";

/** A short email to the shop owner with a link into the admin. Every line is escaped here. */
export async function sendAdminAlert(alert: {
  subject: string;
  title: string;
  lines: string[];
  link: string;
  linkLabel: string;
  /** Resend drops a repeat of the same key within 24 hours. */
  idempotencyKey: string;
}): Promise<boolean> {
  if (!resend || !ADMIN_ALERT) return false;
  try {
    const { error } = await resend.emails.send({
      from: FROM, to: ADMIN_ALERT,
      subject: alert.subject.replace(/[\r\n]/g, " "),
      html: `<div dir="rtl" style="font-family:Arial,sans-serif;line-height:1.9;color:#30271f"><h1>${esc(alert.title)}</h1>${alert.lines.map((line) => `<p style="white-space:pre-wrap">${esc(line)}</p>`).join("")}<a href="${esc(alert.link)}">${esc(alert.linkLabel)}</a></div>`,
    }, { idempotencyKey: alert.idempotencyKey });
    return !error;
  } catch { return false; }
}

/** The shop's address for links in emails. */
export const siteUrl = (req: Request) => (process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin).replace(/\/$/, "");
