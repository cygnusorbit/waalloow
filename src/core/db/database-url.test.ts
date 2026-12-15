import assert from "node:assert/strict";
import { test } from "node:test";
import { assertDatabaseUrl } from "./database-url.ts";

test("accepts a full mysql URL", () => {
  assert.doesNotThrow(() => assertDatabaseUrl("mysql://user:pass@127.0.0.1:3306/waalloow"));
});

test("rejects a bare host name", () => {
  assert.throws(() => assertDatabaseUrl("srv2050.hstgr.io"), /full connection URL/);
});

test("rejects another scheme", () => {
  assert.throws(() => assertDatabaseUrl("postgres://u:p@h:5432/db"), /mysql:\/\//);
});

test("rejects a missing database name", () => {
  assert.throws(() => assertDatabaseUrl("mysql://user:pass@host:3306"), /database name/);
});

test("rejects a missing user name", () => {
  assert.throws(() => assertDatabaseUrl("mysql://host:3306/db"), /user name/);
});
