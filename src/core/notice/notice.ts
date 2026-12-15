import type { MySql2Database } from "drizzle-orm/mysql2";
import { getTenantConfig, setTenantConfig } from "../config/tenant-config.ts";
import { safeHref } from "../pages/safe.ts";

type Db = MySql2Database<Record<string, unknown>>;
export type Notice = { enabled: boolean; text: string; linkLabel: string; href: string };
export const EMPTY_NOTICE: Notice = { enabled: false, text: "", linkLabel: "", href: "" };

/** A one-line banner shown to every signed-in customer, for example an upgrade offer. */
export const getNotice = async (db: Db, tenantId: string): Promise<Notice> => {
  const n = await getTenantConfig<Partial<Notice>>(db, tenantId, "notice", Buffer.alloc(32));
  return { ...EMPTY_NOTICE, ...(n ?? {}) };
};

export const saveNotice = async (db: Db, tenantId: string, input: Notice): Promise<Notice> => {
  const text = input.text.trim().slice(0, 200);
  const linkLabel = input.linkLabel.trim().slice(0, 40);
  const href = input.href.trim() ? safeHref(input.href) : "";
  if (input.href.trim() && href === "#") throw new Error("The link must be a web address (https://…) or a path like /app.");
  if (input.enabled && !text) throw new Error("Write the message before switching the banner on.");
  const clean = { enabled: input.enabled, text, linkLabel, href };
  await setTenantConfig(db, tenantId, "notice", clean, Buffer.alloc(32));
  return clean;
};
