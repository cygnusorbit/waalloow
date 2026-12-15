import type { MySql2Database } from "drizzle-orm/mysql2";
import { seatLimit, type Membership } from "./workspaces.ts";

/** One answer for "are Team features on in this workspace, and how many seats?". Null limit = off. */
export const teamState = async (db: MySql2Database<Record<string, unknown>>, tenantId: string, current: Membership) => {
  const limit = await seatLimit(db, tenantId, current.ownerUserId);
  return { on: limit !== null, limit };
};
