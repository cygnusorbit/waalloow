import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { getAuth } from "@/core/auth";
import { isMaster } from "@/core/auth/master";
import { getRequestTenant } from "@/core/auth/request-context";
import { writeAudit } from "@/core/audit/log";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { exchangeCode, fetchGoogleAddress, getGoogleSettings, oauthRedirectUri, saveGoogleSettings, STATE_COOKIE, statesMatch } from "@/core/email/google";
import { composeTestEmail, resolveMailerWithSource } from "@/core/email/settings";

/** Where Google sends the Master back. Checks the state cookie, saves the refresh token (encrypted), sends a test email to the Master. */
export async function GET(req: Request) {
  const db = getDb();
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session || !(await isMaster(db, session.user.id))) return new Response("Not found", { status: 404 });
  const { tenant, origin } = await getRequestTenant();
  const done = (code: string) => {
    const res = NextResponse.redirect(new URL(`/admin/smtp-sender?gmail=${code}`, origin));
    res.cookies.delete({ name: STATE_COOKIE, path: "/admin/smtp-sender" });
    return res;
  };

  const params = new URL(req.url).searchParams;
  if (params.get("error")) return done("denied");
  if (!statesMatch((await cookies()).get(STATE_COOKIE)?.value, params.get("state"))) return done("state");
  const code = params.get("code");
  if (!code) return done("failed");

  const key = parseSecretsKey(process.env.SECRETS_KEY);
  const settings = await getGoogleSettings(db, tenant.id, key);
  if (!settings) return done("missing");
  try {
    const { accessToken, refreshToken } = await exchangeCode({ clientId: settings.clientId, clientSecret: settings.clientSecret, code, redirectUri: oauthRedirectUri(origin) });
    const address = await fetchGoogleAddress(accessToken);
    await saveGoogleSettings(db, tenant.id, { ...settings, refreshToken, address }, key);
    await writeAudit(db, tenant.id, { actorId: session.user.id, action: "email.google.connect", target: "gmail", detail: { address } });
  } catch (e) {
    console.error("[email] Gmail connect failed:", e instanceof Error ? e.message : e);
    return done("failed");
  }

  try {
    const { mailer, source } = await resolveMailerWithSource(db, tenant.id, key);
    if (!mailer || source !== "google") throw new Error(`Expected the Gmail connection to be in use, got "${source}".`);
    await mailer.send(composeTestEmail(session.user.email));
    return done("connected");
  } catch (e) {
    console.error("[email] Gmail connected, but the test email failed:", e instanceof Error ? e.message : e);
    return done("connected-test-failed");
  }
}
