/**
 * Pure rules for plan credits that expire (no database here, so they can be tested alone).
 * A pool is every ledger row of one person for one module (module empty = the shared pool that also holds bought credits).
 * Spending takes credits that expire soonest first, so what is left of the expiring grants is whatever the balance still covers.
 */
export type PoolRow = { delta: number; expiresAt: Date | null };

/** Credits that were given with an expiry date that has passed and were not spent: they lapse now. */
export const unspentExpired = (rows: PoolRow[], now: Date): number => {
  const balance = rows.reduce((n, r) => n + r.delta, 0);
  const stillValid = rows.filter((r) => r.delta > 0 && (!r.expiresAt || r.expiresAt.getTime() > now.getTime())).reduce((n, r) => n + r.delta, 0);
  return Math.max(0, balance - stillValid);
};

/** What can be spent from a pool right now. */
export const available = (rows: PoolRow[], now: Date): number => rows.reduce((n, r) => n + r.delta, 0) - unspentExpired(rows, now);

/** How to split a spend: the module's own plan credits first, then the shared pool (bought credits never expire). Null when there is not enough. */
export const splitSpend = (amount: number, moduleAvailable: number, sharedAvailable: number): { fromModule: number; fromShared: number } | null => {
  if (amount <= 0 || moduleAvailable + sharedAvailable < amount) return null;
  const fromModule = Math.min(amount, Math.max(0, moduleAvailable));
  return { fromModule, fromShared: amount - fromModule };
};

/** The date plan credits given now expire on, or null when the plan sets no expiry (0 or empty days). */
export const expiryDate = (now: Date, days: number | null | undefined): Date | null =>
  days && days > 0 ? new Date(now.getTime() + days * 86_400_000) : null;
