import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { getAuth } from "@/core/auth";
import { isMaster } from "@/core/auth/master";
import { getRequestTenant } from "@/core/auth/request-context";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { buildAuthUrl, getGoogleSettings, newOAuthState, oauthRedirectUri, STATE_COOKIE } from "@/core/email/google";

/** Starts "Connect to Gmail": remembers a one-time state in a cookie, then sends the Master to Google's consent screen. */
export async function GET() {
  const db = getDb();
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session || !(await isMaster(db, session.user.id))) return new Response("Not found", { status: 404 });
  const { tenant, origin } = await getRequestTenant();
  const settings = await getGoogleSettings(db, tenant.id, parseSecretsKey(process.env.SECRETS_KEY));
  if (!settings) return NextResponse.redirect(new URL("/admin/smtp-sender?gmail=missing", origin));
  const state = newOAuthState();
  const res = NextResponse.redirect(buildAuthUrl({ clientId: settings.clientId, redirectUri: oauthRedirectUri(origin), state }));
  res.cookies.set(STATE_COOKIE, state, { httpOnly: true, sameSite: "lax", secure: origin.startsWith("https://"), path: "/admin/smtp-sender", maxAge: 600 });
  return res;
}
