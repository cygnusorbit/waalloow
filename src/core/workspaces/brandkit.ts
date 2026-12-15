import { eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { scoped } from "../db/scoped.ts";
import { workspaceBrandKits } from "../db/schema.ts";
import { sniffImage, validateBrandImage } from "../site/brand.ts";
import type { TenantStorage } from "../storage/local.ts";
import { WorkspaceError } from "./workspaces.ts";

type Db = MySql2Database<Record<string, unknown>>;

export type BrandKit = {
  brandName: string;
  brandColor: string;
  hasLogo: boolean;
  /** Room styles people in the workspace may choose. Empty means no limit. */
  approvedStyles: string[];
  lockColor: boolean;
  lockStyles: boolean;
};
export const EMPTY_KIT: BrandKit = { brandName: "", brandColor: "", hasLogo: false, approvedStyles: [], lockColor: false, lockStyles: false };

export const logoKey = (workspaceId: string) => `brand/${workspaceId}/logo`;

/** Check what the form sent and return a clean kit. Styles must come from the known list. */
export const validateKit = (raw: Partial<BrandKit>, knownStyles: readonly string[]): BrandKit => {
  const brandName = (raw.brandName ?? "").trim();
  if (brandName.length > 80) throw new WorkspaceError("Brand name must be 80 characters or fewer.");
  const brandColor = (raw.brandColor ?? "").trim().toLowerCase();
  if (brandColor && !/^#[0-9a-f]{6}$/.test(brandColor)) throw new WorkspaceError("Pick a colour like #336699.");
  const approvedStyles = (raw.approvedStyles ?? []).filter((s) => knownStyles.includes(s));
  const lockColor = Boolean(raw.lockColor);
  const lockStyles = Boolean(raw.lockStyles);
  if (lockColor && !brandColor) throw new WorkspaceError("Choose a brand colour before locking it.");
  if (lockStyles && approvedStyles.length === 0) throw new WorkspaceError("Approve at least one style before locking styles.");
  return { brandName, brandColor, hasLogo: Boolean(raw.hasLogo), approvedStyles, lockColor, lockStyles };
};

export const getBrandKit = async (db: Db, tenantId: string, workspaceId: string): Promise<BrandKit> => {
  const [row] = await scoped(db, { tenantId }).select(workspaceBrandKits, eq(workspaceBrandKits.workspaceId, workspaceId)).limit(1);
  if (!row) return EMPTY_KIT;
  try {
    return { ...EMPTY_KIT, ...(JSON.parse(row.data) as Partial<BrandKit>) };
  } catch {
    return EMPTY_KIT;
  }
};

export const saveBrandKit = async (db: Db, tenantId: string, workspaceId: string, kit: BrandKit): Promise<void> => {
  const s = scoped(db, { tenantId });
  const data = JSON.stringify(kit);
  const [row] = await s.select(workspaceBrandKits, eq(workspaceBrandKits.workspaceId, workspaceId)).limit(1);
  if (row) await s.update(workspaceBrandKits, { data }, eq(workspaceBrandKits.workspaceId, workspaceId));
  else await s.insert(workspaceBrandKits, { id: crypto.randomUUID(), workspaceId, data });
};

export const saveKitLogo = async (db: Db, storage: TenantStorage, tenantId: string, workspaceId: string, bytes: Buffer): Promise<void> => {
  validateBrandImage("logo", bytes);
  if (!sniffImage(bytes)) throw new WorkspaceError("The logo must be a PNG, JPG or WebP picture.");
  await storage.put(tenantId, logoKey(workspaceId), bytes);
  await saveBrandKit(db, tenantId, workspaceId, { ...(await getBrandKit(db, tenantId, workspaceId)), hasLogo: true });
};

export const removeKitLogo = async (db: Db, storage: TenantStorage, tenantId: string, workspaceId: string): Promise<void> => {
  await storage.removeFolder(tenantId, logoKey(workspaceId));
  await saveBrandKit(db, tenantId, workspaceId, { ...(await getBrandKit(db, tenantId, workspaceId)), hasLogo: false });
};

/**
 * Apply the locked rules to what a person typed for a new backdrop.
 * A locked colour replaces the chosen one; locked styles reject a style that is not approved.
 */
export const applyKit = (kit: BrandKit, input: { brandName: string; brandColor: string; style: string }): { brandName: string; brandColor: string; style: string } => {
  if (kit.lockStyles && kit.approvedStyles.length > 0 && !kit.approvedStyles.includes(input.style)) throw new WorkspaceError("Your workspace only allows its approved styles. Pick one of those.");
  return { brandName: input.brandName.trim() || kit.brandName, brandColor: kit.lockColor && kit.brandColor ? kit.brandColor : input.brandColor || kit.brandColor, style: input.style };
};
