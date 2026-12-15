import { promises as dns } from "node:dns";

export type CheckStatus = "ok" | "warn" | "missing" | "skipped" | "error";
export type CheckResult = { status: CheckStatus; summary: string; record?: string };
export type DomainCheck = { domain: string; spf: CheckResult; dkim: CheckResult; dmarc: CheckResult };
export type TxtResolver = (name: string) => Promise<string[][]>;

export class DomainCheckError extends Error {}

const DOMAIN = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const SELECTOR = /^[a-z0-9]([a-z0-9._-]{0,62}[a-z0-9])?$/i;

/** The domain of a sender address, or a bare domain, lower-cased. Throws DomainCheckError when it is not a domain. */
export const domainFrom = (input: string): string => {
  const d = (input.includes("@") ? input.slice(input.lastIndexOf("@") + 1) : input).trim().toLowerCase().replace(/\.$/, "");
  if (!DOMAIN.test(d)) throw new DomainCheckError("Enter a domain such as example.com, or a sender address.");
  return d;
};

/** A name with no record answers ENOTFOUND or ENODATA: that is "none", not an error. */
const lookup = async (resolve: TxtResolver, name: string): Promise<string[] | "error"> => {
  try {
    return (await resolve(name)).map((parts) => parts.join(""));
  } catch (e) {
    const code = (e as { code?: string }).code;
    return code === "ENOTFOUND" || code === "ENODATA" ? [] : "error";
  }
};

const errorResult = (what: string): CheckResult => ({ status: "error", summary: `Could not look up the ${what} record just now. Try again in a minute.` });

export const checkSpf = (records: string[] | "error"): CheckResult => {
  if (records === "error") return errorResult("SPF");
  const spf = records.filter((r) => /^v=spf1(\s|$)/i.test(r.trim()));
  if (spf.length === 0) return { status: "missing", summary: "No SPF record. Add a TXT record on the domain that lists who may send its email (your mail provider shows the exact text), or mail may land in spam." };
  if (spf.length > 1) return { status: "warn", summary: "There is more than one SPF record. A domain may have only one: merge them into a single record.", record: spf[0] };
  const record = spf[0]!.trim();
  const all = /\s([+\-~?]?)all\s*$/i.exec(record)?.[1];
  if (all === undefined) return { status: "warn", summary: "The SPF record has no \"all\" ending. End it with ~all or -all so other senders are not trusted.", record };
  if (all === "+" || all === "?") return { status: "warn", summary: "The SPF record lets any sender through. End it with ~all or -all.", record };
  return { status: "ok", summary: "SPF is set up.", record };
};

export const checkDkim = (records: string[] | "error", selector: string): CheckResult => {
  if (!selector) return { status: "skipped", summary: "Type the DKIM selector your mail provider gave you to check it (for Google Workspace it is usually \"google\")." };
  if (records === "error") return errorResult("DKIM");
  const dkim = records.find((r) => /v=DKIM1/i.test(r) || /(^|;)\s*p=/i.test(r));
  if (!dkim) return { status: "missing", summary: `No DKIM key found for the selector "${selector}". Turn on DKIM signing with your mail provider and publish the key it gives you, or check the selector spelling.` };
  if (/(^|;)\s*p=\s*(;|$)/i.test(dkim)) return { status: "warn", summary: "The DKIM key is empty, which means it was revoked. Publish a new key.", record: dkim };
  return { status: "ok", summary: "DKIM key found.", record: dkim };
};

export const checkDmarc = (records: string[] | "error"): CheckResult => {
  if (records === "error") return errorResult("DMARC");
  const rec = records.find((r) => /^v=DMARC1\s*;?/i.test(r.trim()));
  if (!rec) return { status: "missing", summary: "No DMARC record. Add a TXT record on _dmarc with at least v=DMARC1; p=none; rua=mailto:you@yourdomain so you receive reports." };
  const policy = /(?:^|;)\s*p\s*=\s*(none|quarantine|reject)/i.exec(rec)?.[1]?.toLowerCase();
  if (!policy) return { status: "warn", summary: "The DMARC record has no valid policy (p=).", record: rec };
  if (policy === "none") return { status: "warn", summary: "DMARC is on in report-only mode (p=none). Fine to start; move to quarantine or reject once reports look clean.", record: rec };
  return { status: "ok", summary: `DMARC is set up (p=${policy}).`, record: rec };
};

export const defaultResolver: TxtResolver = (name) => dns.resolveTxt(name);

/** Looks up SPF, DKIM (when a selector is given) and DMARC for a domain. Never throws for a missing record. */
export const checkDomain = async (input: string, selectorInput: string, resolve: TxtResolver = defaultResolver): Promise<DomainCheck> => {
  const domain = domainFrom(input);
  const selector = selectorInput.trim();
  if (selector && !SELECTOR.test(selector)) throw new DomainCheckError("The selector can only use letters, digits, dots, dashes and underscores.");
  const [spf, dkim, dmarc] = await Promise.all([
    lookup(resolve, domain),
    selector ? lookup(resolve, `${selector}._domainkey.${domain}`) : Promise.resolve([] as string[]),
    lookup(resolve, `_dmarc.${domain}`),
  ]);
  return { domain, spf: checkSpf(spf), dkim: checkDkim(dkim, selector), dmarc: checkDmarc(dmarc) };
};
