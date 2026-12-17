import assert from "node:assert/strict";
import { test } from "node:test";
import { isPageAddress, safeHref } from "./safe.ts";
import { defaultFooter, defaultHeader, isShellSlug, shellContent, SHELL_SLUGS } from "./shell-pages.ts";
import { getTemplate } from "./templates.ts";

test("the header and footer addresses are valid page addresses but are never shown as pages", () => {
  assert.ok(isPageAddress(SHELL_SLUGS.header) && isPageAddress(SHELL_SLUGS.footer));
  assert.ok(isShellSlug("site-header") && isShellSlug("site-footer"));
  assert.ok(!isShellSlug("pricing") && !isShellSlug("home"));
});

test("an empty or missing header page leaves the built-in one", () => {
  assert.equal(shellContent(null), null);
  assert.equal(shellContent({ content: [], root: {} }), null);
  assert.equal(shellContent({ root: {} }), null);
  assert.ok(shellContent({ content: [{ type: "SiteHeaderBar", props: {} }] }));
});

test("starting content matches the built-in links and every link is a safe address", () => {
  const h = defaultHeader();
  const f = defaultFooter("", "");
  assert.deepEqual(h.links.map((l) => l.label), ["Pricing", "Free backgrounds", "Log in"]);
  assert.deepEqual(f.links.map((l) => l.href).slice(3), ["/privacy", "/terms", "/cookies", "/generated-content-terms"]);
  for (const l of [...h.links, ...f.links, { label: "", href: h.buttonHref }]) assert.notEqual(safeHref(l.href), "#", l.href);
  assert.equal(defaultFooter("https://example.com/p", "").links[3].href, "https://example.com/p");
});

test("the Site header and Site footer templates hold one bar block each", () => {
  assert.deepEqual((getTemplate("site-header").data.content as { type: string }[]).map((b) => b.type), ["SiteHeaderBar"]);
  assert.deepEqual((getTemplate("site-footer").data.content as { type: string }[]).map((b) => b.type), ["SiteFooterBar"]);
});
