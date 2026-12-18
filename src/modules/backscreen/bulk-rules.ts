export const BULK_HARD_MAX = 25;
export type BulkRow = { brandName: string; logoUrl: string | null };
export class BulkInputError extends Error {}

const WITH_LOGO = /^(.*?)[,\t]\s*"?(https?:\/\/[^\s"]+)"?\s*$/i;
const HEADER = /^"?(brand\s*)?name"?\s*[,\t]\s*"?logo/i;

/** How many rows one run may have: 0 when the plan does not include bulk generation (give 0 as the plan fallback), the plan's number, never more than the hard cap (a run is made while the person waits). */
export const rowLimit = (planLimit: number): number => Math.max(0, Math.min(planLimit, BULK_HARD_MAX));

/** Reads pasted lines: "Brand name" or "Brand name, https://logo-address" (comma or tab). A first line that names the columns is skipped. */
export const parseBulkRows = (text: string, max: number): BulkRow[] => {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length && HEADER.test(lines[0]!)) lines.shift();
  if (!lines.length) throw new BulkInputError("Paste at least one brand name.");
  if (lines.length > max) throw new BulkInputError(`One run can have ${max} rows; you pasted ${lines.length}.`);
  return lines.map((line, i) => {
    const m = WITH_LOGO.exec(line);
    const name = (m ? m[1]! : line).replace(/^"|"$/g, "").replace(/\s+/g, " ").trim();
    if (!name) throw new BulkInputError(`Row ${i + 1} has no brand name.`);
    if (name.length > 80) throw new BulkInputError(`Row ${i + 1}: the brand name is longer than 80 characters.`);
    return { brandName: name, logoUrl: m ? m[2]! : null };
  });
};
