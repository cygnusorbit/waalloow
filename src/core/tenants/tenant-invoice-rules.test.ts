import assert from "node:assert/strict";
import { test } from "node:test";
import { canMarkPaid, canVoid, tenantInvoiceNumber } from "./tenant-invoice-rules.ts";

test("numbers are padded and carry the year", () => {
  assert.equal(tenantInvoiceNumber(2026, 7), "TI-2026-0007");
  assert.equal(tenantInvoiceNumber(2027, 12345), "TI-2027-12345");
});
test("only an issued invoice can change", () => {
  assert.equal(canMarkPaid("issued"), true);
  assert.equal(canMarkPaid("paid"), false);
  assert.equal(canVoid("paid"), false);
  assert.equal(canVoid("void"), false);
});
