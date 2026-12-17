import assert from "node:assert/strict";
import { test } from "node:test";
import { IntakeError, isPrivateAddress, parseSiteHtml, readLogoAt, readSite, readSiteLogoCandidates } from "./site.ts";

const pub = async () => ["93.184.216.34"];

test("private and local addresses are blocked", () => {
  for (const ip of ["127.0.0.1", "10.0.0.5", "192.168.1.1", "172.16.0.1", "169.254.169.254", "::1", "fd00::1", "::ffff:127.0.0.1"]) assert.equal(isPrivateAddress(ip), true, ip);
  for (const ip of ["93.184.216.34", "8.8.8.8", "2606:4700::1111"]) assert.equal(isPrivateAddress(ip), false, ip);
});

test("parseSiteHtml finds name, colour and logo candidates", () => {
  const html = `<html><head><title>Acme Corp | Home</title><meta name="theme-color" content="#336699"><meta property="og:image" content="/og.png"><link rel="apple-touch-icon" href="/touch.png"></head><body><img class="site-logo" src="/logo.png" alt="Acme"></body></html>`;
  const r = parseSiteHtml(html, "https://acme.test/");
  assert.equal(r.brandName, "Acme Corp");
  assert.equal(r.brandColor, "#336699");
  assert.equal(r.logoCandidates[0], "https://acme.test/logo.png");
  assert.ok(r.logoCandidates.includes("https://acme.test/og.png"));
});

test("readSite reads a page and its logo, using a fake network", async () => {
  const png = Buffer.alloc(400, 1);
  const fetcher = async (url: string) => {
    if (url.endsWith("/logo.png")) return new Response(png, { headers: { "content-type": "image/png" } });
    return new Response('<title>Acme</title><img src="/logo.png" alt="logo">', { headers: { "content-type": "text/html" } });
  };
  const info = await readSite("acme.test", { fetcher, resolve: pub });
  assert.equal(info.brandName, "Acme");
  assert.equal(info.logo?.length, 400);
});

test("readSite refuses http, private hosts, and redirects to private hosts", async () => {
  await assert.rejects(readSite("http://acme.test", { resolve: pub, fetcher: async () => new Response("") }), /https/);
  await assert.rejects(readSite("https://internal.test", { resolve: async () => ["10.0.0.1"], fetcher: async () => new Response("") }), IntakeError);
  await assert.rejects(readSite("https://127.0.0.1/x", { resolve: pub, fetcher: async () => new Response("") }), IntakeError);
  let n = 0;
  const redirecting = async () => (n++ === 0 ? new Response(null, { status: 302, headers: { location: "https://evil.test/" } }) : new Response(""));
  const resolve = async (h: string) => (h === "evil.test" ? ["169.254.169.254"] : ["93.184.216.34"]);
  await assert.rejects(readSite("https://acme.test", { resolve, fetcher: redirecting }), IntakeError);
});

test("readSiteLogoCandidates returns every picture that loads, and readLogoAt refuses a private address", async () => {
  const png = Buffer.alloc(400, 1);
  const fetcher = async (url: string) => {
    if (url.endsWith("/logo.png") || url.endsWith("/og.png")) return new Response(png, { headers: { "content-type": "image/png" } });
    if (url.endsWith("/favicon.ico")) return new Response("nope", { status: 404 });
    return new Response('<title>Acme</title><meta property="og:image" content="/og.png"><img src="/logo.png" alt="logo">', { headers: { "content-type": "text/html" } });
  };
  const r = await readSiteLogoCandidates("acme.test", { fetcher, resolve: pub });
  assert.deepEqual(r.logos.map((l) => l.url), ["https://acme.test/logo.png", "https://acme.test/og.png"]);
  assert.equal((await readLogoAt("https://acme.test/logo.png", { fetcher, resolve: pub }))?.length, 400);
  await assert.rejects(() => readLogoAt("https://internal.test/logo.png", { fetcher, resolve: async () => ["10.0.0.1"] }), IntakeError);
});
