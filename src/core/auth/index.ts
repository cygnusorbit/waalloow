import { nextCookies } from "better-auth/next-js";
import { getDb } from "../db/client.ts";
import { composeMagicLinkEmail, createMailer, smtpFromEnv } from "../email/send.ts";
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
      const smtp = smtpFromEnv();
      if (!smtp) throw new Error("Email sending is not set up (SMTP_HOST).");
      await createMailer(smtp).send(composeMagicLinkEmail({ to: email, url, minutes: MAGIC_LINK_MINUTES }));
    },
  });
  return instance;
};
