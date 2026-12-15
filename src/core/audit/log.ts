import { randomUUID } from "node:crypto";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { auditLog } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";

export type AuditEntry = {
  actorId: string;
  action: string;
  target?: string;
  detail?: unknown;
  /** Set when a Master is acting as someone else. */
  impersonatorId?: string;
};

/** Never put secrets in `detail`; it is shown in the admin audit page. */
export const writeAudit = async (db: MySql2Database<Record<string, unknown>>, tenantId: string, entry: AuditEntry) => {
  await scoped(db, { tenantId }).insert(auditLog, {
    id: randomUUID(),
    actorId: entry.actorId,
    impersonatorId: entry.impersonatorId ?? null,
    action: entry.action,
    target: entry.target ?? null,
    detail: entry.detail ?? null,
  });
};
