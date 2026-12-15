import assert from "node:assert/strict";
import { test } from "node:test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { scoped } from "./scoped.ts";
import { auditLog, workspaces } from "./schema.ts";

const db = drizzle.mock();
const A = { tenantId: "tenant-a" };
const B = { tenantId: "tenant-b" };

test("select is always limited to the tenant", () => {
  const q = scoped(db, A).select(workspaces).toSQL();
  assert.match(q.sql, /`tenant_id` = \?/);
  assert.deepEqual(q.params, ["tenant-a"]);
});

test("two tenants produce different, separate queries", () => {
  const a = scoped(db, A).select(workspaces, eq(workspaces.name, "x")).toSQL();
  const b = scoped(db, B).select(workspaces, eq(workspaces.name, "x")).toSQL();
  assert.equal(a.params[0], "tenant-a");
  assert.equal(b.params[0], "tenant-b");
  assert.ok(!a.params.includes("tenant-b"));
});

test("insert forces the scope's tenant id even if the caller tries another", () => {
  const q = scoped(db, A)
    .insert(workspaces, { id: "w1", name: "W", tenantId: "tenant-b" } as never)
    .toSQL();
  assert.ok(q.params.includes("tenant-a"));
  assert.ok(!q.params.includes("tenant-b"));
});

test("update and delete are tenant-scoped on top of their own where", () => {
  const u = scoped(db, A).update(workspaces, { name: "n" }, eq(workspaces.id, "w1")).toSQL();
  assert.match(u.sql, /`tenant_id` = \?/);
  assert.ok(u.params.includes("tenant-a"));
  const d = scoped(db, A).remove(workspaces, eq(workspaces.id, "w1")).toSQL();
  assert.match(d.sql, /`tenant_id` = \?/);
  assert.ok(d.params.includes("tenant-a"));
});

test("empty tenant id is refused", () => {
  assert.throws(() => scoped(db, { tenantId: "" }), /tenantId/);
});

test("audit log reads are scoped too", () => {
  const q = scoped(db, B).select(auditLog).toSQL();
  assert.deepEqual(q.params, ["tenant-b"]);
});
