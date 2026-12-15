import assert from "node:assert/strict";
import { test } from "node:test";
import { absoluteTarget, validateTarget } from "./funnel.ts";
import { NotificationError, ruleApplies, validateRule, variantFor, type Rule, type RuleInput, type Variant } from "./notifications.ts";
import { signBody } from "../ghl/inbound.ts";

const base: RuleInput = { name: " Upgrade  nudge ", audience: "free", trigger: "always", triggerValue: 0, variants: [{ text: "Go Pro", ctaLabel: "See plans", href: "/app/plan" }], frequencyHours: 24, startsAt: null, endsAt: null };

test("validateRule: cleans the name and keys the messages a, b, c", () => {
  const r = validateRule({ ...base, variants: [...base.variants, { text: "Second", ctaLabel: "", href: "" }, { text: "  ", ctaLabel: "", href: "" }] });
  assert.equal(r.name, "Upgrade nudge");
  assert.deepEqual(r.variants.map((v) => v.key), ["a", "b"]);
});

test("validateRule: refuses bad input with a message", () => {
  const bad = (patch: Partial<RuleInput>) => assert.throws(() => validateRule({ ...base, ...patch }), NotificationError);
  bad({ name: "" });
  bad({ frequencyHours: 0 });
  bad({ trigger: "credits_low", triggerValue: 0 });
  bad({ variants: [{ text: "", ctaLabel: "", href: "" }] });
  bad({ variants: [{ text: "x", ctaLabel: "Go", href: "" }] });
  bad({ variants: [{ text: "x", ctaLabel: "Go", href: "javascript:alert(1)" }] });
  bad({ startsAt: new Date(2026, 1, 2), endsAt: new Date(2026, 1, 1) });
  bad({ variants: Array.from({ length: 5 }, (_, i) => ({ text: `m${i}`, ctaLabel: "", href: "" })) });
});

const rule = (over: Partial<Rule> = {}): Rule => ({ id: "r1", tenantId: "t", name: "n", audience: "free", trigger: "always", triggerValue: 0, variants: [{ key: "a", text: "x", ctaLabel: "", href: "" }], frequencyHours: 24, startsAt: null, endsAt: null, enabled: true, createdAt: new Date(), ...over });
const ctx = { userId: "u", isPaid: false, credits: 10, accountCreatedAt: new Date("2026-01-01T00:00:00Z"), now: new Date("2026-01-03T00:00:00Z") };

test("ruleApplies: audience, trigger and dates", () => {
  assert.equal(ruleApplies(rule(), ctx), true);
  assert.equal(ruleApplies(rule({ enabled: false }), ctx), false);
  assert.equal(ruleApplies(rule(), { ...ctx, isPaid: true }), false);
  assert.equal(ruleApplies(rule({ audience: "paid" }), ctx), false);
  assert.equal(ruleApplies(rule({ trigger: "credits_low", triggerValue: 5 }), ctx), false);
  assert.equal(ruleApplies(rule({ trigger: "credits_low", triggerValue: 10 }), ctx), true);
  assert.equal(ruleApplies(rule({ trigger: "new_signup", triggerValue: 1 }), ctx), false);
  assert.equal(ruleApplies(rule({ trigger: "new_signup", triggerValue: 3 }), ctx), true);
  assert.equal(ruleApplies(rule({ startsAt: new Date("2026-02-01T00:00:00Z") }), ctx), false);
  assert.equal(ruleApplies(rule({ endsAt: new Date("2026-01-02T00:00:00Z") }), ctx), false);
});

test("variantFor: sticky per person, and both messages are used across people", () => {
  const vs: Variant[] = [{ key: "a", text: "A", ctaLabel: "", href: "" }, { key: "b", text: "B", ctaLabel: "", href: "" }];
  assert.equal(variantFor("r", "u1", vs).key, variantFor("r", "u1", vs).key);
  const seen = new Set(Array.from({ length: 60 }, (_, i) => variantFor("r", `user-${i}`, vs).key));
  assert.deepEqual([...seen].sort(), ["a", "b"]);
});

test("funnel targets: only https links or paths on this site", () => {
  assert.equal(validateTarget("", "x"), "");
  assert.equal(validateTarget(" /app/plan ", "x"), "/app/plan");
  assert.equal(validateTarget("https://example.com/thanks", "x"), "https://example.com/thanks");
  for (const bad of ["http://example.com", "javascript:alert(1)", "//evil.com", "/a b", "ftp://x.y"]) assert.throws(() => validateTarget(bad, "x"), /./, bad);
  assert.equal(absoluteTarget("/app/plan", "https://site.test/"), "https://site.test/app/plan");
  assert.equal(absoluteTarget("https://other.test/x", "https://site.test"), "https://other.test/x");
});

test("signBody: sha256= plus a stable HMAC", () => {
  const a = signBody("secret", "{}");
  assert.match(a, /^sha256=[0-9a-f]{64}$/);
  assert.equal(a, signBody("secret", "{}"));
  assert.notEqual(a, signBody("secret2", "{}"));
});
