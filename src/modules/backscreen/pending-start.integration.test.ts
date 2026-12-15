import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";
import * as s from "../../core/db/schema.ts";
import { emailKey, PENDING_TTL_MS, savePendingStart, takePendingStart } from "./pending-start.ts";

const url = process.env.DATABASE_URL;

test("wizard answers wait in the database, are handed over once, expire after a day, and stay inside their tenant", { skip: !url }, async () => {
  const pool = createPool({ uri: url as string, timezone: "Z", connectionLimit: 10, flags: ["FOUND_ROWS"] });
  const db = drizzle(pool, { schema: s, mode: "default" });
  const t1 = randomUUID();
  const t2 = randomUUID();
  const ids = [t1, t2];
  const now = Date.now();
  const email = "Wizard.Person@example.test";
  const logo = Buffer.from([137, 80, 78, 71, 1, 2, 3, 250, 251, 252]);
  try {
    await db.insert(s.tenants).values(ids.map((id, i) => ({ id, type: "direct" as const, name: `W${i}` })));

    await savePendingStart(db, t1, email, { siteUrl: "https://acme.example", brandName: "Acme", brandColor: "#336699", style: "cozy-library", logo }, now);
    const rows = await db.select().from(s.bsPendingStarts).where(eq(s.bsPendingStarts.tenantId, t1));
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.emailHash, emailKey(email));
    assert.ok(!JSON.stringify(rows).toLowerCase().includes("wizard.person"), "no readable email in the table");

    assert.equal(await takePendingStart(db, t2, email, now), null, "another tenant cannot take it");
    const got = await takePendingStart(db, t1, " wizard.person@EXAMPLE.test ", now + 1000);
    assert.ok(got, "found with a different spelling of the same address");
    assert.equal(got.brandName, "Acme");
    assert.equal(got.style, "cozy-library");
    assert.equal(got.siteUrl, "https://acme.example");
    assert.deepEqual(got.logo, logo, "the logo bytes survive");
    assert.equal(await takePendingStart(db, t1, email, now + 2000), null, "handed over only once");

    await savePendingStart(db, t1, email, { siteUrl: null, brandName: "First", brandColor: "#000000", style: "modern-office", logo: null }, now);
    await savePendingStart(db, t1, email, { siteUrl: null, brandName: "Second", brandColor: "#111111", style: "bright-studio", logo: null }, now + 10);
    const second = await takePendingStart(db, t1, email, now + 20);
    assert.equal(second?.brandName, "Second", "a second save replaces the first");
    assert.equal(second?.logo, null);

    await savePendingStart(db, t1, email, { siteUrl: null, brandName: "Late", brandColor: "#000000", style: "modern-office", logo: null }, now);
    assert.equal(await takePendingStart(db, t1, email, now + PENDING_TTL_MS + 1000), null, "expired after a day");

    await savePendingStart(db, t1, "old@example.test", { siteUrl: null, brandName: "Old", brandColor: "#000000", style: "modern-office", logo: null }, now - 2 * PENDING_TTL_MS);
    await savePendingStart(db, t1, "new@example.test", { siteUrl: null, brandName: "New", brandColor: "#000000", style: "modern-office", logo: null }, now);
    const left = await db.select().from(s.bsPendingStarts).where(eq(s.bsPendingStarts.tenantId, t1));
    assert.ok(!left.some((r) => r.emailHash === emailKey("old@example.test")), "expired answers are deleted by the next save");
    assert.ok(left.some((r) => r.emailHash === emailKey("new@example.test")));
  } finally {
    await db.delete(s.bsPendingStarts).where(inArray(s.bsPendingStarts.tenantId, ids));
    await db.delete(s.tenants).where(inArray(s.tenants.id, ids));
    await pool.end();
  }
});
