import assert from "node:assert/strict";
import { test } from "node:test";
import { makeUnsubscribeToken, optinsToCsv, readUnsubscribeToken } from "./optins.ts";

const key = Buffer.alloc(32, 7);

test("unsubscribe token round-trips and is tied to tenant and email", () => {
  const t = makeUnsubscribeToken("tenant-1", "Ann@Example.com", key);
  assert.deepEqual(readUnsubscribeToken(t, key), { tenantId: "tenant-1", email: "ann@example.com" });
});

test("tampered, foreign-key and malformed tokens are refused", () => {
  const t = makeUnsubscribeToken("tenant-1", "ann@example.com", key);
  const [p, s] = t.split(".");
  const other = makeUnsubscribeToken("tenant-2", "ann@example.com", key).split(".")[0];
  assert.equal(readUnsubscribeToken(`${other}.${s}`, key), null);
  assert.equal(readUnsubscribeToken(`${p}.${s}x`, key), null);
  assert.equal(readUnsubscribeToken(t, Buffer.alloc(32, 8)), null);
  assert.equal(readUnsubscribeToken("garbage", key), null);
  assert.equal(readUnsubscribeToken(`${t}.more`, key), null);
});

test("CSV escapes quotes and neutralises spreadsheet formulas", () => {
  const csv = optinsToCsv([{ email: "=cmd@x.com", source: "signup", consentText: 'Say "hi"', createdAt: new Date("2026-01-01T00:00:00Z"), optedOutAt: null }]);
  const row = csv.split("\r\n")[1];
  assert.ok(row?.startsWith(`"'=cmd@x.com","subscribed"`));
  assert.ok(row?.includes('"Say ""hi"""'));
});
