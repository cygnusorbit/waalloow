import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { test } from "node:test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";
import * as s from "../db/schema.ts";
import { resolveGhl, saveGlobalGhl, saveModuleOverride } from "./config.ts";
import { syncOptinToGhl } from "./sync.ts";

const url = process.env.DATABASE_URL;

test("GHL: global settings, module override, encrypted at rest, sync never throws", { skip: !url }, async () => {
  const pool = createPool({ uri: url as string, timezone: "Z", connectionLimit: 4 });
  const db = drizzle(pool, { schema: s, mode: "default" });
  const tenant = randomUUID();
  const key = randomBytes(32);
  try {
    await db.insert(s.tenants).values({ id: tenant, type: "direct", name: "G" });
    assert.equal((await resolveGhl(db, tenant, "backscreen", key)).enabled, false);
    await saveGlobalGhl(db, tenant, { enabled: true, token: "pit-global-SECRET", locationId: "L1", tags: ["all"], redirectUrl: "", pipelineId: "", signupStageId: "", purchaseStageId: "", fieldPlan: "", fieldCredits: "" }, key);
    const raw = await db.select().from(s.tenantConfig).where(eq(s.tenantConfig.tenantId, tenant));
    assert.ok(raw.every((r) => r.encrypted && !r.value.includes("SECRET")), "token is encrypted in the database");
    assert.equal((await resolveGhl(db, tenant, "backscreen", key)).locationId, "L1");

    await saveModuleOverride(db, tenant, "backscreen", { useGlobal: false, locationId: "L2", tags: ["bs"] }, key);
    const o = await resolveGhl(db, tenant, "backscreen", key);
    assert.deepEqual([o.locationId, o.token, o.tags], ["L2", "pit-global-SECRET", ["bs"]], "override wins, blanks fall back to global");
    assert.equal((await resolveGhl(db, tenant, "creativestudio", key)).locationId, "L1", "other modules keep the global");

    // Only people who confirmed their address (and have not unsubscribed) are ever sent.
    const sent: string[] = [];
    const never = (async () => { throw new Error("must not be called"); }) as unknown as typeof fetch;
    assert.equal(await syncOptinToGhl(db, { tenantId: tenant, moduleKey: "backscreen", email: "a@b.co", name: "A", key, fetchImpl: never }), "disabled", "no opt-in row: nothing is sent");
    await db.insert(s.emailOptins).values({ id: randomUUID(), tenantId: tenant, email: "a@b.co", consentText: "t", source: "test" });
    assert.equal(await syncOptinToGhl(db, { tenantId: tenant, moduleKey: "backscreen", email: "a@b.co", name: "A", key, fetchImpl: never }), "disabled", "pending opt-in: nothing is sent");
    await db.update(s.emailOptins).set({ confirmedAt: new Date() }).where(eq(s.emailOptins.tenantId, tenant));
    const ok = (async (_u: string, init: RequestInit) => { sent.push(String(init.body)); return new Response(JSON.stringify({ contact: { id: "c1" } })); }) as unknown as typeof fetch;
    assert.equal(await syncOptinToGhl(db, { tenantId: tenant, moduleKey: "backscreen", email: "a@b.co", name: "A", key, fetchImpl: ok }), "synced");
    assert.ok(sent[0]?.includes('"locationId":"L2"'));
    const boom = (async () => { throw new Error("down"); }) as unknown as typeof fetch;
    assert.equal(await syncOptinToGhl(db, { tenantId: tenant, moduleKey: "backscreen", email: "a@b.co", name: "A", key, fetchImpl: boom }), "failed");
    assert.equal(await syncOptinToGhl(db, { tenantId: randomUUID(), moduleKey: "backscreen", email: "a@b.co", name: "A", key, fetchImpl: ok }), "disabled");
  } finally {
    await db.delete(s.emailOptins).where(eq(s.emailOptins.tenantId, tenant));
    await db.delete(s.tenantConfig).where(eq(s.tenantConfig.tenantId, tenant));
    await db.delete(s.tenants).where(eq(s.tenants.id, tenant));
    await pool.end();
  }
});
