import { headers } from "next/headers";
import { getAuth } from "../../core/auth/index.ts";
import { getRequestTenant } from "../../core/auth/request-context.ts";
import { getDb } from "../../core/db/client.ts";
import { recordPendingOptin } from "../../core/email/optins.ts";
import { hitRateLimit } from "../../core/ratelimit/limit.ts";
import { parseSecretsKey } from "../../core/crypto/secrets.ts";
import { getLimits } from "../../core/settings/limits.ts";
import { getLegalSettings } from "../../core/settings/platform-settings.ts";
import { freeFlowCallback } from "../../core/auth/magic-flow.ts";
import type { MagicState } from "./signup-action.ts";

const SAFE_NEXT = /^\/(?!\/)[A-Za-z0-9/_\-?=&.%]*$/;

/**
 * Checks the address, applies the rate limits, then emails a one-use sign-in link. `beforeSend` runs after the limits pass and
 * before the email goes (the wizard saves its answers there). A new address gets an account when the link is clicked; a ticked
 * marketing switch is stored as pending and confirmed by the same click. The answer is the same whether or not the address has an account.
 */
export const sendSignInLink = async (args: {
  email: string;
  name: string;
  next: string;
  optin: boolean;
  /** The mailing list the form names (empty: the default list). Used only when the person ticked the marketing switch. */
  listId?: string;
  beforeSend?: (ctx: { tenantId: string; email: string }) => Promise<void>;
  /** Set for the free backdrop flow: the link is emailed with the "Free backdrop link" text and lives 24 hours. */
  freeBackdrop?: { brandName: string };
}): Promise<MagicState> => {
  const { tenant } = await getRequestTenant();
  const h = await headers();
  const email = args.email.trim().toLowerCase();
  const name = args.name.trim().slice(0, 100) || email.split("@")[0] || "Customer";
  const next = SAFE_NEXT.test(args.next) ? args.next : "/app/backscreen/create";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 191) return { error: "Enter a valid email address." };

  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || "local";
  const db = getDb();
  const limits = await getLimits(db, tenant.id, parseSecretsKey(process.env.SECRETS_KEY));
  const byEmail = await hitRateLimit(db, tenant.id, `magic:e:${email}`, limits.signupPerEmailPerHour, 3_600_000);
  if (byEmail.limited || (await hitRateLimit(db, tenant.id, `magic:i:${ip}`, limits.signupPerIpPerHour, 3_600_000)).limited) return { error: "Too many requests. Please try again later." };

  await args.beforeSend?.({ tenantId: tenant.id, email });
  if (args.optin) await recordPendingOptin(db, tenant.id, { email, consentText: (await getLegalSettings(db, tenant.id)).consentText, source: "signup", listIds: args.listId ? [args.listId] : [] });
  try {
    await getAuth().api.signInMagicLink({ body: { email, name, callbackURL: args.freeBackdrop ? freeFlowCallback(next, { brandName: args.freeBackdrop.brandName, name }) : `/welcome?next=${encodeURIComponent(next)}` }, headers: h });
  } catch (e) {
    console.error("magic link failed", e instanceof Error ? e.message : e);
    return { error: "We could not send the email right now. Please try again in a moment." };
  }
  return { sentTo: email };
};
