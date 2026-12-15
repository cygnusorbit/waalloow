import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { test } from "node:test";
import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";
import { writeAudit } from "../audit/log.ts";
import { getTenantConfig, setTenantConfig } from "../config/tenant-config.ts";
import { loadEntitlements } from "../entitlements/load.ts";
import { can } from "../entitlements/resolve.ts";
import { addCredits, getBalance, InsufficientCreditsError, spendCredits } from "../payments/ledger.ts";
import { resolveTenantByHost } from "../tenancy/resolve.ts";
import { scoped } from "./scoped.ts";
import * as s from "./schema.ts";

const url = process.env.DATABASE_URL;
const MODULES = ["backscreen", "creativestudio"];

test("phase 1 foundations hold on a real MySQL database", { skip: !url }, async () => {
  // A pool, like production: parallel transactions need separate connections to be a real race.
  const conn = createPool({ uri: url as string, timezone: "Z", connectionLimit: 10, flags: ["FOUND_ROWS"] });
  const db = drizzle(conn, { schema: s, mode: "default" });
  const run = randomUUID().slice(0, 8);
  const parent = randomUUID();
  const child = randomUUID();
  const other = randomUUID();
  const planId = randomUUID();
  const userId = `u-${run}`;
  const host = `${run}.example.test`;

  try {
    await db.insert(s.tenants).values([
      { id: parent, type: "white_label", name: "Parent" },
      { id: child, type: "direct", name: "Child", parentId: parent },
      { id: other, type: "direct", name: "Other", status: "suspended" },
    ]);

    // --- host resolution
    await db.insert(s.tenantDomains).values([
      { id: randomUUID(), tenantId: child, host, verifiedAt: new Date() },
      { id: randomUUID(), tenantId: child, host: `unverified-${host}` },
      { id: randomUUID(), tenantId: other, host: `suspended-${host}`, verifiedAt: new Date() },
    ]);
    assert.equal((await resolveTenantByHost(db, host.toUpperCase() + ":3000"))?.id, child);
    assert.equal(await resolveTenantByHost(db, `unverified-${host}`), null, "unverified domains do not resolve");
    assert.equal(await resolveTenantByHost(db, `suspended-${host}`), null, "suspended tenants do not resolve");
    assert.equal(await resolveTenantByHost(db, "nobody.example.test"), null);

    // --- entitlement chain with a parent ceiling
    await db.insert(s.plans).values({ id: planId, key: `plan-${run}`, name: "Test" });
    await db.insert(s.planEntitlements).values([
      { id: randomUUID(), planId, key: "backscreen", limitValue: null },
      { id: randomUUID(), planId, key: "creativestudio.generate", limitValue: 5 },
    ]);
    await db.insert(s.tenantSubscriptions).values([
      { id: randomUUID(), tenantId: parent, planId, status: "active" },
      { id: randomUUID(), tenantId: child, planId, status: "active", currentPeriodEnd: new Date(Date.now() + 86_400_000) },
    ]);
    const full = await loadEntitlements(db, child, MODULES);
    assert.ok(can(full, "backscreen") && can(full, "creativestudio.generate"));

    await db.insert(s.tenantModules).values({ id: randomUUID(), tenantId: parent, moduleKey: "creativestudio", enabled: false });
    const capped = await loadEntitlements(db, child, MODULES);
    assert.ok(can(capped, "backscreen"));
    assert.ok(!can(capped, "creativestudio.generate"), "child cannot exceed what its parent has");

    await db.update(s.tenantSubscriptions).set({ currentPeriodEnd: new Date(Date.now() - 1000) }).where(eq(s.tenantSubscriptions.tenantId, child));
    assert.equal((await loadEntitlements(db, child, MODULES)).size, 0, "an expired subscription grants nothing");
    assert.equal((await loadEntitlements(db, other, MODULES)).size, 0, "suspended tenant gets nothing");

    // --- encrypted per-tenant config
    const key = randomBytes(32);
    await setTenantConfig(db, child, "email", { host: "smtp.test", password: "hunter2" }, key);
    await setTenantConfig(db, child, "email", { host: "smtp.test", password: "hunter3" }, key);
    await setTenantConfig(db, child, "theme", { primary: "#123456" }, key);
    const [raw] = await db.select().from(s.tenantConfig).where(eq(s.tenantConfig.tenantId, child));
    assert.ok(raw && !raw.value.includes("hunter"), "secrets are not stored in clear");
    assert.deepEqual(await getTenantConfig(db, child, "email", key), { host: "smtp.test", password: "hunter3" });
    assert.deepEqual(await getTenantConfig(db, child, "theme", key), { primary: "#123456" });
    assert.equal(await getTenantConfig(db, parent, "email", key), null, "config does not leak across tenants");

    // --- audit log is tenant scoped
    await writeAudit(db, child, { actorId: userId, action: "test.action", target: "x" });
    assert.equal((await scoped(db, { tenantId: child }).select(s.auditLog)).length, 1);
    assert.equal((await scoped(db, { tenantId: parent }).select(s.auditLog)).length, 0);

    // --- credits ledger
    await db.insert(s.user).values({ id: userId, name: "T", email: `${run}@example.test` });
    const entry = { tenantId: child, userId, reason: "test" };
    assert.deepEqual(await addCredits(db, { ...entry, amount: 10, idempotencyKey: `top-${run}` }), { applied: true });
    assert.deepEqual(await addCredits(db, { ...entry, amount: 10, idempotencyKey: `top-${run}` }), { applied: false }, "same key is a no-op");
    assert.equal(await getBalance(db, child, userId), 10);
    assert.equal(await getBalance(db, parent, userId), 0, "balances are per tenant");

    await assert.rejects(spendCredits(db, { ...entry, amount: 11, idempotencyKey: `big-${run}` }), InsufficientCreditsError);
    assert.deepEqual(await spendCredits(db, { ...entry, amount: 4, idempotencyKey: `use-${run}` }), { applied: true });
    assert.deepEqual(await spendCredits(db, { ...entry, amount: 4, idempotencyKey: `use-${run}` }), { applied: false }, "retry does not double charge");
    assert.equal(await getBalance(db, child, userId), 6);

    // 8 parallel spends of 2 against a balance of 6: exactly 3 may succeed, never below zero
    const results = await Promise.allSettled(
      Array.from({ length: 8 }, (_, i) => spendCredits(db, { ...entry, amount: 2, idempotencyKey: `race-${run}-${i}` })),
    );
    const ok = results.filter((r) => r.status === "fulfilled").length;
    const refused = results.filter((r) => r.status === "rejected" && r.reason instanceof InsufficientCreditsError).length;
    assert.equal(ok, 3, JSON.stringify(results.map((r) => (r.status === "rejected" ? String(r.reason) : "ok"))));
    assert.equal(ok + refused, 8, "every non-success is a clean insufficient-credits refusal");
    assert.equal(await getBalance(db, child, userId), 0);
  } finally {
    const tids = [parent, child, other];
    for (const t of [s.tenantDomains, s.tenantSubscriptions, s.tenantModules, s.tenantConfig, s.auditLog, s.creditLedger]) {
      await db.delete(t).where(inArray(t.tenantId, tids));
    }
    await db.delete(s.planEntitlements).where(eq(s.planEntitlements.planId, planId));
    await db.delete(s.plans).where(eq(s.plans.id, planId));
    await db.delete(s.user).where(eq(s.user.id, userId));
    await db.delete(s.tenants).where(inArray(s.tenants.id, tids));
    await conn.end();
  }
});
