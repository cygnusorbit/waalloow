/**
 * Custom limits of a contract (plan 3a item 4, "limit overrides"): one line per entitlement, "key = number" or "key = unlimited".
 * Stored as JSON on the tenant's contract record and applied on top of the tenant's plan by the entitlement chain.
 */
export type LimitOverrides = Record<string, number | null>;

const KEY = /^[a-z][a-z0-9_]*(\.[a-z0-9_@]+)*$/;

/** Reads the typed lines. Throws a plain sentence naming the bad line. Blank lines are ignored. */
export const parseLimitOverrides = (text: string): LimitOverrides => {
  const out: LimitOverrides = {};
  for (const [i, raw] of text.split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (!line) continue;
    const m = /^([^=\s]+)\s*=\s*(\S+)$/.exec(line);
    if (!m) throw new Error(`Custom limits, line ${i + 1}: write it like bs.samples_per_day = 20.`);
    const key = m[1] as string;
    const value = (m[2] as string).toLowerCase();
    if (!KEY.test(key)) throw new Error(`Custom limits, line ${i + 1}: "${key}" is not a limit name.`);
    if (key in out) throw new Error(`Custom limits, line ${i + 1}: "${key}" is listed twice.`);
    if (value === "unlimited") out[key] = null;
    else if (/^\d{1,9}$/.test(value)) out[key] = Number(value);
    else throw new Error(`Custom limits, line ${i + 1}: use a whole number or "unlimited".`);
  }
  if (Object.keys(out).length > 100) throw new Error("Custom limits can hold up to 100 lines.");
  return out;
};

export const formatLimitOverrides = (o: unknown): string => {
  if (!o || typeof o !== "object") return "";
  return Object.entries(o as Record<string, unknown>)
    .filter(([, v]) => v === null || typeof v === "number")
    .map(([k, v]) => `${k} = ${v === null ? "unlimited" : v}`)
    .join("\n");
};
