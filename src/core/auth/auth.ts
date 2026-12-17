import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin, magicLink, twoFactor } from "better-auth/plugins";
import { and, eq, gt, like, lt } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import * as schema from "../db/schema.ts";

export type AuthOptions = {
  db: MySql2Database<Record<string, unknown>>;
  secret: string;
  baseURL: string;
  /** Extra origins allowed to call the auth API (custom tenant domains). */
  trustedOrigins?: string[];
  plugins?: Parameters<typeof betterAuth>[0]["plugins"];
  /** Emails a sign-in link. Without it, magic-link sign-in is not offered. */
  sendMagicLink?: (args: { email: string; url: string }) => Promise<void>;
};

const MAGIC_LINK_MINUTES = 15;
export { MAGIC_LINK_MINUTES };

/**
 * Gives the sign-in link that was just made for this address a longer life. Better Auth sets one life for every link, so the free backdrop link
 * (which also downloads the sample) is extended here, right after it is created and before it is emailed. Only links created in the last
 * minutes are touched, and ordinary sign-in links keep their short life.
 */
export const extendMagicLinkLife = async (db: MySql2Database<Record<string, unknown>>, email: string, hours: number): Promise<void> => {
  const now = Date.now();
  await db
    .update(schema.verification)
    .set({ expiresAt: new Date(now + hours * 3_600_000) })
    .where(and(like(schema.verification.value, likePattern(email)), gt(schema.verification.expiresAt, new Date(now)), lt(schema.verification.expiresAt, new Date(now + (MAGIC_LINK_MINUTES + 2) * 60_000))));
};

/** The LIKE pattern that finds a link's saved value for one address, with the LIKE characters of the address escaped. */
export const likePattern = (email: string): string => `%"email":${JSON.stringify(email.toLowerCase()).replace(/[\\%_]/g, "\\$&")}%`;

/**
 * Better Auth set-up. Roles: "admin" is the Master (god mode); everyone else is "user" and gets
 * their tenant role from the tenant_users table. Passwords need 12+ characters.
 * The Next.js cookie plugin is added by the caller (src/core/auth/index.ts) because it only works inside Next.
 */
export const createAuth = (opts: AuthOptions) =>
  betterAuth({
    appName: "WaallooW",
    secret: opts.secret,
    baseURL: opts.baseURL,
    trustedOrigins: opts.trustedOrigins,
    database: drizzleAdapter(opts.db, { provider: "mysql", schema }),
    emailAndPassword: { enabled: true, minPasswordLength: 12, maxPasswordLength: 128 },
    session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
    plugins: [
      admin({ adminRoles: ["admin"] }),
      twoFactor({ issuer: "WaallooW" }),
      ...(opts.sendMagicLink
        ? [
            magicLink({
              expiresIn: MAGIC_LINK_MINUTES * 60,
              allowedAttempts: 1,
              storeToken: "hashed",
              sendMagicLink: async ({ email, url }) => {
                // Admin and 2FA accounts sign in with password and a code only, so a link can never bypass the second step.
                const [u] = await opts.db.select({ role: schema.user.role, tf: schema.user.twoFactorEnabled, banned: schema.user.banned }).from(schema.user).where(eq(schema.user.email, email.toLowerCase())).limit(1);
                if (u && (u.role === "admin" || u.tf || u.banned)) return;
                await opts.sendMagicLink?.({ email, url });
              },
            }),
          ]
        : []),
      ...(opts.plugins ?? []),
    ],
  });

export type Auth = ReturnType<typeof createAuth>;
