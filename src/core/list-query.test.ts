import assert from "node:assert/strict";
import { test } from "node:test";
import { listHref, matchesSearch, paginate, parseListQuery } from "./list-query.ts";

test("the address is read safely and rebuilt without defaults", () => {
  const q = parseListQuery(new URLSearchParams("q=%20acme%20&type=white_label&state=&per=25&page=3&junk=1"), ["type", "state"]);
  assert.deepEqual(q, { q: "acme", filters: { type: "white_label" }, per: 25, page: 3 });
  assert.equal(listHref("/admin/tenants", q, 2), "/admin/tenants?q=acme&type=white_label&per=25&page=2");
  const bad = parseListQuery(new URLSearchParams("per=7&page=-2"));
  assert.deepEqual([bad.per, bad.page, bad.q], [10, 1, undefined]);
  assert.equal(listHref("/x", bad), "/x");
});

test("paging gives the slice and the 'Showing' numbers", () => {
  const rows = Array.from({ length: 25 }, (_, i) => i);
  assert.deepEqual(paginate(rows, { page: 3, per: 10 }), { rows: [20, 21, 22, 23, 24], total: 25, page: 3, pages: 3, from: 21, to: 25 });
  assert.equal(paginate(rows, { page: 9, per: 10 }).page, 3, "a page past the end is pulled back");
  assert.deepEqual(paginate([], { page: 1, per: 10 }), { rows: [], total: 0, page: 1, pages: 1, from: 0, to: 0 });
});

test("search ignores case and empty fields", () => {
  assert.equal(matchesSearch(undefined, "x"), true);
  assert.equal(matchesSearch("ACME", "Acme Co", null), true);
  assert.equal(matchesSearch("zzz", "Acme", undefined), false);
});
