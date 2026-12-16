import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_LOCALE, formatDate, formatMoney, localeFrom } from "../settings/locale.ts";
import { BrandImageError, sniffImage, validateBrandImage } from "./brand.ts";
import { LEGAL_KINDS, LegalPageError, starterText, validateLegalPageText } from "./legal-pages.ts";
import { isReservedPath, RedirectError, validateRedirect } from "./redirects.ts";
import { robotsTxt, SeoError, sitemapXml, validateSeo } from "./seo.ts";

test("legal pages: starter wording names the site and contact; text is capped", () => {
  for (const k of LEGAL_KINDS) {
    const t = starterText(k, { name: "Acme", email: "hi@acme.test" });
    assert.ok(t.includes("Acme") && t.includes("hi@acme.test"), k);
  }
  assert.ok(starterText("privacy", { name: "", email: "" }).includes("this site"));
  assert.ok(starterText("privacy", { name: "", email: "" }).includes("Headshots. A photo you upload"));
  assert.equal(validateLegalPageText("  a\r\nb  "), "a\nb");
  assert.throws(() => validateLegalPageText("x".repeat(30001)), LegalPageError);
});

test("SEO: limits, address check, robots and sitemap", () => {
  const ok = validateSeo({ title: " Shop ", description: "d", imageUrl: "https://x.test/a.jpg", indexing: false });
  assert.deepEqual(ok, { title: "Shop", description: "d", imageUrl: "https://x.test/a.jpg", indexing: false });
  for (const bad of [{ title: "x".repeat(71), description: "", imageUrl: "" }, { title: "", description: "x".repeat(201), imageUrl: "" }, { title: "", description: "", imageUrl: "http://x.test/a.jpg" }, { title: "", description: "", imageUrl: "//evil.test/a.jpg" }]) {
    assert.throws(() => validateSeo({ ...bad, indexing: true }), SeoError);
  }
  assert.ok(robotsTxt("https://x.test", true).includes("Sitemap: https://x.test/sitemap.xml") && robotsTxt("https://x.test", true).includes("Disallow: /admin"));
  assert.equal(robotsTxt("https://x.test", false), "User-agent: *\nDisallow: /\n");
  const xml = sitemapXml("https://x.test", ["/", "/p/a&b"]);
  assert.ok(xml.includes("<loc>https://x.test/</loc>") && xml.includes("<loc>https://x.test/p/a&amp;b</loc>"));
});

test("redirects: a path on this site to a path or https address; reserved and looping ones are refused", () => {
  assert.deepEqual(validateRedirect({ fromPath: " /old ", toUrl: "/new", permanent: true }), { fromPath: "/old", toUrl: "/new", permanent: true });
  assert.equal(validateRedirect({ fromPath: "/a/b", toUrl: "https://x.test/y", permanent: false }).permanent, false);
  for (const bad of [
    { fromPath: "old", toUrl: "/new" }, { fromPath: "/", toUrl: "/new" }, { fromPath: "//evil.test", toUrl: "/new" }, { fromPath: "/a b", toUrl: "/new" }, { fromPath: "/a?x=1", toUrl: "/new" },
    { fromPath: "/pricing", toUrl: "/new" }, { fromPath: "/admin/x", toUrl: "/new" }, { fromPath: "/old", toUrl: "http://x.test" }, { fromPath: "/old", toUrl: "//evil.test" }, { fromPath: "/old", toUrl: "javascript:alert(1)" }, { fromPath: "/old", toUrl: "/old" },
  ]) assert.throws(() => validateRedirect({ ...bad, permanent: true }), RedirectError, JSON.stringify(bad));
  assert.ok(isReservedPath("/api/x") && isReservedPath("/p/slug") && !isReservedPath("/old-page") && !isReservedPath("/pricing-old"));
});

test("brand pictures: the type is read from the bytes, SVG and fakes are refused, sizes are capped", () => {
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(20)]);
  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(20)]);
  const webp = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBP"), Buffer.alloc(8)]);
  const ico = Buffer.concat([Buffer.from([0, 0, 1, 0]), Buffer.alloc(20)]);
  assert.deepEqual([sniffImage(png), sniffImage(jpg), sniffImage(webp), sniffImage(ico)], ["image/png", "image/jpeg", "image/webp", "image/x-icon"]);
  assert.equal(validateBrandImage("favicon", ico), "image/x-icon");
  assert.throws(() => validateBrandImage("logo", ico), BrandImageError);
  assert.throws(() => validateBrandImage("logo", Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>x</script></svg>')), BrandImageError);
  assert.throws(() => validateBrandImage("logo", Buffer.from("GIF89a")), BrandImageError);
  assert.throws(() => validateBrandImage("logo", Buffer.alloc(0)), BrandImageError);
  assert.throws(() => validateBrandImage("favicon", Buffer.concat([png, Buffer.alloc(100_001)])), BrandImageError);
  assert.equal(validateBrandImage("logo", Buffer.concat([png, Buffer.alloc(400_000)])), "image/png");
});

test("locale: language, time zone and currency shape the text; bad values fall back", () => {
  assert.deepEqual(localeFrom({ language: "", timezone: "" }), DEFAULT_LOCALE);
  assert.deepEqual(localeFrom({ language: "not a language!!", timezone: "Asia/Bangkok" }), { language: "en", timezone: "Asia/Bangkok" });
  assert.equal(formatMoney(1999, "USD", { language: "en", timezone: "UTC" }), "$19.99");
  assert.equal(formatMoney(500, "JPY", { language: "en", timezone: "UTC" }), "¥500");
  assert.match(formatMoney(1999, "EUR", { language: "de", timezone: "UTC" }), /^19,99\s€$/);
  assert.equal(formatMoney(100, "XXXX", DEFAULT_LOCALE), "1.00 XXXX");
  const d = new Date("2026-12-15T20:00:00Z");
  assert.equal(formatDate(d, { language: "en", timezone: "UTC" }), "Dec 15, 2026");
  assert.equal(formatDate(d, { language: "en", timezone: "Asia/Bangkok" }), "Dec 16, 2026", "03:00 the next day in Bangkok");
  assert.equal(formatDate(d, { language: "en", timezone: "Not/AZone" }), "2026-12-15");
});
