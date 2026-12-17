import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { getAuth } from "@/core/auth";
import { getRequestTenant } from "@/core/auth/request-context";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { tenantUsers } from "@/core/db/schema";
import { confirmOptin } from "@/core/email/optins";
import { absoluteTarget, funnelTarget } from "@/core/engage/funnel";
import { resolveGhl } from "@/core/ghl/config";
import { syncOptinToGhl } from "@/core/ghl/sync";
import { readSite } from "@/core/intake/site";
import { buildDeps } from "@/modules/backscreen/deps";
import { adoptPendingBackdrop, discardPendingBackdrop } from "@/modules/backscreen/free-backdrop";
import { libraryIdOf } from "@/modules/backscreen/free-style";
import { takePendingStart } from "@/modules/backscreen/pending-start";
import { createProjectWithSample } from "@/modules/backscreen/service";
import { getStorage } from "@/core/storage/local";

const SAFE_NEXT = /^\/(?!\/)[A-Za-z0-9/_\-?=&.%]*$/;

/**
 * Where a magic link lands. The person is signed in now: make them a member of this site's tenant (open sign-up
 * sites only), confirm the marketing opt-in they ticked (this click proves the address is theirs), then continue.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const { tenant, origin } = await getRequestTenant();
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session) return NextResponse.redirect(new URL("/login", origin));
  const db = getDb();
  const [member] = await db.select({ id: tenantUsers.id }).from(tenantUsers).where(and(eq(tenantUsers.tenantId, tenant.id), eq(tenantUsers.userId, session.user.id))).limit(1);
  if (!member) {
    if (tenant.type !== "platform" && tenant.type !== "direct") return NextResponse.redirect(new URL("/login?error=not-allowed", origin));
    await db.insert(tenantUsers).values({ id: randomUUID(), tenantId: tenant.id, userId: session.user.id, role: "member" }).catch(() => undefined); // a parallel request may have added it
  }

  const next = SAFE_NEXT.test(url.searchParams.get("next") ?? "") ? (url.searchParams.get("next") as string) : "/app";
  let landing = next;
  const pending = await takePendingStart(db, tenant.id, session.user.email);
  let welcomed = false;
  if (pending && libraryIdOf(pending.style)) {
    // The free backdrop flow: the backdrop was made before the email; the link proves the address, so it becomes the person's first project.
    try {
      const projectId = await adoptPendingBackdrop(db, getStorage(), parseSecretsKey(process.env.SECRETS_KEY), { tenantId: tenant.id, userId: session.user.id, email: session.user.email, brandName: pending.brandName });
      if (projectId) {
        landing = `/app/backscreen/${projectId}?welcome=1`;
        welcomed = true;
      }
    } catch (e) {
      console.error("free backdrop adopt failed", e instanceof Error ? e.message : e); // the person lands on the create form instead
    }
  } else if (pending) {
    // The wizard (/start) collected these answers before the email; now the address is proven, make the backdrop.
    try {
      const logo = pending.logo ?? (pending.siteUrl ? (await readSite(pending.siteUrl).catch(() => null))?.logo ?? null : null);
      const projectId = await createProjectWithSample(buildDeps(origin), {
        logo,
        tenantId: tenant.id,
        userId: session.user.id,
        input: { brandName: pending.brandName, brandColor: pending.brandColor, style: pending.style },
      });
      landing = `/app/backscreen/${projectId}`;
    } catch (e) {
      console.error("wizard backdrop failed", e instanceof Error ? e.message : e); // the person lands on the create form instead
    }
  }
  if (!pending && url.searchParams.get("flow") === "free") await discardPendingBackdrop(getStorage(), tenant.id, session.user.email).catch(() => undefined); // the saved answers expired: nothing to keep
  const key = parseSecretsKey(process.env.SECRETS_KEY);
  if (await confirmOptin(db, tenant.id, session.user.email, session.user.id)) {
    await syncOptinToGhl(db, { tenantId: tenant.id, moduleKey: "backscreen", email: session.user.email, name: session.user.name, key });
    if (welcomed) return NextResponse.redirect(new URL(landing, origin)); // the Welcome page comes first, so the follow-up funnel and the GHL redirect are skipped this once
    const funnel = await funnelTarget(db, tenant.id, "afterOptin");
    if (funnel) return NextResponse.redirect(absoluteTarget(funnel, origin)); // the Master set where people go after the opt-in
    const cfg = await resolveGhl(db, tenant.id, "backscreen", key).catch(() => null);
    if (cfg?.enabled && cfg.redirectUrl) return NextResponse.redirect(cfg.redirectUrl); // the GHL funnel continues the journey
  }
  return NextResponse.redirect(new URL(landing, origin));
}
