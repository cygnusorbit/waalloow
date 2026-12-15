import type { MySql2Database } from "drizzle-orm/mysql2";
import { pushGhlEvent } from "./events.ts";

type Db = MySql2Database<Record<string, unknown>>;

/**
 * Sends a newly confirmed contact to GoHighLevel. Never throws: a GHL outage must not block sign-up.
 * Kept for the sign-up flow; it is the "signup" event of pushGhlEvent.
 */
export const syncOptinToGhl = async (
  db: Db,
  args: { tenantId: string; moduleKey: string; email: string; name: string; key: Buffer; fetchImpl?: typeof fetch },
): Promise<"synced" | "disabled" | "failed"> => {
  const r = await pushGhlEvent(db, { ...args, event: { kind: "signup" } });
  return r === "done" ? "synced" : r === "failed" ? "failed" : "disabled";
};
