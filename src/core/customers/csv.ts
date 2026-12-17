import { csvCell } from "../email/optins.ts";
import type { CustomerRow } from "./people.ts";

/** The customers as a CSV file. Cells that start with = + - or @ get a leading apostrophe so a spreadsheet never runs them. */
export const customersToCsv = (rows: CustomerRow[]): string =>
  [
    ["name", "email", "role", "plan", "billing", "status", "credits", "backdrops", "joined"].join(","),
    ...rows.map((r) => [r.name, r.email, r.role, r.plan.name, r.plan.billing ?? "", r.banned ? "suspended" : "active", String(r.credits), String(r.backdrops), r.createdAt].map(csvCell).join(",")),
  ].join("\r\n");
