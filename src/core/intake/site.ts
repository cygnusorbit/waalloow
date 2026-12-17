import { lookup } from "node:dns/promises";
import net from "node:net";

export class IntakeError extends Error {}

export type SiteInfo = { brandName: string | null; brandColor: string | null; logo: Buffer | null; logoUrl: string | null };

/** True for addresses a public website must never point us at (loopback, private, link-local, metadata...). */
export const isPrivateAddress = (ip: string): boolean => {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number) as [number, number];
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  if (v.startsWith("::ffff:")) return isPrivateAddress(v.slice(7));
  return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80");
};

export type Resolver = (host: string) => Promise<string[]>;
const defaultResolver: Resolver = async (host) => (await lookup(host, { all: true })).map((r) => r.address);

type Fetcher = (url: string, init: { redirect: "manual"; signal: AbortSignal; headers: Record<string, string> }) => Promise<Response>;

const MAX_HTML = 1_000_000;
const MAX_IMAGE = 2 * 1024 * 1024;

/** Reads a body but stops at `max` bytes. */
const readLimited = async (res: Response, max: number): Promise<Buffer> => {
  const reader = res.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  const chunks: Buffer[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > max) {
      await reader.cancel();
      throw new IntakeError("That file is too large.");
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
};

/** Fetches a public https page or image. Refuses private addresses, follows at most 3 redirects, caps size and time. */
const safeGet = async (raw: string, max: number, deps: { fetcher: Fetcher; resolve: Resolver }, hops = 0): Promise<{ body: Buffer; type: string; url: string }> => {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new IntakeError("That does not look like a web address.");
  }
  if (u.protocol !== "https:") throw new IntakeError("Please use an https:// address.");
  if (u.username || u.password) throw new IntakeError("That address is not allowed.");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  const addrs = net.isIP(host) ? [host] : await deps.resolve(host).catch(() => []);
  if (addrs.length === 0 || addrs.some(isPrivateAddress)) throw new IntakeError("We cannot read that address.");
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 8000);
  try {
    const res = await deps.fetcher(u.toString(), { redirect: "manual", signal: ctl.signal, headers: { "user-agent": "WaallooW-brand-reader/1.0", accept: "text/html,image/*" } });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc || hops >= 3) throw new IntakeError("Too many redirects.");
      return safeGet(new URL(loc, u).toString(), max, deps, hops + 1);
    }
    if (!res.ok) throw new IntakeError(`The site answered ${res.status}.`);
    return { body: await readLimited(res, max), type: res.headers.get("content-type") ?? "", url: u.toString() };
  } catch (e) {
    if (e instanceof IntakeError) throw e;
    throw new IntakeError("We could not reach that site.");
  } finally {
    clearTimeout(timer);
  }
};

const attr = (tag: string, name: string) => new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i").exec(tag)?.[2] ?? new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i").exec(tag)?.[3] ?? null;

const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

/** Pulls name, colour and logo candidates out of a page. */
export const parseSiteHtml = (html: string, base: string): { brandName: string | null; brandColor: string | null; logoCandidates: string[] } => {
  const metas = [...html.matchAll(/<meta\b[^>]*>/gi)].map((m) => m[0]);
  const links = [...html.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0]);
  const imgs = [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
  const meta = (key: string) => {
    const t = metas.find((m) => (attr(m, "property") ?? attr(m, "name") ?? "").toLowerCase() === key);
    return t ? decode(attr(t, "content") ?? "") || null : null;
  };
  const title = /<title[^>]*>([^<]{1,120})<\/title>/i.exec(html)?.[1];
  const brandName = (meta("og:site_name") ?? (title ? decode(title).split(/[|\-–—:]/)[0]!.trim() : null))?.slice(0, 80) || null;
  const color = meta("theme-color");
  const brandColor = color && /^#[0-9a-f]{6}$/i.test(color) ? color.toLowerCase() : null;
  const abs = (p: string | null) => {
    if (!p) return null;
    try {
      return new URL(decode(p), base).toString();
    } catch {
      return null;
    }
  };
  const logoImg = imgs.find((i) => /logo/i.test(`${attr(i, "src") ?? ""} ${attr(i, "alt") ?? ""} ${attr(i, "class") ?? ""} ${attr(i, "id") ?? ""}`));
  const icon = links.find((l) => /apple-touch-icon/i.test(attr(l, "rel") ?? "")) ?? links.find((l) => /\bicon\b/i.test(attr(l, "rel") ?? ""));
  const candidates = [abs(logoImg ? attr(logoImg, "src") : null), abs(meta("og:image")), abs(icon ? attr(icon, "href") : null), abs("/favicon.ico")].filter((x): x is string => !!x);
  return { brandName, brandColor, logoCandidates: [...new Set(candidates)] };
};

/**
 * "Scan my website": finds the company name, a brand colour and a logo from a public address.
 * `fetcher` and `resolve` can be replaced in tests.
 */
export const readSite = async (address: string, deps: { fetcher?: Fetcher; resolve?: Resolver } = {}): Promise<SiteInfo> => {
  const d = { fetcher: deps.fetcher ?? ((url, init) => fetch(url, init)), resolve: deps.resolve ?? defaultResolver };
  const raw = /^https?:\/\//i.test(address.trim()) ? address.trim() : `https://${address.trim()}`;
  const page = await safeGet(raw, MAX_HTML, d);
  const parsed = parseSiteHtml(page.body.toString("utf8"), page.url);
  let logo: Buffer | null = null;
  let logoUrl: string | null = null;
  for (const c of parsed.logoCandidates.slice(0, 4)) {
    try {
      const img = await safeGet(c, MAX_IMAGE, d);
      if (/^image\/(png|jpeg|webp|x-icon|vnd\.microsoft\.icon)/i.test(img.type) && img.body.length > 200) {
        logo = img.body;
        logoUrl = c;
        break;
      }
    } catch {
      /* try the next candidate */
    }
  }
  return { brandName: parsed.brandName, brandColor: parsed.brandColor, logo, logoUrl };
};

const IMAGE_TYPE = /^image\/(png|jpeg|webp|x-icon|vnd\.microsoft\.icon)/i;

/** Every picture on a page that could be its logo (up to 4), so the visitor can pick one. Same limits as readSite. */
export const readSiteLogoCandidates = async (address: string, deps: { fetcher?: Fetcher; resolve?: Resolver } = {}): Promise<{ brandName: string | null; brandColor: string | null; logos: { url: string; body: Buffer }[] }> => {
  const d = { fetcher: deps.fetcher ?? ((url, init) => fetch(url, init)), resolve: deps.resolve ?? defaultResolver };
  const raw = /^https?:\/\//i.test(address.trim()) ? address.trim() : `https://${address.trim()}`;
  const page = await safeGet(raw, MAX_HTML, d);
  const parsed = parseSiteHtml(page.body.toString("utf8"), page.url);
  const loaded = await Promise.all(
    parsed.logoCandidates.slice(0, 4).map(async (c) => {
      try {
        const img = await safeGet(c, MAX_IMAGE, d);
        return IMAGE_TYPE.test(img.type) && img.body.length > 200 ? { url: c, body: img.body } : null;
      } catch {
        return null; // this candidate did not load; the others may
      }
    }),
  );
  const logos = loaded.filter((l): l is { url: string; body: Buffer } => l !== null);
  return { brandName: parsed.brandName, brandColor: parsed.brandColor, logos };
};

/** Fetches one picture by its address with the same safety rules (https only, no private addresses, size and time limits). Null when it is not an image. */
export const readLogoAt = async (url: string, deps: { fetcher?: Fetcher; resolve?: Resolver } = {}): Promise<Buffer | null> => {
  const d = { fetcher: deps.fetcher ?? ((u, init) => fetch(u, init)), resolve: deps.resolve ?? defaultResolver };
  const img = await safeGet(url.trim(), MAX_IMAGE, d);
  return IMAGE_TYPE.test(img.type) && img.body.length > 200 ? img.body : null;
};
