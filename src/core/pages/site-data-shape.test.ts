import assert from "node:assert/strict";
import { test } from "node:test";
import { readSiteData, standardFaq, wantsSiteShell, type SiteData } from "./site-data-shape.ts";

const site: SiteData = { siteName: "WaallooW", logoSrc: "", consentText: "", privacyUrl: "", termsUrl: "", freeTries: 5, retentionDays: 0, contactEmail: "", backdropPrice: "$4.99", freePrice: "$0.00", plans: [], credits: [], legal: { privacy: "", terms: "", cookies: "", generated: "" }, mailingLists: [] };

test("block metadata: read only when it carries site data", () => {
  assert.equal(readSiteData(undefined), null);
  assert.equal(readSiteData({}), null);
  assert.equal(readSiteData({ site })?.backdropPrice, "$4.99");
});

test("standard FAQ is made from the site data", () => {
  assert.ok(standardFaq(site).some((i) => i.answer.includes("$4.99")));
});

test("site header and footer: off unless the page asks for it, in either root shape", () => {
  assert.equal(wantsSiteShell(undefined), false);
  assert.equal(wantsSiteShell({}), false);
  assert.equal(wantsSiteShell({ props: { siteShell: "no" } }), false);
  assert.equal(wantsSiteShell({ props: { siteShell: "yes" } }), true);
  assert.equal(wantsSiteShell({ siteShell: "yes" }), true);
});
