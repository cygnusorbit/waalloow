import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";
import * as s from "../db/schema.ts";
import { saveMenuOrder } from "./order.ts";

const url = process.env.DATABASE_URL;

test("saved menu order replaces the old one, is per tenant, and refuses unknown keys", { skip: !url }, async () => {
  const pool = createPool({ uri: url as string, timezone: "Z", connectionLimit: 4 });
  const db = drizzle(pool, { schema: s, mode: "default" });
  const a = randomUUID();
  const b = randomUUID();
  const known = ["x.one", "x.two", "x.three"];
  try {
    await db.insert(s.tenants).values([{ id: a, type: "direct", name: "A" }, { id: b, type: "direct", name: "B" }]);
    await saveMenuOrder(db, { tenantId: a, surface: "admin", keys: ["x.two", "x.one"], knownKeys: known });
    await saveMenuOrder(db, { tenantId: b, surface: "admin", keys: ["x.three"], knownKeys: known });
    await saveMenuOrder(db, { tenantId: a, surface: "admin", keys: ["x.three", "x.one", "x.two"], knownKeys: known });
    const rowsA = await db.select().from(s.menuOrder).where(eq(s.menuOrder.tenantId, a));
    assert.deepEqual(rowsA.sort((p, q) => p.position - q.position).map((r) => r.itemKey), ["x.three", "x.one", "x.two"]);
    assert.equal((await db.select().from(s.menuOrder).where(eq(s.menuOrder.tenantId, b))).length, 1, "other tenant untouched");
    await assert.rejects(saveMenuOrder(db, { tenantId: a, surface: "admin", keys: ["evil"], knownKeys: known }), /Unknown/);
    await assert.rejects(saveMenuOrder(db, { tenantId: a, surface: "admin", keys: ["x.one", "x.one"], knownKeys: known }), /Duplicate/);
    assert.equal((await db.select().from(s.menuOrder).where(eq(s.menuOrder.tenantId, a))).length, 3, "failed save changes nothing");
  } finally {
    await db.delete(s.menuOrder).where(inArray(s.menuOrder.tenantId, [a, b]));
    await db.delete(s.tenants).where(inArray(s.tenants.id, [a, b]));
    await pool.end();
  }
});
