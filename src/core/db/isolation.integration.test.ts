import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { createConnection } from "mysql2/promise";
import { scoped } from "./scoped.ts";
import { tenants, workspaces } from "./schema.ts";

const url = process.env.DATABASE_URL;

test("tenant isolation holds on a real MySQL database", { skip: !url }, async () => {
  const conn = await createConnection({ uri: url as string, timezone: "Z", flags: ["FOUND_ROWS"] });
  const db = drizzle(conn);
  const a = randomUUID();
  const b = randomUUID();
  try {
    await db.insert(tenants).values([
      { id: a, type: "direct", name: "Tenant A" },
      { id: b, type: "direct", name: "Tenant B" },
    ]);
    const sa = scoped(db, { tenantId: a });
    const sb = scoped(db, { tenantId: b });

    await sa.insert(workspaces, { id: randomUUID(), name: "wa" });
    await sb.insert(workspaces, { id: randomUUID(), name: "wb" });

    const rowsA = await sa.select(workspaces);
    const rowsB = await sb.select(workspaces);
    assert.equal(rowsA.length, 1);
    assert.equal(rowsA[0]?.name, "wa");
    assert.equal(rowsB.length, 1);
    assert.equal(rowsB[0]?.name, "wb");

    const bId = rowsB[0]?.id as string;
    await sa.update(workspaces, { name: "hacked" }, eq(workspaces.id, bId));
    assert.equal((await sb.select(workspaces))[0]?.name, "wb");

    await sa.remove(workspaces, eq(workspaces.id, bId));
    assert.equal((await sb.select(workspaces)).length, 1);

    await sa.update(workspaces, { name: "wa2" }, eq(workspaces.id, rowsA[0]?.id as string));
    assert.equal((await sa.select(workspaces))[0]?.name, "wa2");
  } finally {
    await db.delete(workspaces).where(inArray(workspaces.tenantId, [a, b]));
    await db.delete(tenants).where(inArray(tenants.id, [a, b]));
    await conn.end();
  }
});
