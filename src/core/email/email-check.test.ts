import assert from "node:assert/strict";
import { test } from "node:test";
import { checkEmail, distance, formatProblem, isBlockedDomain, lookupDomain, parseDomainList, typoSuggestion, type DomainLookup } from "./email-check.ts";

const lookup = (mx: unknown, addr: unknown = []): DomainLookup => ({
  mx: async () => { if (mx instanceof Error) throw mx; return mx as { exchange: string; priority: number }[]; },
  address: async () => { if (addr instanceof Error) throw addr; return addr as string[]; },
});
const missing = Object.assign(new Error("x"), { code: "ENOTFOUND" });

test("the shape check refuses what cannot be an address", () => {
  for (const bad of ["", "a", "a@b", "a@b.c", "a b@c.com", "a@@c.com", ".a@c.com", "a..b@c.com", "a@-c.com", `${"x".repeat(65)}@c.com`]) assert.ok(formatProblem(bad), bad);
  for (const ok of ["a@c.com", "first.last+tag@sub.example.co.th", "a@xn--bcher-kva.de"]) assert.equal(formatProblem(ok), null, ok);
});

test("typo hints are given for near misses only", () => {
  assert.equal(typoSuggestion("sam@gmial.com"), "sam@gmail.com");
  assert.equal(typoSuggestion("sam@gmail.con"), "sam@gmail.com");
  assert.equal(typoSuggestion("sam@hotmial.com"), "sam@hotmail.com");
  assert.equal(typoSuggestion("sam@gmail.com"), null);
  assert.equal(typoSuggestion("sam@mycompany.com"), null);
  assert.equal(distance("kitten", "sitting"), 3);
});

test("blocked domains match the domain and its subdomains", () => {
  assert.equal(isBlockedDomain("mailinator.com", ["mailinator.com"]), true);
  assert.equal(isBlockedDomain("x.mailinator.com", ["mailinator.com"]), true);
  assert.equal(isBlockedDomain("notmailinator.com", ["mailinator.com"]), false);
  assert.equal(isBlockedDomain("a.com", []), false);
});

test("a typed domain list is read one per line and refuses nonsense", () => {
  assert.deepEqual(parseDomainList("Mailinator.com\n\n@yopmail.com\r\nmailinator.com"), ["mailinator.com", "yopmail.com"]);
  assert.throws(() => parseDomainList("not a domain"), /not a domain name/);
});

test("the domain lookup accepts slow or failing lookups and refuses only a missing domain", async () => {
  assert.equal(await lookupDomain("a.com", lookup([{ exchange: "mx.a.com", priority: 10 }])), "ok");
  assert.equal(await lookupDomain("a.com", lookup([], ["1.2.3.4"])), "ok");
  assert.equal(await lookupDomain("a.com", lookup(missing, missing)), "none");
  assert.equal(await lookupDomain("a.com", lookup([{ exchange: "", priority: 0 }])), "none");
  assert.equal(await lookupDomain("a.com", lookup(Object.assign(new Error("x"), { code: "ESERVFAIL" }))), "unknown");
  const slow: DomainLookup = { mx: () => new Promise(() => undefined), address: () => new Promise(() => undefined) };
  assert.equal(await lookupDomain("a.com", slow, 30), "unknown");
});

test("the whole check", async () => {
  const good = lookup([{ exchange: "mx", priority: 1 }]);
  assert.deepEqual(await checkEmail(" Sam@Example.com ", { blocked: [], lookup: good }), { ok: true, email: "sam@example.com" });
  assert.deepEqual(await checkEmail("sam@gmial.com", { blocked: [], lookup: good }), { ok: true, email: "sam@gmial.com", suggestion: "sam@gmail.com" });
  const blocked = await checkEmail("sam@mailinator.com", { blocked: ["mailinator.com"], lookup: good });
  assert.equal(blocked.ok, false);
  const gone = await checkEmail("sam@nope.example", { blocked: [], lookup: lookup(missing, missing) });
  assert.equal(gone.ok, false);
  assert.equal((await checkEmail("nope", { blocked: [], lookup: good })).ok, false);
});
