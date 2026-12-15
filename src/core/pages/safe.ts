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
export const RESERVED_SLUGS = ["admin", "app", "api", "login", "signup", "unsubscribe", "tenant", "p"];

export const validateSlug = (slug: string): string => {
  const s = slug.trim().toLowerCase();
  if (s.length < 1 || s.length > 100 || !SLUG_RE.test(s)) throw new Error("Use lowercase letters, numbers and single dashes.");
  if (RESERVED_SLUGS.includes(s)) throw new Error("That address is reserved.");
  return s;
};
