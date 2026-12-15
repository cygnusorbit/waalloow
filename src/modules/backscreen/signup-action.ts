"use server";
import { headers } from "next/headers";
import { getAuth } from "../../core/auth/index.ts";
import { getRequestTenant } from "../../core/auth/request-context.ts";
import { getDb } from "../../core/db/client.ts";
import { recordPendingOptin } from "../../core/email/optins.ts";
import { OPTIN_TEXT } from "./optin.ts";

export type MagicState = { error?: string; sentTo?: string } | undefined;

const sent = new Map<string, number[]>();
const tooMany = (key: string, max: number, windowMs: number) => {
  const now = Date.now();
  const recent = (sent.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) return true;
  sent.set(key, [...recent, now]);
  return false;
};

const SAFE_NEXT = /^\/(?!\/)[A-Za-z0-9/_\-?=&.%]*$/;

/**
 * Sign up or sign in with just an email: we send a one-use link. A new address gets an account when the link is
 * clicked. If the marketing box was ticked, that consent is stored as pending and confirmed by the same click.
 * The answer is the same whether or not the address already has an account.
 */
export async function requestMagicLinkAction(_prev: MagicState, form: FormData): Promise<MagicState> {
  const { tenant } = await getRequestTenant();
  const h = await headers();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const name = String(form.get("name") ?? "").trim().slice(0, 100) || email.split("@")[0] || "Customer";
  const optin = form.get("optin") === "on";
  const nextRaw = String(form.get("next") ?? "");
  const next = SAFE_NEXT.test(nextRaw) ? nextRaw : "/app/backscreen/create";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 191) return { error: "Enter a valid email address." };

  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || "local";
  if (tooMany(`e:${email}`, 5, 3_600_000) || tooMany(`i:${ip}`, 30, 3_600_000)) return { error: "Too many requests. Please try again later." };

  if (optin) await recordPendingOptin(getDb(), tenant.id, { email, consentText: OPTIN_TEXT, source: "signup" });
  try {
    await getAuth().api.signInMagicLink({ body: { email, name, callbackURL: `/welcome?next=${encodeURIComponent(next)}` }, headers: h });
  } catch (e) {
    console.error("magic link failed", e instanceof Error ? e.message : e);
    return { error: "We could not send the email right now. Please try again in a moment." };
  }
  return { sentTo: email };
}
