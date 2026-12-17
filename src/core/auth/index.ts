import { nextCookies } from "better-auth/next-js";
import { getDb } from "../db/client.ts";
import { parseSecretsKey } from "../crypto/secrets.ts";
import { generalVars } from "../email/general-vars.ts";
import { composeMagicLinkEmail } from "../email/send.ts";
import { loadTemplate } from "../email/templates.ts";
import { resolveMailer } from "../email/settings.ts";
import { getPlatformTenantId } from "../tenancy/platform.ts";
import { type Auth, createAuth, MAGIC_LINK_MINUTES } from "./auth.ts";

let instance: Auth | undefined;

const requireEnv = (name: string): string => {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set (see .env.example)`);
  return v;
};

/** Lazy, so building the app never needs a database or secrets. */
export const getAuth = (): Auth => {
  instance ??= createAuth({
    db: getDb(),
    secret: requireEnv("BETTER_AUTH_SECRET"),
    baseURL: requireEnv("BETTER_AUTH_URL"),
    trustedOrigins: (process.env.TRUSTED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean),
    plugins: [nextCookies()],
    sendMagicLink: async ({ email, url }) => {
      const db = getDb();
      const mailer = await resolveMailer(db, await getPlatformTenantId(db), parseSecretsKey(process.env.SECRETS_KEY));
      if (!mailer) throw new Error("Email sending is not set up (admin: SMTP and sender, or SMTP_HOST).");
      const tenantId = await getPlatformTenantId(db);
      const template = tenantId ? await loadTemplate(db, tenantId, "magic_link", parseSecretsKey(process.env.SECRETS_KEY)) : undefined;
      const general = template && tenantId ? await generalVars(db, tenantId, { email, baseUrl: requireEnv("BETTER_AUTH_URL") }) : undefined;
      await mailer.send(composeMagicLinkEmail({ to: email, url, minutes: MAGIC_LINK_MINUTES, template, general }));
    },
  });
  return instance;
};
