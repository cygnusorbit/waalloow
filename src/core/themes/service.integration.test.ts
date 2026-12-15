import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";
import * as s from "../db/schema.ts";
import { getThemeChoice, saveThemeChoice } from "./service.ts";

const url = process.env.DATABASE_URL;

test("theme choice: saved per tenant, validated, defaults to classic", { skip: !url }, async () => {
  const pool = createPool({ uri: url as string, timezone: "Z", connectionLimit: 5, flags: ["FOUND_ROWS"] });
  const db = drizzle(pool, { schema: s, mode: "default" });
  const a = randomUUID();
  const b = randomUUID();
  try {
    assert.deepEqual(await getThemeChoice(db, a), { key: "classic" });
    await saveThemeChoice(db, a, { key: "ocean", accent: "#112233" });
    assert.deepEqual(await getThemeChoice(db, a), { key: "ocean", accent: "#112233" });
    assert.deepEqual(await getThemeChoice(db, b), { key: "classic" }, "another tenant is unaffected");
    await saveThemeChoice(db, a, { key: "forest" });
    assert.deepEqual(await getThemeChoice(db, a), { key: "forest", accent: undefined });
    await assert.rejects(saveThemeChoice(db, a, { key: "nope" }), /themes/);
    await assert.rejects(saveThemeChoice(db, a, { key: "ocean", accent: "red" }), /accent/);
  } finally {
    await db.delete(s.tenantConfig).where(eq(s.tenantConfig.tenantId, a));
    await pool.end();
  }
});
