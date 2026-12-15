import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { eq, like } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";
import * as s from "../db/schema.ts";
import { createPlan, listPlans, movePlan, setEntitlements, updatePlan } from "./service.ts";

const url = process.env.DATABASE_URL;

test("plans: create, duplicate key refused, entitlements replaced, reorder, hide", { skip: !url }, async () => {
  const pool = createPool({ uri: url as string, timezone: "Z", connectionLimit: 4 });
  const db = drizzle(pool, { schema: s, mode: "default" });
  const k = `t${randomUUID().slice(0, 6)}`;
  try {
    const a = await createPlan(db, { key: `${k}-a`, name: "Test A" });
    const b = await createPlan(db, { key: `${k}-b`, name: "Test B" });
    await assert.rejects(createPlan(db, { key: `${k}-a`, name: "Dup" }), /already exists/);
    await assert.rejects(createPlan(db, { key: "Bad Key", name: "x" }), /Plan key/);

    await setEntitlements(db, a, [{ key: "backscreen", limitValue: null }, { key: "bs.samples_per_day", limitValue: 5 }]);
    await setEntitlements(db, a, [{ key: "backscreen", limitValue: null }]);
    const plan = (await listPlans(db)).find((p) => p.id === a);
    assert.deepEqual(plan?.entitlements, [{ key: "backscreen", limitValue: null }], "second save replaced the first");

    const before = (await listPlans(db)).filter((p) => p.key.startsWith(k)).map((p) => p.key);
    await movePlan(db, b, -1);
    const after = (await listPlans(db)).filter((p) => p.key.startsWith(k)).map((p) => p.key);
    assert.deepEqual(after, [before[1], before[0]]);

    await updatePlan(db, a, { status: "hidden", name: "Renamed" });
    assert.equal((await listPlans(db)).find((p) => p.id === a)?.status, "hidden");
    await assert.rejects(updatePlan(db, a, { name: " " }), /name/);
  } finally {
    const rows = await db.select().from(s.plans).where(like(s.plans.key, `${k}-%`));
    for (const r of rows) {
      await db.delete(s.planEntitlements).where(eq(s.planEntitlements.planId, r.id));
      await db.delete(s.plans).where(eq(s.plans.id, r.id));
    }
    await pool.end();
  }
});
