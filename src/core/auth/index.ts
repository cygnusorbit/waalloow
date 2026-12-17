import { nextCookies } from "better-auth/next-js";
import { getDb } from "../db/client.ts";
import { parseSecretsKey } from "../crypto/secrets.ts";
import { generalVars } from "../email/general-vars.ts";
import { composeFreeBackdropEmail, composeMagicLinkEmail } from "../email/send.ts";
import { loadTemplate } from "../email/templates.ts";
import { resolveMailer } from "../email/settings.ts";
import { getPlatformTenantId } from "../tenancy/platform.ts";
import { type Auth, createAuth, extendMagicLinkLife, MAGIC_LINK_MINUTES } from "./auth.ts";
import { FREE_FLOW_HOURS, readFreeFlow } from "./magic-flow.ts";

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
      const key = parseSecretsKey(process.env.SECRETS_KEY);
      const free = readFreeFlow(url);
      if (free) {
        // The free backdrop link also downloads the sample, so it lives a day instead of minutes (the saved answers wait 24 hours too).
        await extendMagicLinkLife(db, email, FREE_FLOW_HOURS);
        const freeTemplate = tenantId ? await loadTemplate(db, tenantId, "free_backdrop", key) : undefined;
        const freeGeneral = freeTemplate && tenantId ? await generalVars(db, tenantId, { email, baseUrl: requireEnv("BETTER_AUTH_URL") }) : undefined;
        await mailer.send(composeFreeBackdropEmail({ to: email, url, brandName: free.brandName || free.name || "Backdrop", name: free.name || email.split("@")[0] || "there", hours: FREE_FLOW_HOURS, template: freeTemplate, general: freeGeneral }));
        return;
      }
      const template = tenantId ? await loadTemplate(db, tenantId, "magic_link", key) : undefined;
      const general = template && tenantId ? await generalVars(db, tenantId, { email, baseUrl: requireEnv("BETTER_AUTH_URL") }) : undefined;
      await mailer.send(composeMagicLinkEmail({ to: email, url, minutes: MAGIC_LINK_MINUTES, template, general }));
    },
  });
  return instance;
};
