import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { test } from "node:test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";
import * as s from "../db/schema.ts";
import { CreditPackError, fulfillCreditOrder, getCreditSettings, saveCreditSettings, startCreditPurchase } from "./credit-packs.ts";
import { getBalance } from "./ledger.ts";

const url = process.env.DATABASE_URL;

test("buying a credit pack: order, payment, credits once, tenant-safe", { skip: !url }, async () => {
  const pool = createPool({ uri: url as string, timezone: "Z", connectionLimit: 6, flags: ["FOUND_ROWS"] });
  const db = drizzle(pool, { schema: s, mode: "default" });
  const key = randomBytes(32);
  const run = randomUUID().slice(0, 8);
  const [tA, tB, u] = [randomUUID(), randomUUID(), `u-${run}`];
  const deps = { db: db as never, secretsKey: key, baseUrl: "http://localhost:3100" };
  try {
    await db.insert(s.tenants).values([{ id: tA, type: "direct", name: "A" }, { id: tB, type: "direct", name: "B" }]);
    await db.insert(s.user).values({ id: u, name: "U", email: `u-${run}@example.test` });

    const settings = await getCreditSettings(db as never, tA, key);
    assert.ok(settings.bundles.length >= 1, "defaults exist");
    await assert.rejects(startCreditPurchase(deps, { tenantId: tA, userId: u, bundleId: "nope" }), CreditPackError);

    await saveCreditSettings(db as never, tA, key, { currency: "usd", bundlesText: "Small, 7, 3.50" });
    const buy = await startCreditPurchase(deps, { tenantId: tA, userId: u, bundleId: "small" });
    assert.equal(buy.total, 350);
    assert.equal(buy.currency, "USD");
    assert.ok(buy.instructions.includes(buy.orderId));
    const [order] = await db.select().from(s.orders).where(eq(s.orders.id, buy.orderId));
    assert.deepEqual([order?.kind, order?.credits, order?.status], ["credits", 7, "pending"]);

    // unpaid orders give nothing; paid orders give credits exactly once
    assert.equal((await fulfillCreditOrder(db as never, tA, buy.orderId)).granted, false);
    await db.update(s.orders).set({ status: "paid" }).where(eq(s.orders.id, buy.orderId));
    assert.equal((await fulfillCreditOrder(db as never, tB, buy.orderId)).granted, false, "another tenant cannot trigger it");
    const many = await Promise.all(Array.from({ length: 4 }, () => fulfillCreditOrder(db as never, tA, buy.orderId)));
    assert.equal(many.filter((m) => m.granted).length, 1, "credited once, even in parallel");
    assert.equal(await getBalance(db as never, tA, u), 7);
    assert.equal(await getBalance(db as never, tB, u), 0);

    // too many unpaid orders are refused
    for (let i = 0; i < 5; i++) await startCreditPurchase(deps, { tenantId: tA, userId: u, bundleId: "small" }).catch(() => undefined);
    await assert.rejects(startCreditPurchase(deps, { tenantId: tA, userId: u, bundleId: "small" }), /unpaid/);
  } finally {
    await db.delete(s.creditLedger).where(eq(s.creditLedger.userId, u));
    for (const t of [tA, tB]) {
      await db.delete(s.payments).where(eq(s.payments.tenantId, t));
      await db.delete(s.orders).where(eq(s.orders.tenantId, t));
      await db.delete(s.tenantConfig).where(eq(s.tenantConfig.tenantId, t));
      await db.delete(s.tenants).where(eq(s.tenants.id, t));
    }
    await db.delete(s.user).where(eq(s.user.id, u));
    await pool.end();
  }
});
