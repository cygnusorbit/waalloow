import type { MySql2Database } from "drizzle-orm/mysql2";
import type { TenantStorage } from "../storage/local.ts";
import { patchExtra, readExtra } from "./extra.ts";

type Db = MySql2Database<Record<string, unknown>>;
export class BrandImageError extends Error {}

export type BrandKind = "logo" | "favicon";
export const isBrandKind = (s: string): s is BrandKind => s === "logo" || s === "favicon";
export const MAX_BRAND_BYTES: Record<BrandKind, number> = { logo: 500_000, favicon: 100_000 };

/** The real type from the first bytes, never from the file name or the browser's claim. Only plain raster images (no SVG, which can carry scripts). */
export const sniffImage = (b: Buffer): "image/png" | "image/jpeg" | "image/webp" | "image/x-icon" | null => {
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 12 && b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  if (b.length >= 4 && b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 0) return "image/x-icon";
  return null;
};

export const validateBrandImage = (kind: BrandKind, bytes: Buffer): "image/png" | "image/jpeg" | "image/webp" | "image/x-icon" => {
  if (bytes.length === 0) throw new BrandImageError("Choose a file first.");
  if (bytes.length > MAX_BRAND_BYTES[kind]) throw new BrandImageError(`The ${kind} can be at most ${MAX_BRAND_BYTES[kind] / 1000} KB.`);
  const type = sniffImage(bytes);
  if (!type || (kind === "logo" && type === "image/x-icon")) throw new BrandImageError(kind === "logo" ? "The logo must be a PNG, JPG or WebP picture." : "The favicon must be a PNG, JPG, WebP or ICO picture.");
  return type;
};

type Flags = Partial<Record<BrandKind, string>>;

export const getBrandFlags = async (db: Db, tenantId: string): Promise<Flags> => ((await readExtra(db, tenantId)).brand ?? {}) as Flags;

export const saveBrandImage = async (db: Db, storage: TenantStorage, tenantId: string, kind: BrandKind, bytes: Buffer): Promise<void> => {
  const type = validateBrandImage(kind, bytes);
  await storage.put(tenantId, `branding/${kind}`, bytes);
  await patchExtra(db, tenantId, "brand", { ...(await getBrandFlags(db, tenantId)), [kind]: type });
};

export const removeBrandImage = async (db: Db, storage: TenantStorage, tenantId: string, kind: BrandKind): Promise<void> => {
  const flags = { ...(await getBrandFlags(db, tenantId)) };
  delete flags[kind];
  await patchExtra(db, tenantId, "brand", flags);
  await storage.removeFolder(tenantId, `branding/${kind}`);
};
