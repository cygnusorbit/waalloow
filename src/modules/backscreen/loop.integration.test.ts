import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";
import * as s from "../../core/db/schema.ts";
import { saveCreditCosts } from "../../core/payments/credit-costs.ts";
import { addCredits, getBalance } from "../../core/payments/ledger.ts";
import { createLocalStorage } from "../../core/storage/local.ts";
import { createLoop, hasLoop, LOOP_CREDIT_COST, readLoop } from "./loop.ts";
import { BackscreenError, type Deps } from "./service.ts";

const url = process.env.DATABASE_URL;
const fakeMp4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypisom"), Buffer.alloc(32)]);
const code = async (p: Promise<unknown>) => {
  try { await p; } catch (e) { return e instanceof BackscreenError ? e.code : `other:${String(e)}`; }
  return "no-error";
};

test("loop video: needs a purchase and credits, charges once, refunds on failure", { skip: !url }, async () => {
  const pool = createPool({ uri: url as string, timezone: "Z", connectionLimit: 10, flags: ["FOUND_ROWS"] });
  const db = drizzle(pool, { schema: s, mode: "default" });
  const tenantId = randomUUID();
  const userId = `loop-${randomUUID().slice(0, 8)}`;
  const other = `loop-o-${randomUUID().slice(0, 8)}`;
  const storage = createLocalStorage(await mkdtemp(path.join(tmpdir(), "loop-")));
  let fail = false;
  let calls = 0;
  const deps: Deps = {
    db, storage, secretsKey: Buffer.alloc(32), baseUrl: "http://x", mailer: null,
    provider: { key: "t", generateBackdrop: async () => Buffer.alloc(0) },
    loop: { key: "t", generateLoop: async () => { calls++; if (fail) throw new Error("tool down"); return fakeMp4; } },
  };
  const mk = async (status: "sample_ready" | "purchased") => {
    const id = randomUUID();
    await db.insert(s.bsProjects).values({ id, tenantId, userId, brandName: "Acme", brandColor: "#336699", style: "modern-office", status });
    await storage.put(tenantId, `bs/${id}/final.png`, Buffer.from("png"));
    return id;
  };
  const args = (projectId: string, u = userId) => ({ tenantId, userId: u, projectId });
  try {
    const unpaid = await mk("sample_ready");
    assert.equal(await code(createLoop(deps, args(unpaid))), "not_purchased");

    const paid = await mk("purchased");
    assert.equal(await code(createLoop(deps, args(paid))), "limit", "no credits");
    assert.equal(calls, 0);

    await addCredits(db, { tenantId, userId, reason: "test", amount: LOOP_CREDIT_COST * 2, idempotencyKey: `t:${randomUUID()}` });
    fail = true;
    assert.equal(await code(createLoop(deps, args(paid))), "limit", "tool failure");
    assert.equal(await getBalance(db, tenantId, userId), LOOP_CREDIT_COST * 2, "refunded");
    assert.equal(await hasLoop(deps, tenantId, paid), false);

    fail = false;
    await createLoop(deps, args(paid));
    assert.equal(await getBalance(db, tenantId, userId), LOOP_CREDIT_COST, "charged once after the retry");
    assert.equal(await hasLoop(deps, tenantId, paid), true);
    await createLoop(deps, args(paid));
    assert.equal(await getBalance(db, tenantId, userId), LOOP_CREDIT_COST, "asking again is free");

    assert.equal((await readLoop(deps, args(paid))).data.length, fakeMp4.length);
    assert.equal(await code(readLoop(deps, args(paid, other))), "not_found", "other users cannot read it");
    assert.equal(await code(readLoop(deps, args(unpaid))), "not_purchased");

    // the Master can change the price: the next loop is charged the saved cost
    await saveCreditCosts(db, tenantId, { "backscreen.loop": 3 }, deps.secretsKey);
    const before = await getBalance(db, tenantId, userId);
    await createLoop(deps, args(await mk("purchased")));
    assert.equal(await getBalance(db, tenantId, userId), before - 3, "charged the saved cost");

    assert.equal(await code(createLoop({ ...deps, loop: null }, args(await mk("purchased")))), "invalid_input", "feature off");
  } finally {
    await db.delete(s.creditLedger).where(eq(s.creditLedger.tenantId, tenantId));
    await db.delete(s.bsProjects).where(eq(s.bsProjects.tenantId, tenantId));
    await db.delete(s.auditLog).where(eq(s.auditLog.tenantId, tenantId));
    await pool.end();
  }
});
