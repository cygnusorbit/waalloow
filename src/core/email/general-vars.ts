import { eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { user } from "../db/schema.ts";
import { getGeneralSettings } from "../settings/platform-settings.ts";

type Db = MySql2Database<Record<string, unknown>>;

/** The values for the general tags (general-tags.ts) of one email to one address. */
export const generalVars = async (db: Db, tenantId: string, args: { email: string; baseUrl: string }): Promise<Record<string, string>> => {
  const [[person], general] = await Promise.all([db.select({ name: user.name }).from(user).where(eq(user.email, args.email)).limit(1), getGeneralSettings(db, tenantId)]);
  const fallback = args.email.split("@")[0] ?? "";
  const name = (person?.name ?? "").trim() || fallback;
  const today = new Date().toISOString().slice(0, 10);
  return {
    userName: name,
    userFirstName: name.split(/\s+/)[0] ?? name,
    userEmail: args.email,
    siteName: general.businessName,
    siteUrl: args.baseUrl,
    supportEmail: general.contactEmail,
    today,
    year: today.slice(0, 4),
  };
};
