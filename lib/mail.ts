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
  /** A sign-in code, shown large instead of a button. */
  code?: string;
  buttonText?: string;
  url?: string;
  footer?: string;
  /** Absolute URL of the logo; filled in by sendEmail when the app URL is known. */
  logoUrl?: string;
}

function el(tag: string, style: string, inner: string, attrs = "") {
  return "<" + tag + attrs + ' style="' + style + '">' + inner + "</" + tag + ">";
}

function row(style: string, inner: string) {
  return "<tr>" + el("td", style, inner) + "</tr>";
}

export function renderEmail({ heading, lines, code, buttonText, url, footer, logoUrl }: EmailContent) {
  const foot = footer ?? "Turn off reminders in Setup.";
  const items = lines
    .map((l) => row("padding:10px 0;border-bottom:1px solid #eaecf0;font-size:15px;line-height:22px;color:#101828", escapeHtml(l)))
    .join("");
  const button =
    buttonText && url
      ? el(
          "a",
          "display:inline-block;background:#3b5bfd;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:12px",
          escapeHtml(buttonText),
          ' href="' + escapeHtml(url) + '"',
        )
      : "";
  const codeBox = code
    ? el("div", "display:inline-block;background:#f6f7f9;border-radius:12px;padding:14px 20px;font-size:32px;font-weight:800;letter-spacing:8px;color:#101828;font-family:'Plus Jakarta Sans',Arial,sans-serif", escapeHtml(code))
    : "";
  const logo = logoUrl
    ? '<img src="' + escapeHtml(logoUrl) + '" width="40" height="40" alt="" style="display:block;border-radius:10px;margin-bottom:8px">'
    : "";
  const card =
    row("font-size:13px;font-weight:700;color:#667085;padding-bottom:8px", logo + "NairaWise") +
    row("font-size:20px;font-weight:800;color:#101828;padding-bottom:12px", escapeHtml(heading)) +
    items +
    (codeBox ? row("padding-top:20px", codeBox) : "") +
    (button ? row("padding-top:20px", button) : "") +
    row("padding-top:20px;font-size:12px;color:#667085", escapeHtml(foot));
  const inner = el("table", "max-width:480px;background:#ffffff;border-radius:20px;padding:24px", card, ' role="presentation" width="100%" cellpadding="0" cellspacing="0"');
  const outer = el("table", "background:#f2f4f7;padding:24px 12px", "<tr>" + el("td", "", inner, ' align="center"') + "</tr>", ' role="presentation" width="100%" cellpadding="0" cellspacing="0"');
  const html =
    "<!doctype html><html>" + el("body", "margin:0;padding:0;background:#f2f4f7;font-family:'Plus Jakarta Sans',Arial,sans-serif", outer) + "</html>";
  const text = [
    heading,
    "",
    ...lines.map((l) => "- " + l),
    "",
    ...(code ? ["Your code: " + code, ""] : []),
    ...(buttonText && url ? [buttonText + ": " + url, ""] : []),
    foot,
    "",
  ].join("\n");
  return { html, text };
}

export async function sendEmail(to: string, content: EmailContent, smtpOverride?: SmtpSettings) {
  const settings = await getSettings();
  const smtp = smtpOverride ?? settings.smtp;
  if (!smtp) throw new Error("Email is not set up yet");
  const base = settings.appUrl?.replace(/\/$/, "");
  const logoUrl = content.logoUrl ?? (base?.startsWith("https://") ? base + "/icons/icon-192.png" : undefined);
  const { html, text } = renderEmail({ ...content, logoUrl });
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
