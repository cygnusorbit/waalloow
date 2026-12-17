import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { sitePages } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";
import { autoSlug, validateSlug } from "./safe.ts";
import { getTemplate } from "./templates.ts";

type Db = MySql2Database<Record<string, unknown>>;
export type PageData = { content: unknown[]; root: Record<string, unknown>; zones?: Record<string, unknown[]> };

const EMPTY: PageData = { content: [], root: {} };

const isDup = (e: unknown) => {
  const x = e as { code?: string; errno?: number; cause?: { code?: string; errno?: number } };
  return x?.code === "ER_DUP_ENTRY" || x?.errno === 1062 || x?.cause?.code === "ER_DUP_ENTRY" || x?.cause?.errno === 1062;
};

export const listPages = (db: Db, tenantId: string) => scoped(db, { tenantId }).select(sitePages).orderBy(desc(sitePages.updatedAt));

/** Deletes a page and its content. */
export const deletePage = async (db: Db, tenantId: string, id: string): Promise<void> => {
  const s = scoped(db, { tenantId });
  if (!(await s.select(sitePages, eq(sitePages.id, id)).limit(1))[0]) throw new Error("That page no longer exists. Reload the page.");
  await s.remove(sitePages, eq(sitePages.id, id));
};

export const getPage = async (db: Db, tenantId: string, id: string) =>
  (await scoped(db, { tenantId }).select(sitePages, eq(sitePages.id, id)).limit(1))[0] ?? null;

export const getPublishedBySlug = async (db: Db, tenantId: string, slug: string) =>
  (await scoped(db, { tenantId }).select(sitePages, and(eq(sitePages.slug, slug), eq(sitePages.published, true))).limit(1))[0] ?? null;

export const createPage = async (db: Db, tenantId: string, input: { title: string; slug: string; template?: string }): Promise<string> => {
  const title = input.title.trim();
  if (!title || title.length > 200) throw new Error("Give the page a title (up to 200 characters).");
  // A typed address must be free. A blank one is made from the title and gets -2, -3 ... when taken.
  const typed = input.slug.trim() !== "";
  const base = typed ? validateSlug(input.slug) : autoSlug(title);
  const id = randomUUID();
  const data = structuredClone(input.template ? getTemplate(input.template).data : EMPTY);
  for (let n = 1; ; n++) {
    try {
      await scoped(db, { tenantId }).insert(sitePages, { id, slug: n === 1 ? base : `${base}-${n}`, title, data, published: false });
      return id;
    } catch (e) {
      if (!isDup(e)) throw e;
      if (typed || n >= 20) throw new Error("A page with that address already exists.");
    }
  }
};

/** Changes a page's address. A blank address is made from the page title. Returns the address that was saved. */
export const setPageSlug = async (db: Db, tenantId: string, id: string, input: string): Promise<string> => {
  const page = await getPage(db, tenantId, id);
  if (!page) throw new Error("That page no longer exists. Reload the page.");
  const typed = input.trim() !== "";
  const base = typed ? validateSlug(input) : autoSlug(page.title);
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    try {
      await scoped(db, { tenantId }).update(sitePages, { slug }, eq(sitePages.id, id));
      return slug;
    } catch (e) {
      if (!isDup(e)) throw e;
      if (typed || n >= 20) throw new Error("A page with that address already exists.");
    }
  }
};

const MAX_BYTES = 500_000;

export const savePage = async (db: Db, tenantId: string, id: string, data: unknown, published: boolean) => {
  const text = JSON.stringify(data);
  if (text.length > MAX_BYTES) throw new Error("This page is too large to save.");
  const d = data as Partial<PageData>;
  if (!d || !Array.isArray(d.content)) throw new Error("Invalid page data.");
  await scoped(db, { tenantId }).update(sitePages, { data: d as PageData, published }, eq(sitePages.id, id));
};
