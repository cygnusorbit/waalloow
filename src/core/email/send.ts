import nodemailer, { type Transporter } from "nodemailer";
import { renderTemplate, type Template } from "./templates.ts";

export type SmtpConfig = { host: string; port: number; secure?: boolean; user?: string; pass?: string; from: string };

export type Mail = { to: string; subject: string; text: string; html: string; headers?: Record<string, string> };

export type Mailer = { send(mail: Mail): Promise<void> };

/** SMTP settings from the environment (platform default). Per-tenant settings come from tenant_config "email". */
export const smtpFromEnv = (env: Record<string, string | undefined> = process.env): SmtpConfig | null => {
  if (!env.SMTP_HOST) return null;
  return {
    host: env.SMTP_HOST,
    port: Number(env.SMTP_PORT ?? 587),
    secure: env.SMTP_SECURE === "true",
    user: env.SMTP_USER || undefined,
    pass: env.SMTP_PASS || undefined,
    from: env.EMAIL_FROM ?? "WaallooW <no-reply@localhost>",
  };
};

export const createMailer = (cfg: SmtpConfig): Mailer => {
  const transport: Transporter = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure ?? false,
    auth: cfg.user ? { user: cfg.user, pass: cfg.pass } : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  return {
    async send(mail) {
      await transport.sendMail({ from: cfg.from, to: mail.to, subject: mail.subject, text: mail.text, html: mail.html, headers: mail.headers });
    },
  };
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

/** Customer receives this once their backdrop is paid. Only a link to the signed-in page: no file attached. */
export const composeDeliveryEmail = (args: { to: string; brandName: string; projectUrl: string; template?: Template; general?: Record<string, string> }): Mail =>
  args.template ? renderTemplate(args.template, { ...args.general, link: args.projectUrl, brandName: args.brandName }, args.to) : {
  to: args.to,
  subject: `Your ${args.brandName} backdrop is ready`,
  text: `Your backdrop for ${args.brandName} is ready.\n\nSign in and download it here:\n${args.projectUrl}\n`,
  html: `<p>Your backdrop for <strong>${esc(args.brandName)}</strong> is ready.</p><p><a href="${esc(args.projectUrl)}">Sign in and download it</a></p>`,
};

/** The sign-in / sign-up link. One use, short life. */
export const composeMagicLinkEmail = (args: { to: string; url: string; minutes: number; template?: Template; general?: Record<string, string> }): Mail =>
  args.template ? renderTemplate(args.template, { ...args.general, link: args.url, minutes: String(args.minutes) }, args.to) : {
  to: args.to,
  subject: "Your sign-in link",
  text: `Use this link to sign in. It works once and expires in ${args.minutes} minutes.\n\n${args.url}\n\nIf you did not ask for it, you can ignore this email.\n`,
  html: `<p>Use this link to sign in. It works once and expires in ${args.minutes} minutes.</p><p><a href="${esc(args.url)}">Sign in</a></p><p style="color:#666">If you did not ask for it, you can ignore this email.</p>`,
};

/** The link of the free backdrop flow: downloads the sample and confirms the email address. One use, one day. */
export const composeFreeBackdropEmail = (args: { to: string; url: string; brandName: string; name: string; hours: number; template?: Template; general?: Record<string, string> }): Mail =>
  args.template ? renderTemplate(args.template, { ...args.general, link: args.url, brandName: args.brandName, name: args.name, hours: String(args.hours) }, args.to) : {
  to: args.to,
  subject: `Your ${args.brandName} backdrop is ready`,
  text: `Hi ${args.name},\n\nYour backdrop for ${args.brandName} is ready. Open this link to download it and confirm your email address:\n\n${args.url}\n\nThe link works once and expires in ${args.hours} hours. If you did not ask for it, you can ignore this email.\n`,
  html: `<p>Hi ${esc(args.name)},</p><p>Your backdrop for <strong>${esc(args.brandName)}</strong> is ready.</p><p><a href="${esc(args.url)}">Download it and confirm your email address</a></p><p style="color:#666">The link works once and expires in ${args.hours} hours. If you did not ask for it, you can ignore this email.</p>`,
};

/**
 * Marketing mail must carry a working unsubscribe: a visible link plus the List-Unsubscribe headers that
 * mail apps show as a one-click button. Transactional mail (receipts, sign-in links) does not use this.
 */
export const withUnsubscribe = (mail: Mail, unsubscribeUrl: string): Mail => ({
  ...mail,
  text: `${mail.text}\n--\nUnsubscribe: ${unsubscribeUrl}\n`,
  html: `${mail.html}<p style="color:#666;font-size:12px"><a href="${esc(unsubscribeUrl)}">Unsubscribe</a></p>`,
  headers: { ...mail.headers, "List-Unsubscribe": `<${unsubscribeUrl}>` },
});
