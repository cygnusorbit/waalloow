/** A contract that ends soon (or already ended) needs the Master's attention (plan section 10, renewal reminder). */
export type RenewalRow = { tenantId: string; name: string; renewsAt: Date | null; status: string };
export type RenewalDue = { tenantId: string; name: string; renewsAt: Date; daysLeft: number };

const DAY = 86_400_000;

/** Active tenants whose renewal date falls within `withinDays` days from now, or has passed. Soonest first. Days are whole calendar days in UTC. */
export const renewalsDue = (rows: RenewalRow[], now: Date, withinDays = 60): RenewalDue[] => {
  const today = Math.floor(now.getTime() / DAY);
  return rows
    .filter((r): r is RenewalRow & { renewsAt: Date } => r.renewsAt !== null && r.status === "active")
    .map((r) => ({ tenantId: r.tenantId, name: r.name, renewsAt: r.renewsAt, daysLeft: Math.floor(r.renewsAt.getTime() / DAY) - today }))
    .filter((r) => r.daysLeft <= withinDays)
    .sort((a, b) => a.daysLeft - b.daysLeft);
};
