"use server";
import { redirect } from "next/navigation";
import { requireCustomer } from "../../core/auth/request-context.ts";
import { readSite } from "../../core/intake/site.ts";
import { parseSecretsKey } from "../../core/crypto/secrets.ts";
import { getDb } from "../../core/db/client.ts";
import { funnelTarget } from "../../core/engage/funnel.ts";
import { activeBrandKit } from "../../core/workspaces/current.ts";
import { applyKit, logoKey } from "../../core/workspaces/brandkit.ts";
import { WorkspaceError } from "../../core/workspaces/workspaces.ts";
import { getStorage } from "../../core/storage/local.ts";
import { hitRateLimit } from "../../core/ratelimit/limit.ts";
import { getLimits } from "../../core/settings/limits.ts";
import { scanAddress } from "./scan.ts";
import { buildDeps } from "./deps.ts";
import { createLoop } from "./loop.ts";
import { BackscreenError, createProjectWithSample, startPurchase } from "./service.ts";

export type FormState = { error?: string } | undefined;

export async function createBackdropAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { session, tenant, origin } = await requireCustomer();
  let id: string;
  try {
    let logo: Buffer | null = null;
    // A Team workspace's brand kit fills in and, when locked, overrides what was typed.
    const { kit, workspaceId } = await activeBrandKit(getDb(), tenant.id, session.user.id);
    const applied = applyKit(kit, { brandName: String(form.get("brandName") ?? ""), brandColor: String(form.get("brandColor") ?? ""), style: String(form.get("style") ?? "") });
    const kitLogo = kit.hasLogo ? await getStorage().get(tenant.id, logoKey(workspaceId)) : null;
    const file = form.get("logo");
    if (file instanceof File && file.size > 0) {
      if (file.size > 2 * 1024 * 1024) return { error: "The logo must be smaller than 2 MB." };
      logo = Buffer.from(await file.arrayBuffer());
    } else {
      const site = String(form.get("siteUrl") ?? "").trim();
      if (site) logo = (await readSite(site).catch(() => null))?.logo ?? null; // no logo found: a clean wordmark is used instead
      logo ??= kitLogo;
    }
    id = await createProjectWithSample(buildDeps(origin), {
      logo,
      tenantId: tenant.id,
      userId: session.user.id,
      input: applied,
    });
  } catch (e) {
    if (e instanceof WorkspaceError) return { error: e.message };
    if (e instanceof BackscreenError) {
      // The Master can send people who hit the daily limit to a page of their choice, for example the plans page.
      const target = e.code === "limit" ? await funnelTarget(getDb(), tenant.id, "limitReached") : null;
      if (target) redirect(target);
      return { error: e.message };
    }
    throw e;
  }
  redirect(`/app/backscreen/${id}`);
}

export async function buyBackdropAction(projectId: string): Promise<void> {
  const { session, tenant, origin } = await requireCustomer();
  let redirectUrl: string | undefined;
  try {
    redirectUrl = (await startPurchase(buildDeps(origin), { tenantId: tenant.id, userId: session.user.id, projectId })).redirectUrl;
  } catch (e) {
    if (!(e instanceof BackscreenError)) throw e;
  }
  if (redirectUrl) redirect(redirectUrl);
  redirect(`/app/backscreen/${projectId}`);
}

export async function createLoopAction(projectId: string): Promise<void> {
  const { session, tenant, origin } = await requireCustomer();
  let message = "";
  try {
    await createLoop(buildDeps(origin), { tenantId: tenant.id, userId: session.user.id, projectId });
  } catch (e) {
    if (!(e instanceof BackscreenError)) throw e;
    message = e.message;
  }
  redirect(`/app/backscreen/${projectId}${message ? `?loop=${encodeURIComponent(message)}` : ""}`);
}

export type ScanState = { error?: string; brandName?: string; brandColor?: string; logoFound?: boolean } | undefined;

/** "Scan my website": suggests a name, colour and tells whether a logo was found. At most 10 scans a minute per person. */
export async function scanSiteAction(_prev: ScanState, form: FormData): Promise<ScanState> {
  const { session, tenant, db } = await requireCustomer();
  const limits = await getLimits(db, tenant.id, parseSecretsKey(process.env.SECRETS_KEY));
  if ((await hitRateLimit(db, tenant.id, `scan:${session.user.id}`, limits.scanPerUserPerMinute, 60_000)).limited) return { error: "Please wait a minute and try again." };
  return scanAddress(String(form.get("siteUrl") ?? ""));
}
