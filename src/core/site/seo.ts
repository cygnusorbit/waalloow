import type { MySql2Database } from "drizzle-orm/mysql2";
import { patchExtra, readExtra } from "./extra.ts";

type Db = MySql2Database<Record<string, unknown>>;
export class SeoError extends Error {}

export type SeoSettings = { title: string; description: string; imageUrl: string; indexing: boolean };
export const DEFAULT_SEO: SeoSettings = { title: "", description: "", imageUrl: "", indexing: true };

const isAddress = (u: string) => u === "" || (u.startsWith("https://") && !/\s/.test(u)) || (u.startsWith("/") && !u.startsWith("//") && !/\s/.test(u));

export const validateSeo = (raw: { title: string; description: string; imageUrl: string; indexing: boolean }): SeoSettings => {
  const title = raw.title.trim();
  const description = raw.description.trim();
  const imageUrl = raw.imageUrl.trim();
  if (title.length > 70) throw new SeoError("The site title can be at most 70 characters.");
  if (description.length > 200) throw new SeoError("The description can be at most 200 characters.");
  if (!isAddress(imageUrl) || imageUrl.length > 255) throw new SeoError("The share image address must start with https:// or /.");
  return { title, description, imageUrl, indexing: raw.indexing };
};

export const getSeo = async (db: Db, tenantId: string): Promise<SeoSettings> => {
  const s = ((await readExtra(db, tenantId)).seo ?? {}) as Partial<SeoSettings>;
  return {
    title: typeof s.title === "string" ? s.title : "",
    description: typeof s.description === "string" ? s.description : "",
    imageUrl: typeof s.imageUrl === "string" ? s.imageUrl : "",
    indexing: s.indexing !== false,
  };
};

export const saveSeo = (db: Db, tenantId: string, s: SeoSettings) => patchExtra(db, tenantId, "seo", s);

/** robots.txt body. With indexing off, everything is closed to crawlers. */
export const robotsTxt = (origin: string, indexing: boolean): string =>
  indexing
    ? `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /app\nDisallow: /api\n\nSitemap: ${origin}/sitemap.xml\n`
    : "User-agent: *\nDisallow: /\n";

const xml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c] as string);

/** sitemap.xml body: the public pages plus the published pages made in the page editor. */
export const sitemapXml = (origin: string, paths: string[]): string =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((p) => `  <url><loc>${xml(origin + p)}</loc></url>`).join("\n")}\n</urlset>\n`;
