import type { MySql2Database } from "drizzle-orm/mysql2";
import { getBlockedEmailDomains } from "../../core/email/blocked-domains.ts";
import { checkEmail } from "../../core/email/email-check.ts";

type Db = MySql2Database<Record<string, unknown>>;

export type Vetted = { email: string; error?: undefined; suggestion?: undefined } | { email?: undefined; error: string; suggestion?: string };

/**
 * The email check before anything is saved: format, a mail server for the domain, the Master's blocked domains, and a "Did you mean" hint
 * for common typos. The hint is shown once; the person sends the same address again (keep) to use what they typed.
 */
export const vetEmail = async (db: Db, tenantId: string, secretsKey: Buffer, raw: string, keep: boolean): Promise<Vetted> => {
  const blocked = (await getBlockedEmailDomains(db, tenantId, secretsKey)).domains;
  const r = await checkEmail(raw, { blocked });
  if (!r.ok) return { error: r.error };
  if (r.suggestion && !keep) return { error: `Did you mean ${r.suggestion}?`, suggestion: r.suggestion };
  return { email: r.email };
};
