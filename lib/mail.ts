import nodemailer, { type Transporter } from "nodemailer";
import { getSettings, type SmtpSettings } from "@/lib/settings";

let transport: { sig: string; t: Transporter } | undefined;

export function transportFor(smtp: SmtpSettings): Transporter {
  const sig = `${smtp.host}|${smtp.port}|${smtp.user}|${smtp.pass}`;
  if (transport?.sig === sig) return transport.t;
  const t = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.port === 465,
    auth: { user: smtp.user, pass: smtp.pass },
  });
  transport = { sig, t };
  return t;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export interface EmailContent {
  subject: string;
  heading: string;
  lines: string[];
  buttonText: string;
  url: string;
  footer?: string;
}

export function renderEmail({ heading, lines, buttonText, url, footer }: EmailContent) {
  const foot = footer ?? "Turn off reminders in Setup.";
  const items = lines
    .map(
      (l) =>
        `<tr><td style="padding:10px 0;border-bottom:1px solid #eaecf0;font-size:15px;line-height:22px;color:#101828">${escapeHtml(l)}</td></tr>`,
    )
    .join("");
  const html = `<!doctype html><html><body style="margin:0;padding:0;background:#f2f4f7;font-family:'Plus Jakarta Sans',Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f4f7;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:20px;padding:24px">
<tr><td style="font-size:13px;font-weight:700;color:#667085;padding-bottom:8px">NairaWise</td></tr>
<tr><td style="font-size:20px;font-weight:800;color:#101828;padding-bottom:12px">${escapeHtml(heading)}</td></tr>
${items}
<tr><td style="padding-top:20px"><a href="${escapeHtml(url)}" style="display:inline-block;background:#3b5bfd;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:12px">${escapeHtml(buttonText)}</a></td></tr>
<tr><td style="padding-top:20px;font-size:12px;color:#667085">${escapeHtml(foot)}</td></tr>
</table></td></tr></table></body></html>`;
  const text = `${heading}\n\n${lines.map((l) => `- ${l}`).join("\n")}\n\n${buttonText}: ${url}\n\n${foot}\n`;
  return { html, text };
}

export async function sendEmail(to: string, content: EmailContent, smtpOverride?: SmtpSettings) {
  const smtp = smtpOverride ?? (await getSettings()).smtp;
  if (!smtp) throw new Error("Email is not set up yet");
  const { html, text } = renderEmail(content);
  const result = await transportFor(smtp).sendMail({
    to,
    from: smtp.from,
    subject: content.subject,
    html,
    text,
  });
  const failed = [...(result.rejected ?? []), ...(result.pending ?? [])].filter(Boolean);
  if (failed.length) throw new Error("Email could not be sent");
}
