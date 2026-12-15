"use server";
import { redirect } from "next/navigation";
import { requireCustomer } from "../../core/auth/request-context.ts";
import { readSite } from "../../core/intake/site.ts";
import { buildDeps } from "./deps.ts";
import { createLoop } from "./loop.ts";
import { BackscreenError, createProjectWithSample, startPurchase } from "./service.ts";

export type FormState = { error?: string } | undefined;

export async function createBackdropAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { session, tenant, origin } = await requireCustomer();
  let id: string;
  try {
    let logo: Buffer | null = null;
    const file = form.get("logo");
    if (file instanceof File && file.size > 0) {
      if (file.size > 2 * 1024 * 1024) return { error: "The logo must be smaller than 2 MB." };
      logo = Buffer.from(await file.arrayBuffer());
    } else {
      const site = String(form.get("siteUrl") ?? "").trim();
      if (site) logo = (await readSite(site).catch(() => null))?.logo ?? null; // no logo found: a clean wordmark is used instead
    }
    id = await createProjectWithSample(buildDeps(origin), {
      logo,
      tenantId: tenant.id,
      userId: session.user.id,
      input: {
        brandName: String(form.get("brandName") ?? ""),
        brandColor: String(form.get("brandColor") ?? ""),
        style: String(form.get("style") ?? ""),
      },
    });
  } catch (e) {
    if (e instanceof BackscreenError) return { error: e.message };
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

const scanLog = new Map<string, number[]>();

/** "Scan my website": suggests a name, colour and tells whether a logo was found. At most 10 scans a minute per person. */
export async function scanSiteAction(_prev: ScanState, form: FormData): Promise<ScanState> {
  const { session } = await requireCustomer();
  const now = Date.now();
  const recent = (scanLog.get(session.user.id) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= 10) return { error: "Please wait a minute and try again." };
  scanLog.set(session.user.id, [...recent, now]);
  const address = String(form.get("siteUrl") ?? "").trim();
  if (!address) return { error: "Type your website address first." };
  try {
    const info = await readSite(address);
    return { brandName: info.brandName ?? undefined, brandColor: info.brandColor ?? undefined, logoFound: !!info.logo };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "We could not read that site." };
  }
}
