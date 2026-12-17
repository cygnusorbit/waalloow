import { slugify } from "../../components/slugify.ts";
import { BUILDER_PATHS, RESERVED_PATHS } from "../site/reserved-paths.ts";

/** Page-builder links may only be web or same-site addresses. Blocks javascript:, data: and the like. */
export const safeHref = (raw: unknown): string => {
  if (typeof raw !== "string") return "#";
  const v = raw.trim();
  if (v.startsWith("/") && !v.startsWith("//")) return v;
  if (/^https?:\/\//i.test(v)) return v;
  if (/^mailto:/i.test(v)) return v;
  return "#";
};

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const RESERVED_SLUGS = RESERVED_PATHS.filter((p) => !BUILDER_PATHS.includes(p)).map((p) => p.slice(1)).filter((s) => SLUG_RE.test(s));

/** True when one URL segment could be the address of a builder page (so the proxy should look for a page). */
export const isPageAddress = (segment: string): boolean => segment.length <= 100 && SLUG_RE.test(segment) && !RESERVED_SLUGS.includes(segment);

/** The address made from a page title when nobody types one. Never empty, never reserved. */
export const autoSlug = (title: string): string => {
  const s = slugify(title, 90);
  if (!s) return "page";
  return RESERVED_SLUGS.includes(s) ? `${s}-page` : s;
};

export const validateSlug = (slug: string): string => {
  const s = slug.trim().toLowerCase();
  if (s.length < 1 || s.length > 100 || !SLUG_RE.test(s)) throw new Error("Use lowercase letters, numbers and single dashes.");
  if (RESERVED_SLUGS.includes(s)) throw new Error("That address is reserved.");
  return s;
};
