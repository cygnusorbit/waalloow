import assert from "node:assert/strict";
import { test } from "node:test";
import { BULK_HARD_MAX, BulkInputError, parseBulkRows, rowLimit } from "./bulk-rules.ts";

test("rowLimit: none when not on the plan, plan number, capped, unlimited means the cap", () => {
  assert.equal(rowLimit(0), 0);
  assert.equal(rowLimit(10), 10);
  assert.equal(rowLimit(500), BULK_HARD_MAX);
  assert.equal(rowLimit(Number.POSITIVE_INFINITY), BULK_HARD_MAX);
});

test("parseBulkRows reads names with and without a logo address, comma or tab", () => {
  const rows = parseBulkRows('Acme\n"Beta, Inc", https://b.example/logo.png\nGamma\thttps://g.example/l.jpg\n', 10);
  assert.deepEqual(rows, [
    { brandName: "Acme", logoUrl: null },
    { brandName: "Beta, Inc", logoUrl: "https://b.example/logo.png" },
    { brandName: "Gamma", logoUrl: "https://g.example/l.jpg" },
  ]);
});

test("parseBulkRows skips a header line and refuses empty, long and too many rows", () => {
  assert.equal(parseBulkRows("name,logo\nAcme", 5).length, 1);
  assert.throws(() => parseBulkRows("  \n", 5), BulkInputError);
  assert.throws(() => parseBulkRows("x".repeat(81), 5), /80 characters/);
  assert.throws(() => parseBulkRows("a\nb\nc", 2), /2 rows/);
  assert.throws(() => parseBulkRows(", https://a.example/x.png", 5), /no brand name/);
});
