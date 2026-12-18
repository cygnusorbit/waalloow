import { csvCell } from "../email/optins.ts";

export type AuditExportRow = { createdAt: Date; actorId: string; impersonatorId: string | null; action: string; target: string | null; detail: unknown };

/** One CSV for an audit export (plan section 6, Enterprise "audit export"). Detail is written as JSON text; every cell is protected from spreadsheet formulas. */
export const auditToCsv = (rows: AuditExportRow[]): string =>
  [
    ["when", "actor", "acting_as_by", "action", "target", "detail"].join(","),
    ...rows.map((r) => [r.createdAt, r.actorId, r.impersonatorId, r.action, r.target, r.detail == null ? "" : JSON.stringify(r.detail)].map(csvCell).join(",")),
  ].join("\r\n");

/** A day like 2026-12-31 or nothing. Anything else is refused so a bad link never exports the wrong range. */
export const parseExportDay = (raw: string | null, endOfDay = false): Date | null | "bad" => {
  if (!raw) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return "bad";
  const d = new Date(`${raw}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`);
  return Number.isNaN(d.getTime()) ? "bad" : d;
};
