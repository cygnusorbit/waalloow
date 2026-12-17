import assert from "node:assert/strict";
import { test } from "node:test";
import { getTemplate, PAGE_TEMPLATES } from "./templates.ts";

test("templates only use known blocks, have unique ids, and unknown keys fall back to blank", () => {
  const known = new Set(["Hero", "Section", "Features", "Cta", "CustomCode", "LandingHero", "LandingImpression", "LandingMeet", "LandingEngine", "LandingWhy", "LandingHow", "LandingGallery", "LandingFree", "LandingFooter", "PageHeading", "PricingCards", "Faq", "LegalText", "BackdropStyles", "SiteHeaderBar", "SiteFooterBar", "SignUpForm", "StartWizard"]) // keep in step with config.tsx;
  assert.ok(PAGE_TEMPLATES.length >= 3);
  for (const t of PAGE_TEMPLATES) {
    const ids = new Set<string>();
    for (const b of t.data.content as { type: string; props: { id: string } }[]) {
      assert.ok(known.has(b.type), `${t.key}: unknown block ${b.type}`);
      assert.ok(!ids.has(b.props.id));
      ids.add(b.props.id);
    }
  }
  assert.equal(getTemplate("nope").key, "blank");
});

test("the full landing template carries every Landing block with its default props", () => {
  const t = getTemplate("landing-full");
  assert.equal(t.key, "landing-full");
  const types = (t.data.content as { type: string }[]).map((b) => b.type);
  assert.deepEqual(types, ["LandingHero", "LandingImpression", "LandingMeet", "LandingEngine", "LandingWhy", "LandingHow", "LandingGallery", "LandingFree", "LandingFooter"]);
  const hero = (t.data.content[0] as { props: { pairs: unknown[]; id: string } }).props;
  assert.equal(hero.pairs.length, 3);
  assert.equal(hero.id, "LandingHero-1");
});
