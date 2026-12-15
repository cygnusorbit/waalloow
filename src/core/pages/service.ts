import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { sitePages } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";
import { validateSlug } from "./safe.ts";
import { getTemplate } from "./templates.ts";

type Db = MySql2Database<Record<string, unknown>>;
export type PageData = { content: unknown[]; root: Record<string, unknown>; zones?: Record<string, unknown[]> };

const EMPTY: PageData = { content: [], root: {} };

const isDup = (e: unknown) => {
  const x = e as { code?: string; errno?: number; cause?: { code?: string; errno?: number } };
  return x?.code === "ER_DUP_ENTRY" || x?.errno === 1062 || x?.cause?.code === "ER_DUP_ENTRY" || x?.cause?.errno === 1062;
};

export const listPages = (db: Db, tenantId: string) => scoped(db, { tenantId }).select(sitePages).orderBy(desc(sitePages.updatedAt));

export const getPage = async (db: Db, tenantId: string, id: string) =>
  (await scoped(db, { tenantId }).select(sitePages, eq(sitePages.id, id)).limit(1))[0] ?? null;

export const getPublishedBySlug = async (db: Db, tenantId: string, slug: string) =>
  (await scoped(db, { tenantId }).select(sitePages, and(eq(sitePages.slug, slug), eq(sitePages.published, true))).limit(1))[0] ?? null;

export const createPage = async (db: Db, tenantId: string, input: { title: string; slug: string; template?: string }): Promise<string> => {
  const title = input.title.trim();
  if (!title || title.length > 200) throw new Error("Give the page a title (up to 200 characters).");
  const slug = validateSlug(input.slug);
  const id = randomUUID();
  try {
    await scoped(db, { tenantId }).insert(sitePages, { id, slug, title, data: structuredClone(input.template ? getTemplate(input.template).data : EMPTY), published: false });
  } catch (e) {
    if (isDup(e)) throw new Error("A page with that address already exists.");
    throw e;
  }
  return id;
};

const MAX_BYTES = 500_000;

export const savePage = async (db: Db, tenantId: string, id: string, data: unknown, published: boolean) => {
  const text = JSON.stringify(data);
  if (text.length > MAX_BYTES) throw new Error("This page is too large to save.");
  const d = data as Partial<PageData>;
  if (!d || !Array.isArray(d.content)) throw new Error("Invalid page data.");
  await scoped(db, { tenantId }).update(sitePages, { data: d as PageData, published }, eq(sitePages.id, id));
};
