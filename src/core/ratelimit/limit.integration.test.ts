import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";
import * as s from "../db/schema.ts";
import { hashBucket, hitRateLimit, MAX_WINDOW_MS, pruneRateLimits } from "./limit.ts";

const url = process.env.DATABASE_URL;
const HOUR = 3_600_000;

test("rate limits live in the database: counted, shared across connections, per tenant, per window, hashed, pruned", { skip: !url }, async () => {
  const pool = createPool({ uri: url as string, timezone: "Z", connectionLimit: 20, flags: ["FOUND_ROWS"] });
  const pool2 = createPool({ uri: url as string, timezone: "Z", connectionLimit: 5, flags: ["FOUND_ROWS"] });
  const db = drizzle(pool, { schema: s, mode: "default" });
  const db2 = drizzle(pool2, { schema: s, mode: "default" });
  const t1 = randomUUID();
  const t2 = randomUUID();
  const ids = [t1, t2];
  const base = Math.floor(Date.now() / HOUR) * HOUR + 10;
  const hit = (d: typeof db, tenant: string, key: string, max: number, win: number, now: number) => hitRateLimit(d, tenant, key, max, win, { now, random: () => 1 });
  try {
    await db.insert(s.tenants).values(ids.map((id, i) => ({ id, type: "direct" as const, name: `R${i}` })));
    const email = "someone@example.test";
    const key = `magic:e:${email}`;

    for (let i = 1; i <= 5; i++) {
      const r = await hit(db, t1, key, 5, HOUR, base + i);
      assert.equal(r.limited, false, `attempt ${i} is allowed`);
      assert.equal(r.hits, i);
    }
    assert.equal((await hit(db, t1, key, 5, HOUR, base + 10)).limited, true, "the 6th attempt is limited");
    assert.equal((await hit(db2, t1, key, 5, HOUR, base + 11)).limited, true, "still limited from another connection, as after a restart");

    assert.equal((await hit(db, t1, `magic:e:other@example.test`, 5, HOUR, base)).limited, false, "another key is independent");
    assert.equal((await hit(db, t2, key, 5, HOUR, base)).limited, false, "another tenant is independent");
    assert.equal((await hit(db, t1, key, 5, HOUR, base + HOUR)).limited, false, "the next window starts again");

    const rows = await db.select().from(s.rateLimits).where(eq(s.rateLimits.tenantId, t1));
    assert.ok(rows.length >= 2);
    for (const r of rows) assert.match(r.bucket, /^[0-9a-f]{64}$/, "only a hash is stored");
    assert.ok(rows.some((r) => r.bucket === hashBucket(key)));
    assert.ok(!JSON.stringify(rows).includes(email), "no email in the table");

    const burstKey = `scan:${randomUUID()}`;
    const results = await Promise.all(Array.from({ length: 12 }, () => hit(db, t1, burstKey, 5, HOUR, base)));
    assert.ok(results.filter((r) => !r.limited).length <= 5, "parallel attempts cannot pass the limit");
    assert.ok(results.some((r) => r.limited));

    const oldRow = { tenantId: t1, bucket: "f".repeat(64), windowStart: base - 3 * MAX_WINDOW_MS, hits: 1 };
    await db.insert(s.rateLimits).values(oldRow);
    await pruneRateLimits(db, t1, base);
    const after = await db.select().from(s.rateLimits).where(eq(s.rateLimits.tenantId, t1));
    assert.ok(!after.some((r) => r.bucket === oldRow.bucket), "an old counter is deleted");
    assert.ok(after.some((r) => r.bucket === hashBucket(key)), "current counters stay");
  } finally {
    await db.delete(s.rateLimits).where(inArray(s.rateLimits.tenantId, ids));
    await db.delete(s.tenants).where(inArray(s.tenants.id, ids));
    await pool.end();
    await pool2.end();
  }
});
