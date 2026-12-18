import type { MySql2Database } from "drizzle-orm/mysql2";
import { validateLogoFile } from "../../core/imaging/logo.ts";
import { readLogoAt } from "../../core/intake/site.ts";
import type { TenantStorage } from "../../core/storage/local.ts";
import type { BulkRow } from "./bulk-rules.ts";
import { makeFreeBackdrop, saveFreeProject } from "./free-backdrop.ts";
import { getBackdrop, readBackdropRoom, wallAreaOf } from "./library.ts";

type Db = MySql2Database<Record<string, unknown>>;
export type BulkResult = { brandName: string; projectId?: string; note?: string; error?: string };

/**
 * Makes one backdrop per row from a library picture (our code places the logo, no AI, so no credits are used).
 * A row that fails does not stop the others; a logo that cannot be loaded falls back to the name as a wordmark and says so.
 */
export const makeBulkBackdrops = async (
  db: Db,
  storage: TenantStorage,
  secretsKey: Buffer,
  args: { tenantId: string; userId: string; backdropId: string; rows: BulkRow[] },
  readLogo: (url: string) => Promise<Buffer | null> = readLogoAt,
): Promise<BulkResult[]> => {
  const backdrop = await getBackdrop(db, args.tenantId, args.backdropId);
  const room = backdrop?.enabled ? await readBackdropRoom(storage, args.tenantId, backdrop.id) : null;
  if (!backdrop || !room) throw new Error("That backdrop is not available. Pick another.");
  const results: BulkResult[] = [];
  for (const row of args.rows) {
    try {
      let logo: Buffer | null = null;
      let note: string | undefined;
      if (row.logoUrl) {
        logo = await readLogo(row.logoUrl).catch(() => null);
        if (logo) await validateLogoFile(logo).catch(() => { logo = null; });
        if (!logo) note = "The logo could not be loaded, so the name is used as plain letters.";
      }
      const made = await makeFreeBackdrop({ room, area: wallAreaOf(backdrop), logo, brandName: row.brandName });
      const projectId = await saveFreeProject(db, storage, secretsKey, { tenantId: args.tenantId, userId: args.userId, brandName: row.brandName, ...made, logoPng: made.logoPng });
      results.push({ brandName: row.brandName, projectId, note });
    } catch (e) {
      console.error("bulk row failed", e instanceof Error ? e.message : e);
      results.push({ brandName: row.brandName, error: "This one could not be made. Try it again on its own." });
    }
  }
  return results;
};
