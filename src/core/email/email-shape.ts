/* Pure address checks. No Node imports, so the browser can run them before the server does. */
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const DOMAIN_SHAPE = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

export const normaliseEmail = (raw: string): string => raw.trim().toLowerCase();

/** The text after the last @, or "" . */
export const domainOf = (email: string): string => email.slice(email.lastIndexOf("@") + 1);

/** A message when the address cannot be right, or null. Shape only: one @, a dotted domain, no spaces, a sane length. */
export const formatProblem = (email: string): string | null => {
  if (!email || email.length > 191 || !EMAIL_SHAPE.test(email) || email.split("@").length !== 2) return "Enter a valid email address.";
  const [local, domain] = email.split("@") as [string, string];
  if (local.length > 64 || local.startsWith(".") || local.endsWith(".") || local.includes("..")) return "Enter a valid email address.";
  // internationalised domains are sent in their punycode form (xn--), which this shape accepts
  if (!DOMAIN_SHAPE.test(domain)) return "Enter a valid email address.";
  return null;
};
