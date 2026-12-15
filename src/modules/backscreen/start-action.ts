"use server";
import { headers } from "next/headers";
import { getRequestTenant } from "../../core/auth/request-context.ts";
import { getDb } from "../../core/db/client.ts";
import { parseSecretsKey } from "../../core/crypto/secrets.ts";
import { hitRateLimit } from "../../core/ratelimit/limit.ts";
import { getLimits } from "../../core/settings/limits.ts";
import { MAX_LOGO_BYTES, savePendingStart } from "./pending-start.ts";
import { scanAddress, type ScanResult } from "./scan.ts";
import { BackscreenError, validateInput } from "./service.ts";
import { sendSignInLink } from "./signup-link.ts";
import type { MagicState } from "./signup-action.ts";

export type StartState = MagicState;

const LOGO_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

/** Step 1 of the wizard for someone who has no account yet: suggests a name and colour from the website. At most 10 a minute per IP address. */
export async function scanSitePublicAction(_prev: ScanResult | undefined, form: FormData): Promise<ScanResult> {
  const { tenant } = await getRequestTenant();
  const ip = ((await headers()).get("x-forwarded-for") ?? "").split(",")[0]?.trim() || "local";
  const limits = await getLimits(getDb(), tenant.id, parseSecretsKey(process.env.SECRETS_KEY));
  if ((await hitRateLimit(getDb(), tenant.id, `scan:i:${ip}`, limits.scanPerIpPerMinute, 60_000)).limited) return { error: "Please wait a minute and try again." };
  return scanAddress(String(form.get("siteUrl") ?? ""));
}

/**
 * The last wizard step. The answers are kept for 24 hours and the sign-in link is emailed; the backdrop is made when the link is
 * opened (src/app/welcome/route.ts), so the email always comes before generation.
 */
export async function startWizardAction(_prev: StartState, form: FormData): Promise<StartState> {
  const withoutLogo = form.get("noLogo") === "1";
  const siteUrl = withoutLogo ? null : String(form.get("siteUrl") ?? "").trim().slice(0, 255) || null;
  let logo: Buffer | null = null;
  const file = form.get("logo");
  if (!withoutLogo && file instanceof File && file.size > 0) {
    if (file.size > MAX_LOGO_BYTES) return { error: "The logo must be smaller than 2 MB." };
    if (!LOGO_TYPES.has(file.type)) return { error: "The logo must be a PNG, JPG or WebP file." };
    logo = Buffer.from(await file.arrayBuffer());
  }
  let input: { brandName: string; brandColor: string; style: string };
  try {
    input = validateInput({ brandName: String(form.get("brandName") ?? ""), brandColor: String(form.get("brandColor") ?? ""), style: String(form.get("style") ?? "") });
  } catch (e) {
    if (e instanceof BackscreenError) return { error: e.message };
    throw e;
  }
  return sendSignInLink({
    email: String(form.get("email") ?? ""),
    name: "",
    next: "/app/backscreen/create",
    optin: form.get("optin") === "on",
    beforeSend: ({ tenantId, email }) => savePendingStart(getDb(), tenantId, email, { siteUrl, logo, ...input }),
  });
}
