"use server";
import { revalidatePath } from "next/cache";
import { requireStaff } from "../auth/require-staff.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { getDb } from "../db/client.ts";
import { getGeneralSettings } from "../settings/platform-settings.ts";
import { getStorage } from "../storage/local.ts";
import { BrandImageError, isBrandKind, removeBrandImage, saveBrandImage } from "./brand.ts";
import { LEGAL_KINDS, LegalPageError, saveLegalPages, type LegalKind } from "./legal-pages.ts";
import { addRedirect, RedirectError, removeRedirect, validateRedirect } from "./redirects.ts";
import { saveSeo, SeoError, validateSeo } from "./seo.ts";
import { changedLabels, UI_LABEL_FIELDS, UiLabelsError, validateUiLabels } from "./ui-labels.ts";
import { saveUiLabels } from "./ui-labels-store.ts";
import { PrefsError, validateAppearanceDefaults } from "../shell/prefs.ts";
import { saveAppearanceDefaults } from "../shell/prefs-store.ts";

export type SiteFormState = { error?: string; saved?: boolean } | undefined;
const text = (form: FormData, name: string) => String(form.get(name) ?? "");
/** The admin page whose "manage" right each save needs. Pictures and redirects belong to SEO and redirects. */
const ITEM_FOR: Record<string, string> = { "legal-pages": "admin.legal-pages", seo: "admin.seo", "ui-labels": "admin.interface-labels", "appearance-defaults": "admin.themes", redirect: "admin.seo" };

/** Runs one Master-only save. Known validation errors are shown on the form; every save is audited. */
async function run(action: string, target: string, save: (ctx: { tenantId: string; tenant: { name: string }; db: ReturnType<typeof getDb> }) => Promise<Record<string, unknown> | void>, paths: string[]): Promise<SiteFormState> {
  const session = await requireStaff(ITEM_FOR[target] ?? "admin.seo");
  const { tenant } = await getRequestTenant();
  const db = getDb();
  try {
    const detail = await save({ tenantId: tenant.id, tenant, db });
    await writeAudit(db, tenant.id, { actorId: session.user.id, action, target, detail: detail ?? undefined });
  } catch (e) {
    if (e instanceof LegalPageError || e instanceof SeoError || e instanceof RedirectError || e instanceof BrandImageError || e instanceof UiLabelsError || e instanceof PrefsError) return { error: e.message };
    throw e;
  }
  for (const p of paths) revalidatePath(p);
  return { saved: true };
}

export async function saveLegalPagesAction(_p: SiteFormState, form: FormData): Promise<SiteFormState> {
  return run("site.legal-pages.save", "legal-pages", async ({ tenantId, tenant, db }) => {
    const input = Object.fromEntries(LEGAL_KINDS.map((k) => [k, text(form, k)])) as Record<LegalKind, string>;
    const g = await getGeneralSettings(db, tenantId);
    await saveLegalPages(db, tenantId, input, { name: g.businessName || tenant.name, email: g.contactEmail });
    return { lengths: Object.fromEntries(LEGAL_KINDS.map((k) => [k, input[k].length])) };
  }, ["/admin/legal-pages", "/privacy", "/terms", "/cookies", "/generated-content-terms"]);
}

export async function saveSeoAction(_p: SiteFormState, form: FormData): Promise<SiteFormState> {
  return run("site.seo.save", "seo", async ({ tenantId, db }) => {
    const s = validateSeo({ title: text(form, "title"), description: text(form, "description"), imageUrl: text(form, "imageUrl"), indexing: form.get("indexing") === "on" });
    await saveSeo(db, tenantId, s);
    return { indexing: s.indexing };
  }, ["/admin/seo", "/"]);
}

export async function saveUiLabelsAction(_p: SiteFormState, form: FormData): Promise<SiteFormState> {
  return run("site.ui-labels.save", "ui-labels", async ({ tenantId, db }) => {
    const labels = validateUiLabels(Object.fromEntries(UI_LABEL_FIELDS.map((f) => [f.key, text(form, f.key)])));
    await saveUiLabels(db, tenantId, labels);
    return { changed: Object.keys(changedLabels(labels)) };
  }, ["/admin/interface-labels", "/admin", "/app"]);
}

export async function saveAppearanceDefaultsAction(_p: SiteFormState, form: FormData): Promise<SiteFormState> {
  return run("site.appearance-defaults.save", "appearance-defaults", async ({ tenantId, db }) => {
    const prefs = validateAppearanceDefaults(Object.fromEntries(["mode", "skin", "semiDark", "menu", "navbar", "content", "dir", "primary"].map((k) => [k, text(form, k)])));
    await saveAppearanceDefaults(db, tenantId, prefs);
    return { ...prefs };
  }, ["/admin/themes", "/admin", "/app"]);
}

export async function addRedirectAction(_p: SiteFormState, form: FormData): Promise<SiteFormState> {
  return run("site.redirect.add", "redirect", async ({ tenantId, db }) => {
    const r = validateRedirect({ fromPath: text(form, "fromPath"), toUrl: text(form, "toUrl"), permanent: form.get("permanent") === "on" });
    await addRedirect(db, tenantId, r);
    return { from: r.fromPath, to: r.toUrl };
  }, ["/admin/seo"]);
}

export async function removeRedirectAction(id: string): Promise<void> {
  await run("site.redirect.remove", id, async ({ tenantId, db }) => {
    await removeRedirect(db, tenantId, id);
  }, ["/admin/seo"]);
}

export async function uploadBrandAction(kind: string, _p: SiteFormState, form: FormData): Promise<SiteFormState> {
  if (!isBrandKind(kind)) return { error: "Unknown picture." };
  const file = form.get("file");
  return run(`site.${kind}.upload`, kind, async ({ tenantId, db }) => {
    if (!(file instanceof File) || file.size === 0) throw new BrandImageError("Choose a file first.");
    await saveBrandImage(db, getStorage(), tenantId, kind, Buffer.from(await file.arrayBuffer()));
    return { bytes: file.size };
  }, ["/admin/seo", "/"]);
}

export async function removeBrandAction(kind: string): Promise<void> {
  if (!isBrandKind(kind)) return;
  await run(`site.${kind}.remove`, kind, async ({ tenantId, db }) => {
    await removeBrandImage(db, getStorage(), tenantId, kind);
  }, ["/admin/seo", "/"]);
}
