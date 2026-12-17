import { promises as dns } from "node:dns";

/** Starting list of throwaway-mail domains. The Master edits the real list on "Blocked email domains"; a saved list replaces this one. */
export const DEFAULT_BLOCKED_EMAIL_DOMAINS: readonly string[] = [
  "mailinator.com", "guerrillamail.com", "guerrillamail.net", "sharklasers.com", "10minutemail.com", "tempmail.com", "temp-mail.org", "yopmail.com",
  "trashmail.com", "getnada.com", "throwawaymail.com", "maildrop.cc", "dispostable.com", "fakeinbox.com", "mintemail.com", "mailnesia.com",
  "moakt.com", "emailondeck.com", "spamgourmet.com", "tempail.com", "burnermail.io", "discard.email", "mohmal.com", "tmpmail.org",
];

/** Domains people mistype toward. A typo hint is only given when the domain is close to one of these and is not one of them. */
const COMMON_DOMAINS = [
  "gmail.com", "googlemail.com", "yahoo.com", "yahoo.co.uk", "yahoo.co.th", "hotmail.com", "hotmail.co.uk", "outlook.com", "live.com", "msn.com",
  "icloud.com", "me.com", "aol.com", "proton.me", "protonmail.com", "gmx.com", "mail.com", "qq.com", "163.com", "naver.com",
];

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DOMAIN_SHAPE = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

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

/** Edit distance between two short strings. */
export const distance = (a: string, b: string): number => {
  const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0]!;
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const up = prev[j]!;
      prev[j] = Math.min(prev[j]! + 1, prev[j - 1]! + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = up;
    }
  }
  return prev[b.length]!;
};

/** "Did you mean ...?": the address with the closest common domain, or null. Never changes a domain that is already a common one. */
export const typoSuggestion = (email: string): string | null => {
  const at = email.lastIndexOf("@");
  if (at < 1) return null;
  const domain = email.slice(at + 1);
  if (COMMON_DOMAINS.includes(domain)) return null;
  let best: { d: string; n: number } | null = null;
  for (const c of COMMON_DOMAINS) {
    const n = distance(domain, c);
    const limit = c.length >= 9 ? 2 : 1; // two slips (a swapped pair counts as two) for the longer names, one for the short ones
    if (n <= limit && (!best || n < best.n)) best = { d: c, n };
  }
  return best ? `${email.slice(0, at)}@${best.d}` : null;
};

/** True when the domain, or a parent of it, is on the list. */
export const isBlockedDomain = (domain: string, list: readonly string[]): boolean =>
  list.some((entry) => {
    const e = entry.trim().toLowerCase();
    return e !== "" && (domain === e || domain.endsWith(`.${e}`));
  });

/** Reads a typed list: one domain per line. Throws a message that is safe to show. */
export const parseDomainList = (raw: string, max = 2000): string[] => {
  const seen = new Set<string>();
  for (const line of raw.replace(/\r\n/g, "\n").split("\n")) {
    const d = line.trim().toLowerCase().replace(/^@/, "");
    if (!d) continue;
    if (!DOMAIN_SHAPE.test(d)) throw new Error(`"${line.trim().slice(0, 60)}" is not a domain name. Use one domain per line, like example.com.`);
    seen.add(d);
  }
  if (seen.size > max) throw new Error(`The list can hold at most ${max} domains.`);
  return [...seen];
};

export type DomainLookup = {
  mx: (domain: string) => Promise<{ exchange: string; priority: number }[]>;
  address: (domain: string) => Promise<string[]>;
};

const realLookup: DomainLookup = {
  mx: (d) => dns.resolveMx(d),
  address: async (d) => {
    const [a, b] = await Promise.allSettled([dns.resolve4(d), dns.resolve6(d)]);
    const out = [...(a.status === "fulfilled" ? a.value : []), ...(b.status === "fulfilled" ? b.value : [])];
    if (out.length === 0 && a.status === "rejected" && isMissing(a.reason) && b.status === "rejected" && isMissing(b.reason)) throw a.reason;
    if (out.length === 0 && a.status === "rejected" && !isMissing(a.reason)) throw a.reason;
    return out;
  },
};

const isMissing = (e: unknown): boolean => {
  const code = (e as { code?: string })?.code;
  return code === "ENOTFOUND" || code === "ENODATA";
};

const withTimeout = <T,>(p: Promise<T>, ms: number): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(Object.assign(new Error("timeout"), { code: "ETIMEOUT" })), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });

/**
 * "ok": the domain can receive mail. "none": the domain does not exist or says it takes no mail. "unknown": the lookup was slow or failed,
 * which is never held against the person (the emailed link proves the address in the end).
 */
export const lookupDomain = async (domain: string, lookup: DomainLookup = realLookup, timeoutMs = 2500): Promise<"ok" | "none" | "unknown"> => {
  try {
    const mx = await withTimeout(lookup.mx(domain), timeoutMs).catch((e) => {
      if (isMissing(e)) return [];
      throw e;
    });
    if (mx.length > 0) {
      // a single "." exchange is the "this domain takes no mail" signal (RFC 7505)
      return mx.length === 1 && (mx[0]!.exchange === "" || mx[0]!.exchange === ".") ? "none" : "ok";
    }
    const addr = await withTimeout(lookup.address(domain), timeoutMs).catch((e) => {
      if (isMissing(e)) return [];
      throw e;
    });
    return addr.length > 0 ? "ok" : "none";
  } catch {
    return "unknown";
  }
};

export type EmailCheck = { ok: true; email: string; suggestion?: string } | { ok: false; error: string };

/** The whole check: shape, blocked domains, the domain lookup, then a typo hint. The hint does not block; the caller decides what to do with it. */
export const checkEmail = async (raw: string, opts: { blocked: readonly string[]; lookup?: DomainLookup; timeoutMs?: number }): Promise<EmailCheck> => {
  const email = normaliseEmail(raw);
  const bad = formatProblem(email);
  if (bad) return { ok: false, error: bad };
  const domain = domainOf(email);
  if (isBlockedDomain(domain, opts.blocked)) return { ok: false, error: "Please use a permanent email address. Temporary mailboxes are not accepted." };
  const found = await lookupDomain(domain, opts.lookup, opts.timeoutMs);
  if (found === "none") return { ok: false, error: `We could not find a mail server for ${domain}. Check the part after the @.` };
  const suggestion = typoSuggestion(email);
  return suggestion ? { ok: true, email, suggestion } : { ok: true, email };
};
