import assert from "node:assert/strict";
import { test } from "node:test";
import { describeDbError } from "./describe-db-error.ts";

test("names the code, address and port of a connection error", () => {
  const err = Object.assign(new Error("connect ECONNREFUSED 127.0.0.1:3306"), {
    code: "ECONNREFUSED",
    errno: -111,
    address: "127.0.0.1",
    port: 3306,
  });
  assert.equal(
    describeDbError(err),
    "code=ECONNREFUSED errno=-111 address=127.0.0.1 port=3306 message=connect ECONNREFUSED 127.0.0.1:3306",
  );
});

test("names the code of a server error and leaves out the sql", () => {
  const err = Object.assign(new Error("Table 'db.tenants' doesn't exist"), {
    code: "ER_NO_SUCH_TABLE",
    errno: 1146,
    sqlState: "42S02",
    sql: "select * from tenants where secret = 'x'",
  });
  const text = describeDbError(err);
  assert.match(text, /code=ER_NO_SUCH_TABLE/);
  assert.doesNotMatch(text, /select \*/);
});

test("handles values that are not errors", () => {
  assert.equal(describeDbError("boom"), "message=boom");
  assert.equal(describeDbError(null), "message=null");
});

test("cuts a very long message", () => {
  assert.ok(describeDbError(new Error("x".repeat(500))).length < 230);
});
