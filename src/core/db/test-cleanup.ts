import { inArray } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { deleteTenant } from "../tenants/delete.ts";
import * as s from "./schema.ts";

type Db = MySql2Database<typeof s>;

/**
 * For integration tests: remember every tenant and user a test makes, then remove them when it ends.
 * Tenants go with all their rows (the same code the admin Delete uses); users are global, so they are removed by id.
 */
export const makeCleanup = (db: Db) => {
  const tenantIds: string[] = [];
  const userIds: string[] = [];
  return {
    tenant: (id: string) => { tenantIds.push(id); return id; },
    user: (id: string) => { userIds.push(id); return id; },
    run: async () => {
      for (const id of tenantIds) await deleteTenant(db as never, id, true);
      if (userIds.length) await db.delete(s.user).where(inArray(s.user.id, userIds));
    },
  };
};
