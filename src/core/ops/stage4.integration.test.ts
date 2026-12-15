import assert from "node:assert/strict";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { test } from "node:test";
import { inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";
import { authenticateApiKey, createApiKey, listApiKeys, revokeApiKey } from "../apikeys/apikeys.ts";
import * as s from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";
import { cancelJob, cleanupBackdrops, enqueueJob, listJobs, retryJob, runJobs } from "../jobs/jobs.ts";
import { assertAiBudget, AiBudgetError } from "../ai/usage.ts";
import type { TenantStorage } from "../storage/local.ts";
import { createTenant, saveContract, setTenantStatus, validateTenant } from "../tenants/tenants.ts";
import { listModuleStates, setModuleSwitch } from "../tenants/modules.ts";
import { addEndpoint, attemptDelivery, emitEvent, listDeliveries, listEndpoints, sign, setEndpointActive, type Fetcher } from "../webhooks/webhooks.ts";
import { getOps, isFlagOn, maintenanceNotice, saveFlags, saveMaintenance, saveOperations } from "./ops.ts";
import { pingDatabase, runHealthChecks } from "./health.ts";

const url = process.env.DATABASE_URL;
const open = () => {
  const pool = createPool({ uri: url as string, timezone: "Z", connectionLimit: 5, flags: ["FOUND_ROWS"] });
  return { pool, db: drizzle(pool, { schema: s, mode: "default" }) };
};
const memoryStorage = () => {
  const files = new Map<string, Buffer>();
  const storage: TenantStorage = {
    put: async (t, k, d) => void files.set(`${t}/${k}`, d),
    get: async (t, k) => files.get(`${t}/${k}`) ?? null,
    exists: async (t, k) => files.has(`${t}/${k}`),
    removeFolder: async (t, k) => { for (const f of [...files.keys()]) if (f === `${t}/${k}` || f.startsWith(`${t}/${k}/`)) files.delete(f); },
  };
  return { files, storage };
};
const publicHost = async () => ["93.184.216.34"];

test("webhooks: signed delivery, retries with backoff, private hosts refused, isolation", { skip: !url }, async () => {
  const { pool, db } = open();
  const [a, b] = [randomUUID(), randomUUID()];
  const key = randomBytes(32);
  const realError = console.error;
  try {
    await db.insert(s.tenants).values([a, b].map((id, i) => ({ id, type: "direct" as const, name: `W${i}` })));
    const ep = await addEndpoint(db, a, { url: "https://hooks.example.com/in", events: ["order.paid"] }, key);
    assert.match(ep.secret, /^whsec_/);
    const [stored] = await listEndpoints(db, a);
    assert.ok(stored && !stored.secret.includes(ep.secret), "the secret is stored encrypted");
    await assert.rejects(() => addEndpoint(db, a, { url: "http://hooks.example.com", events: ["order.paid"] }, key), /https/);
    await assert.rejects(() => addEndpoint(db, a, { url: "https://hooks.example.com", events: [] }, key), /at least one event/);

    const calls: { url: string; headers: Record<string, string>; body: string }[] = [];
    let status = 200;
    const fetcher: Fetcher = async (u, init) => { calls.push({ url: u, headers: init.headers, body: init.body }); return { status }; };

    await emitEvent(db, a, "backdrop.created", { x: 1 }, key, { fetcher, resolver: publicHost });
    assert.equal(calls.length, 0, "an endpoint that did not choose the event hears nothing");
    await emitEvent(db, b, "order.paid", { x: 1 }, key, { fetcher, resolver: publicHost });
    assert.equal(calls.length, 0, "another tenant's endpoint is never called");

    await emitEvent(db, a, "order.paid", { orderId: "o1" }, key, { fetcher, resolver: publicHost });
    assert.equal(calls.length, 1);
    const sent = calls[0]!;
    const ts = Number(/t=(\d+),/.exec(sent.headers["X-Webhook-Signature"]!)![1]);
    assert.equal(sent.headers["X-Webhook-Signature"], sign(ep.secret, ts, sent.body), "the receiver can verify it with the secret");
    assert.equal(sent.headers["X-Webhook-Signature"]?.split("v1=")[1], createHmac("sha256", ep.secret).update(`${ts}.${sent.body}`).digest("hex"));
    assert.equal(JSON.parse(sent.body).data.orderId, "o1");
    let [d] = await listDeliveries(db, a);
    assert.deepEqual([d!.status, d!.attempts, d!.lastStatus], ["ok", 1, 200]);

    // a failing endpoint: waits 1, 5, 30, 120 minutes, then is marked failed
    status = 500;
    await emitEvent(db, a, "order.paid", { orderId: "o2" }, key, { fetcher, resolver: publicHost });
    const failing = (await listDeliveries(db, a)).find((x) => x.status === "pending")!;
    assert.deepEqual([failing.attempts, failing.lastStatus], [1, 500]);
    const t0 = Date.now();
    assert.ok(Math.abs(failing.nextAttemptAt.getTime() - (t0 + 60_000)) < 5000, "first retry in about a minute");
    const results: string[] = [];
    for (let i = 0; i < 4; i++) results.push(await attemptDelivery(db, a, failing.id, key, { fetcher, resolver: publicHost, now: new Date(t0 + (i + 1) * 3_600_000) }));
    assert.deepEqual(results, ["retry", "retry", "retry", "failed"]);
    [d] = (await listDeliveries(db, a)).filter((x) => x.id === failing.id);
    assert.deepEqual([d!.status, d!.attempts], ["failed", 5]);
    assert.equal(await attemptDelivery(db, a, failing.id, key, { fetcher, resolver: publicHost }), "skipped", "a finished delivery is not sent again");

    // a host that now points at a private address is refused at send time
    console.error = () => {};
    const before = calls.length;
    await emitEvent(db, a, "order.paid", { orderId: "o3" }, key, { fetcher, resolver: async () => ["10.0.0.7"] });
    assert.equal(calls.length, before, "nothing was sent");
    assert.match((await listDeliveries(db, a)).find((x) => x.status === "pending")!.lastError ?? "", /private/);

    // an endpoint that is turned off gets nothing
    await setEndpointActive(db, a, ep.id, false);
    await emitEvent(db, a, "order.paid", { orderId: "o4" }, key, { fetcher, resolver: publicHost });
    assert.equal(calls.length, before);
  } finally {
    console.error = realError;
    await db.delete(s.webhookDeliveries).where(inArray(s.webhookDeliveries.tenantId, [a, b]));
    await db.delete(s.webhookEndpoints).where(inArray(s.webhookEndpoints.tenantId, [a, b]));
    await db.delete(s.tenants).where(inArray(s.tenants.id, [a, b]));
    await pool.end();
  }
});

test("API keys: shown once, stored as a hash, revoke works, tenant comes from the key", { skip: !url }, async () => {
  const { pool, db } = open();
  const [a, b] = [randomUUID(), randomUUID()];
  try {
    await db.insert(s.tenants).values([a, b].map((id, i) => ({ id, type: "direct" as const, name: `K${i}` })));
    const { id, key } = await createApiKey(db, a, { name: "Zapier", scopes: ["read:backdrops"] });
    assert.match(key, /^wlw_[A-Za-z0-9_-]{40,}$/);
    const [row] = await listApiKeys(db, a);
    assert.ok(row && row.keyHash !== key && !JSON.stringify(row).includes(key), "the key itself is not stored");
    assert.equal(row.prefix, key.slice(0, 8));
    const caller = await authenticateApiKey(db, `Bearer ${key}`);
    assert.deepEqual([caller?.tenantId, caller?.scopes, caller?.name], [a, ["read:backdrops"], "Zapier"]);
    assert.equal(await authenticateApiKey(db, null), null);
    assert.equal(await authenticateApiKey(db, "Bearer wlw_notarealkeynotarealkeynotarealkey"), null);
    assert.equal(await authenticateApiKey(db, key), null, "needs the Bearer word");
    assert.equal((await listApiKeys(db, b)).length, 0, "another tenant sees no keys");
    await assert.rejects(() => createApiKey(db, a, { name: "x", scopes: ["read:backdrops"] }), /name/);
    await assert.rejects(() => createApiKey(db, a, { name: "Nothing", scopes: ["write:all"] }), /at least one/);
    await revokeApiKey(db, b, id);
    assert.ok(await authenticateApiKey(db, `Bearer ${key}`), "another tenant cannot revoke it");
    await revokeApiKey(db, a, id);
    assert.equal(await authenticateApiKey(db, `Bearer ${key}`), null);
  } finally {
    await db.delete(s.apiKeys).where(inArray(s.apiKeys.tenantId, [a, b]));
    await db.delete(s.tenants).where(inArray(s.tenants.id, [a, b]));
    await pool.end();
  }
});

test("job queue and cleanup: only old drafts and samples go; retry, cancel, backoff", { skip: !url }, async () => {
  const { pool, db } = open();
  const [a, b] = [randomUUID(), randomUUID()];
  const key = randomBytes(32);
  const { files, storage } = memoryStorage();
  const old = new Date(Date.now() - 40 * 86_400_000);
  const realError = console.error;
  try {
    await db.insert(s.tenants).values([a, b].map((id, i) => ({ id, type: "direct" as const, name: `J${i}` })));
    const mk = (tenantId: string, status: "draft" | "sample_ready" | "awaiting_payment" | "purchased", createdAt: Date) => ({ id: randomUUID(), tenantId, userId: "u1", brandName: "x", brandColor: "#000000", style: "modern-office", status, createdAt });
    const rows = [mk(a, "draft", old), mk(a, "sample_ready", old), mk(a, "awaiting_payment", old), mk(a, "purchased", old), mk(a, "sample_ready", new Date()), mk(b, "sample_ready", old)];
    await db.insert(s.bsProjects).values(rows);
    for (const r of rows) await storage.put(r.tenantId, `bs/${r.id}/sample.jpg`, Buffer.from("x"));

    assert.equal(await cleanupBackdrops(db, a, storage, key), 0, "retention off keeps everything");
    await saveOperations(db, a, { retentionDays: 30, freeTries: 5 }, key);
    assert.equal(await cleanupBackdrops(db, a, storage, key), 2);
    const left = (await scoped(db, { tenantId: a }).select(s.bsProjects)).map((p) => p.status).sort();
    assert.deepEqual(left, ["awaiting_payment", "purchased", "sample_ready"], "bought, waiting for payment and recent ones stay");
    assert.equal(files.has(`${a}/bs/${rows[0]!.id}/sample.jpg`), false, "files of deleted ones are gone");
    assert.equal(files.has(`${a}/bs/${rows[3]!.id}/sample.jpg`), true);
    assert.equal((await scoped(db, { tenantId: b }).select(s.bsProjects)).length, 1, "another tenant is untouched");

    // runner: the daily cleanup is queued for a tenant with retention on, and runs
    const summary = await runJobs(db, key, { storage });
    assert.ok(summary.tenants >= 2);
    const jobsA = await listJobs(db, a);
    assert.equal(jobsA.length, 1);
    assert.deepEqual([jobsA[0]!.type, jobsA[0]!.status], ["cleanup_backdrops", "done"]);
    await runJobs(db, key, { storage });
    assert.equal((await listJobs(db, a)).length, 1, "not queued twice in a day");
    assert.equal((await listJobs(db, b)).length, 0, "no cleanup job where retention is off");

    // a job that fails goes back with a delay, then fails for good; retry puts it back
    console.error = () => {};
    const bad = await db.insert(s.jobs).values({ id: randomUUID(), tenantId: b, type: "nope", maxTries: 2 }).then(() => null);
    void bad;
    const t0 = new Date();
    await runJobs(db, key, { storage }, t0);
    let [j] = await listJobs(db, b);
    assert.deepEqual([j!.status, j!.tries], ["queued", 1]);
    assert.ok(j!.runAfter.getTime() > t0.getTime(), "waits before the next try");
    await runJobs(db, key, { storage }, new Date(t0.getTime() + 3_600_000));
    [j] = await listJobs(db, b);
    assert.deepEqual([j!.status, j!.tries], ["failed", 2]);
    assert.ok(j!.lastError?.includes("Unknown job type"));
    assert.equal(await retryJob(db, a, j!.id), false, "another tenant cannot retry it");
    assert.equal(await retryJob(db, b, j!.id), true);
    [j] = await listJobs(db, b);
    assert.deepEqual([j!.status, j!.tries], ["queued", 0]);
    assert.equal(await cancelJob(db, b, j!.id), true);
    assert.equal(await retryJob(db, b, j!.id), true, "a cancelled job can be retried");
    const fresh = await enqueueJob(db, b, "cleanup_backdrops");
    assert.equal(await cancelJob(db, b, fresh), true);
    assert.equal(await cancelJob(db, b, fresh), false, "only a waiting job can be cancelled");
  } finally {
    console.error = realError;
    await db.delete(s.jobs).where(inArray(s.jobs.tenantId, [a, b]));
    await db.delete(s.bsProjects).where(inArray(s.bsProjects.tenantId, [a, b]));
    await db.delete(s.tenantConfig).where(inArray(s.tenantConfig.tenantId, [a, b]));
    await db.delete(s.tenants).where(inArray(s.tenants.id, [a, b]));
    await pool.end();
  }
});

test("operations settings: saving one part never wipes another; maintenance stops AI calls", { skip: !url }, async () => {
  const { pool, db } = open();
  const a = randomUUID();
  const key = randomBytes(32);
  try {
    await db.insert(s.tenants).values({ id: a, type: "direct", name: "O" });
    assert.deepEqual((await getOps(db, a, key)).freeTries, 5);
    assert.equal(await isFlagOn(db, a, "loop_videos", key), true, "a flag is on until it is turned off");
    await saveFlags(db, a, { loop_videos: false, setup_assistant: true }, key);
    await saveOperations(db, a, { retentionDays: 14, freeTries: 2 }, key);
    await saveMaintenance(db, a, { on: true, message: "  Back   at 9.  " }, key);
    const ops = await getOps(db, a, key);
    assert.deepEqual([ops.flags.loop_videos, ops.retentionDays, ops.freeTries, ops.maintenance], [false, 14, 2, { on: true, message: "Back at 9." }]);
    assert.equal(await isFlagOn(db, a, "loop_videos", key), false);
    assert.equal(await maintenanceNotice(db, a, key), "Back at 9.");
    await assert.rejects(() => assertAiBudget(db, a, "image", key), AiBudgetError, "no AI call while maintenance is on");
    await assert.rejects(() => saveMaintenance(db, a, { on: true, message: "x".repeat(301) }, key), /300 characters/);
    await saveMaintenance(db, a, { on: false, message: "" }, key);
    assert.equal(await maintenanceNotice(db, a, key), null);
    assert.ok(await assertAiBudget(db, a, "image", key));
    assert.equal((await getOps(db, a, key)).retentionDays, 14, "still saved");
  } finally {
    await db.delete(s.tenantConfig).where(inArray(s.tenantConfig.tenantId, [a]));
    await db.delete(s.tenants).where(inArray(s.tenants.id, [a]));
    await pool.end();
  }
});

test("tenants: create with contract, domain and first admin; modules; suspend", { skip: !url }, async () => {
  const { pool, db } = open();
  const suffix = randomUUID().slice(0, 8);
  const platform = randomUUID();
  const made: string[] = [];
  const userId = randomUUID();
  try {
    const [existing] = await db.select().from(s.tenants).where(inArray(s.tenants.type, ["platform"])).limit(1);
    let platformId = existing?.id;
    if (!platformId) {
      platformId = platform;
      await db.insert(s.tenants).values({ id: platform, type: "platform", name: "P" });
    }
    await db.insert(s.user).values({ id: userId, name: "Boss", email: `boss-${suffix}@acme.test`, emailVerified: true });
    const input = { name: `Acme ${suffix}`, type: "white_label", contactEmail: "", country: "TH", currency: "USD", timezone: "", language: "", domain: `shop-${suffix}.acme.test`, startsAt: "2026-12-31", termMonths: "12", notes: "Annual deal", firstAdminEmail: `boss-${suffix}@acme.test` };
    const r = await createTenant(db, validateTenant(input));
    made.push(r.id);
    assert.equal(r.adminAttached, true);
    const [t] = await db.select().from(s.tenants).where(inArray(s.tenants.id, [r.id]));
    assert.deepEqual([t!.type, t!.status, t!.parentId], ["white_label", "active", platformId]);
    const [tu] = await scoped(db, { tenantId: r.id }).select(s.tenantUsers);
    assert.deepEqual([tu!.userId, tu!.role], [userId, "owner"]);
    const [c] = await scoped(db, { tenantId: r.id }).select(s.tenantContracts);
    assert.deepEqual([c!.termMonths, c!.renewsAt?.toISOString().slice(0, 10), c!.notes], [12, "2027-12-31", "Annual deal"]);
    assert.equal((await scoped(db, { tenantId: r.id }).select(s.tenantDomains))[0]!.verifiedAt, null, "the domain starts unverified");

    await assert.rejects(() => createTenant(db, validateTenant({ ...input, name: "Other" })), /already belongs/);
    const r2 = await createTenant(db, validateTenant({ ...input, name: `Pending ${suffix}`, type: "enterprise", domain: "", firstAdminEmail: `nobody-${suffix}@acme.test` }));
    made.push(r2.id);
    assert.equal(r2.adminAttached, false);
    const [st] = await scoped(db, { tenantId: r2.id }).select(s.tenantSettings);
    assert.deepEqual(st!.extra, { firstAdminEmail: `nobody-${suffix}@acme.test` });

    await saveContract(db, r.id, { startsAt: "2027-01-01", termMonths: "24", renewsAt: "", notes: "Changed" });
    const [c2] = await scoped(db, { tenantId: r.id }).select(s.tenantContracts);
    assert.deepEqual([c2!.termMonths, c2!.renewsAt?.toISOString().slice(0, 10)], [24, "2029-01-01"]);
    // the renewal date shown on the form is sent back unchanged: it follows a new term
    await saveContract(db, r.id, { startsAt: "2027-01-01", termMonths: "36", renewsAt: "2029-01-01", notes: "Changed" });
    assert.equal((await scoped(db, { tenantId: r.id }).select(s.tenantContracts))[0]!.renewsAt?.toISOString().slice(0, 10), "2030-01-01");
    // a renewal date typed by hand is kept
    await saveContract(db, r.id, { startsAt: "2027-01-01", termMonths: "36", renewsAt: "2031-06-30", notes: "Changed" });
    assert.equal((await scoped(db, { tenantId: r.id }).select(s.tenantContracts))[0]!.renewsAt?.toISOString().slice(0, 10), "2031-06-30");
    await assert.rejects(() => saveContract(db, r.id, { startsAt: "tomorrow", termMonths: "", renewsAt: "", notes: "" }), /date/);

    // module switch: a row in tenant_modules, read by the same chain the menu uses
    assert.equal((await listModuleStates(db, r.id, ["backscreen"]))[0]!.enabled, false);
    await setModuleSwitch(db, r.id, "backscreen", true);
    await setModuleSwitch(db, r.id, "backscreen", true);
    assert.equal((await scoped(db, { tenantId: r.id }).select(s.tenantModules)).length, 1, "one row, not two");

    await setTenantStatus(db, r.id, "suspended");
    assert.equal((await db.select().from(s.tenants).where(inArray(s.tenants.id, [r.id])))[0]!.status, "suspended");
    await assert.rejects(() => setTenantStatus(db, platformId!, "suspended"), /platform tenant/);
    await setTenantStatus(db, r.id, "active");
  } finally {
    for (const id of made) {
      for (const t of [s.tenantUsers, s.tenantContracts, s.tenantSettings, s.tenantDomains, s.tenantModules]) await db.delete(t).where(inArray(t.tenantId, [id]));
    }
    await db.delete(s.tenants).where(inArray(s.tenants.id, [...made, platform]));
    await db.delete(s.user).where(inArray(s.user.id, [userId]));
    await pool.end();
  }
});

test("health checks: database, migrations, storage, mail, queues", { skip: !url }, async () => {
  const { pool, db } = open();
  const a = randomUUID();
  try {
    await db.insert(s.tenants).values({ id: a, type: "direct", name: "H" });
    assert.equal(await pingDatabase(db), true);
    const { storage } = memoryStorage();
    const checks = await runHealthChecks(db, a, { storage, emailSource: "none" });
    const by = Object.fromEntries(checks.map((c) => [c.name, c]));
    assert.equal(by["Database"]!.ok, true);
    assert.equal(by["Database updates"]!.ok, true);
    assert.equal(by["File storage"]!.ok, true);
    assert.equal(by["Email"]!.ok, false, "no sender set up is reported");
    assert.equal(by["Job queue"]!.ok, true);
    assert.equal((await runHealthChecks(db, a, { storage, emailSource: "saved" })).find((c) => c.name === "Email")!.ok, true);
    const broken: typeof storage = { ...storage, put: async () => { throw new Error("disk full"); } };
    assert.equal((await runHealthChecks(db, a, { storage: broken, emailSource: "saved" })).find((c) => c.name === "File storage")!.ok, false);
  } finally {
    await db.delete(s.tenants).where(inArray(s.tenants.id, [a]));
    await pool.end();
  }
});
