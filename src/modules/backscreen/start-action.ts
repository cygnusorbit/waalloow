"use server";
import { headers } from "next/headers";
import { getRequestTenant } from "../../core/auth/request-context.ts";
import { FREE_FLOW_HOURS } from "../../core/auth/magic-flow.ts";
import { getDb } from "../../core/db/client.ts";
import { parseSecretsKey } from "../../core/crypto/secrets.ts";
import { recordPendingOptin } from "../../core/email/optins.ts";
import { readLogoAt } from "../../core/intake/site.ts";
import { validateLogoFile } from "../../core/imaging/logo.ts";
import { hitRateLimit } from "../../core/ratelimit/limit.ts";
import { getLimits } from "../../core/settings/limits.ts";
import { getLegalSettings } from "../../core/settings/platform-settings.ts";
import { getStorage } from "../../core/storage/local.ts";
import { vetEmail } from "./email-vet.ts";
import { libraryStyle } from "./free-style.ts";
import { makeFreeBackdrop, savePendingBackdrop } from "./free-backdrop.ts";
import { getBackdrop, listEnabledBackdrops, readBackdropRoom, wallAreaOf } from "./library.ts";
import { MAX_LOGO_BYTES, savePendingStart } from "./pending-start.ts";
import { scanAddress, type ScanResult } from "./scan.ts";
import { sendSignInLink } from "./signup-link.ts";
import type { MagicState } from "./signup-action.ts";

export type StartState = (NonNullable<MagicState> & { hours?: number; suggestion?: string }) | undefined;
export type StartOptinState = { ok?: boolean; email?: string; error?: string; suggestion?: string } | undefined;
export type StartInfo = { consentText: string; privacyUrl: string; termsUrl: string; backdrops: { id: string; name: string }[] };

const LOGO_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const clientIp = async () => ((await headers()).get("x-forwarded-for") ?? "").split(",")[0]?.trim() || "local";

/** Step 1 of the popup for someone who has no account yet: reads the website and returns a name, colour and up to 4 logo previews. At most 10 a minute per IP address. */
export async function scanSitePublicAction(_prev: ScanResult | undefined, form: FormData): Promise<ScanResult> {
  const { tenant } = await getRequestTenant();
  const limits = await getLimits(getDb(), tenant.id, parseSecretsKey(process.env.SECRETS_KEY));
  if ((await hitRateLimit(getDb(), tenant.id, `scan:i:${await clientIp()}`, limits.scanPerIpPerMinute, 60_000)).limited) return { error: "Please wait a minute and try again." };
  return scanAddress(String(form.get("siteUrl") ?? ""));
}

/** What the popup shows: the consent wording and the legal links from Platform settings, and the backdrops the Master turned on. */
export async function getStartInfoAction(): Promise<StartInfo> {
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const legal = await getLegalSettings(db, tenant.id);
  const backdrops = (await listEnabledBackdrops(db, tenant.id)).map((b) => ({ id: b.id, name: b.name }));
  return { consentText: legal.consentText, privacyUrl: legal.privacyUrl || "/privacy", termsUrl: legal.termsUrl || "/terms", backdrops };
}

/**
 * The homepage box. The address is checked (format, mail server, blocked domains, typo hint) and, when it passes, saved on the default
 * mailing list as pending: it becomes subscribed when the person opens the emailed link. At most as many a hour per IP address as sign-ups.
 */
export async function startOptinAction(_prev: StartOptinState, form: FormData): Promise<StartOptinState> {
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const key = parseSecretsKey(process.env.SECRETS_KEY);
  const limits = await getLimits(db, tenant.id, key);
  if ((await hitRateLimit(db, tenant.id, `optin:i:${await clientIp()}`, limits.signupPerIpPerHour, 3_600_000)).limited) return { error: "Too many requests. Please try again later." };
  const v = await vetEmail(db, tenant.id, key, String(form.get("email") ?? ""), form.get("keep") === "1");
  if (v.error !== undefined) return { error: v.error, suggestion: v.suggestion };
  await recordPendingOptin(db, tenant.id, { email: v.email, consentText: (await getLegalSettings(db, tenant.id)).consentText, source: "homepage", listIds: form.get("mailingListId") ? [String(form.get("mailingListId"))] : [] });
  return { ok: true, email: v.email };
}

class FreeBackdropProblem extends Error {}

/**
 * The last popup step. The backdrop is made now from the chosen library picture and the chosen logo (our code places it, no AI),
 * kept for 24 hours, and the link is emailed. Opening the link signs the person in and shows it (src/app/welcome/route.ts).
 */
export async function createFreeBackdropAction(_prev: StartState, form: FormData): Promise<StartState> {
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const key = parseSecretsKey(process.env.SECRETS_KEY);
  const name = String(form.get("name") ?? "").trim().slice(0, 100);
  if (!name) return { error: "Type your name." };
  if (form.get("agree") !== "on") return { error: "Please agree to the Terms and Privacy policy to continue." };
  const fromHome = form.get("emailLocked") === "1";
  const v = await vetEmail(db, tenant.id, key, String(form.get("email") ?? ""), fromHome || form.get("keep") === "1");
  if (v.error !== undefined) return { error: v.error, suggestion: v.suggestion };
  const email = v.email;
  const brandName = (String(form.get("brandName") ?? "").trim() || name).slice(0, 80);

  try {
    return await sendSignInLink({
      email,
      name,
      next: "/app/backscreen/create",
      // A homepage email is already on the list as pending; an email typed here is added only when the person turns the marketing switch on.
      optin: !fromHome && form.get("optin") === "on",
      listId: String(form.get("mailingListId") ?? ""),
      freeBackdrop: { brandName },
      beforeSend: async ({ tenantId }) => {
        const backdropId = String(form.get("backdropId") ?? "");
        const backdrop = backdropId ? await getBackdrop(db, tenantId, backdropId) : null;
        if (!backdrop || !backdrop.enabled) throw new FreeBackdropProblem("Please pick a backdrop.");
        const storage = getStorage();
        const room = await readBackdropRoom(storage, tenantId, backdrop.id);
        if (!room) throw new FreeBackdropProblem("That backdrop is not available right now. Please pick another.");
        let logo: Buffer | null = null;
        const file = form.get("logo");
        const logoUrl = String(form.get("logoUrl") ?? "").trim();
        if (form.get("noLogo") !== "1") {
          if (file instanceof File && file.size > 0) {
            if (file.size > MAX_LOGO_BYTES) throw new FreeBackdropProblem("The logo must be smaller than 2 MB.");
            if (!LOGO_TYPES.has(file.type)) throw new FreeBackdropProblem("The logo must be a PNG, JPG or WebP file.");
            logo = Buffer.from(await file.arrayBuffer());
          } else if (logoUrl) {
            logo = await readLogoAt(logoUrl).catch(() => null);
            if (!logo) throw new FreeBackdropProblem("We could not load that logo. Pick another or upload yours.");
          }
        }
        if (logo) {
          try {
            await validateLogoFile(logo);
          } catch (e) {
            throw new FreeBackdropProblem(e instanceof Error ? e.message : "We could not read that logo.");
          }
        }
        const made = await makeFreeBackdrop({ room, area: wallAreaOf(backdrop), logo, brandName });
        await savePendingBackdrop(storage, tenantId, email, made);
        await savePendingStart(db, tenantId, email, { siteUrl: null, logo: null, brandName, brandColor: "#000000", style: libraryStyle(backdrop.id) });
      },
    }).then((r) => (r?.sentTo ? { ...r, hours: FREE_FLOW_HOURS } : r));
  } catch (e) {
    if (e instanceof FreeBackdropProblem) return { error: e.message };
    console.error("free backdrop failed", e instanceof Error ? e.message : e);
    return { error: "We could not make your backdrop right now. Please try again in a moment." };
  }
}
