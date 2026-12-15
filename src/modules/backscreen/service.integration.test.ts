import sharp from "sharp";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";
import "../../core/ai/mock-provider.ts";
import { getImageProvider } from "../../core/ai/image-provider.ts";
import * as s from "../../core/db/schema.ts";
import { createMailer, smtpFromEnv } from "../../core/email/send.ts";
import { createLocalStorage } from "../../core/storage/local.ts";
import {
  BackscreenError, createProjectWithSample, getOwnedProject, listProjects, markOrderPaid, readFile, SAMPLES_PER_DAY, startPurchase, type Deps,
} from "./service.ts";

const url = process.env.DATABASE_URL;
const input = { brandName: "Acme Co", brandColor: "#336699", style: "modern-office" };

const code = async (p: Promise<unknown>) => {
  try { await p; } catch (e) { return e instanceof BackscreenError ? e.code : `other:${String(e)}`; }
  return "no-error";
};

test("BackScreen: sample, purchase, payment and file gating on real MySQL", { skip: !url }, async () => {
  const pool = createPool({ uri: url as string, timezone: "Z", connectionLimit: 10, flags: ["FOUND_ROWS"] });
  const db = drizzle(pool, { schema: s, mode: "default" });
  const run = randomUUID().slice(0, 8);
  const tenantA = randomUUID();
  const tenantB = randomUUID();
  const alice = `alice-${run}`;
  const bob = `bob-${run}`;
  const smtp = smtpFromEnv();
  const deps: Deps = {
    db,
    storage: createLocalStorage(await mkdtemp(path.join(tmpdir(), "bs-"))),
    provider: getImageProvider("mock"),
    mailer: smtp ? createMailer(smtp) : null,
    secretsKey: randomBytes(32),
    baseUrl: "http://localhost:3000",
  };

  try {
    await db.insert(s.tenants).values([{ id: tenantA, type: "direct", name: "A" }, { id: tenantB, type: "direct", name: "B" }]);
    await db.insert(s.user).values([
      { id: alice, name: "Alice", email: `alice-${run}@example.test` },
      { id: bob, name: "Bob", email: `bob-${run}@example.test` },
    ]);

    // input validation
    assert.equal(await code(createProjectWithSample(deps, { tenantId: tenantA, userId: alice, input: { ...input, brandName: "  " } })), "invalid_input");
    assert.equal(await code(createProjectWithSample(deps, { tenantId: tenantA, userId: alice, input: { ...input, brandColor: "red" } })), "invalid_input");
    assert.equal(await code(createProjectWithSample(deps, { tenantId: tenantA, userId: alice, input: { ...input, style: "../../etc" } })), "invalid_input");

    // sample is visible, the full file is locked
    const id = await createProjectWithSample(deps, { tenantId: tenantA, userId: alice, input });
    const sample = await readFile(deps, { tenantId: tenantA, userId: alice, projectId: id, kind: "sample" });
    assert.equal(sample.contentType, "image/jpeg");
    assert.ok(sample.data.length > 1000);
    assert.equal(await code(readFile(deps, { tenantId: tenantA, userId: alice, projectId: id, kind: "final" })), "not_purchased");

    // other people and other tenants cannot see it
    assert.equal(await code(readFile(deps, { tenantId: tenantA, userId: bob, projectId: id, kind: "sample" })), "not_found");
    assert.equal(await code(readFile(deps, { tenantId: tenantB, userId: alice, projectId: id, kind: "sample" })), "not_found");
    assert.equal((await listProjects(db, tenantA, bob)).length, 0);
    assert.equal((await listProjects(db, tenantA, alice)).length, 1);

    // purchase: one order, even with parallel clicks
    const buys = await Promise.all(Array.from({ length: 5 }, () => startPurchase(deps, { tenantId: tenantA, userId: alice, projectId: id })));
    assert.equal(new Set(buys.map((b) => b.orderId)).size, 1, "parallel purchase attempts share one order");
    assert.equal(buys[0]?.total, 499);
    assert.equal(buys[0]?.currency, "USD");
    assert.ok(buys[0]?.instructions.includes(buys[0].orderId));
    const orderRows = await db.select().from(s.orders).where(eq(s.orders.tenantId, tenantA));
    assert.equal(orderRows.length, 1);
    assert.equal(orderRows[0]?.status, "pending");
    assert.equal((await getOwnedProject(db, tenantA, alice, id)).status, "awaiting_payment");
    assert.equal(await code(readFile(deps, { tenantId: tenantA, userId: alice, projectId: id, kind: "final" })), "not_purchased", "still locked while unpaid");

    // someone else's order cannot be marked paid through another tenant
    assert.equal(await code(markOrderPaid(deps, { tenantId: tenantB, orderId: buys[0]!.orderId, actorId: "admin" })), "not_found");

    // payment confirmed: unlocked, email sent once, idempotent
    const paid = await markOrderPaid(deps, { tenantId: tenantA, orderId: buys[0]!.orderId, actorId: "admin" });
    assert.equal(paid.alreadyPaid, false);
    const final = await readFile(deps, { tenantId: tenantA, userId: alice, projectId: id, kind: "final" });
    assert.equal(final.contentType, "image/jpeg");
    const fm = await sharp(final.data).metadata();
    assert.deepEqual([fm.format, fm.width, fm.height], ["jpeg", 1920, 1080], "paid export is a 1920x1080 JPG");
    const mirrored = await readFile(deps, { tenantId: tenantA, userId: alice, projectId: id, kind: "final", mirror: true });
    assert.notDeepEqual(mirrored.data, final.data);
    assert.match(mirrored.filename, /mirrored\.jpg$/);
    assert.ok((await deps.storage.get(tenantA, `bs/${id}/logo.png`)), "the logo layer is kept");
    assert.equal((await getOwnedProject(db, tenantA, alice, id)).status, "purchased");
    assert.equal(await code(startPurchase(deps, { tenantId: tenantA, userId: alice, projectId: id })), "already_paid");
    const again = await markOrderPaid(deps, { tenantId: tenantA, orderId: buys[0]!.orderId, actorId: "admin" });
    assert.equal(again.alreadyPaid, true);
    assert.equal((await db.select().from(s.auditLog).where(eq(s.auditLog.tenantId, tenantA))).length, 1, "one audit entry, not two");

    // a bad logo is refused, a good one is accepted; the daily limit is 5
    assert.equal(await code(createProjectWithSample(deps, { tenantId: tenantA, userId: alice, input, logo: Buffer.from("not an image") })), "invalid_input");
    const goodLogo = await sharp({ create: { width: 200, height: 80, channels: 3, background: "#ffffff" } }).composite([{ input: await sharp({ create: { width: 100, height: 40, channels: 3, background: "#cc0000" } }).png().toBuffer(), left: 50, top: 20 }]).png().toBuffer();
    await createProjectWithSample(deps, { tenantId: tenantA, userId: alice, input, logo: goodLogo });
    for (let i = 0; i < 3; i++) await createProjectWithSample(deps, { tenantId: tenantA, userId: alice, input });
    assert.equal((await listProjects(db, tenantA, alice)).length, 5);
    assert.equal(await code(createProjectWithSample(deps, { tenantId: tenantA, userId: alice, input })), "limit", "5 samples a day");

    if (smtp) {
      assert.equal(paid.emailSent, true, "delivery email should be sent when SMTP is configured");
      const api = process.env.MAILPIT_API ?? "http://127.0.0.1:8025";
      const res = await fetch(`${api}/api/v1/search?query=${encodeURIComponent(`to:alice-${run}@example.test`)}`);
      const body = (await res.json()) as { messages: { Subject: string }[] };
      assert.equal(body.messages.length, 1, "exactly one delivery email");
      assert.equal(body.messages[0]?.Subject, "Your Acme Co backdrop is ready");
    }

    // daily sample limit
    await db.insert(s.bsProjects).values(
      Array.from({ length: SAMPLES_PER_DAY }, () => ({ id: randomUUID(), tenantId: tenantA, userId: bob, brandName: "x", brandColor: "#000000", style: "modern-office" })),
    );
    assert.equal(await code(createProjectWithSample(deps, { tenantId: tenantA, userId: bob, input })), "limit");
  } finally {
    const tids = [tenantA, tenantB];
    for (const t of [s.payments, s.orders, s.bsProjects, s.auditLog, s.tenantConfig]) await db.delete(t).where(inArray(t.tenantId, tids));
    await db.delete(s.user).where(inArray(s.user.id, [alice, bob]));
    await db.delete(s.tenants).where(inArray(s.tenants.id, tids));
    await pool.end();
  }
});

test("BackScreen online payment: redirect checkout, only a matching webhook unlocks, repeats are harmless", { skip: !url }, async () => {
  const { applyPaymentEvents } = await import("../../core/payments/webhook.ts");
  const pool = createPool({ uri: url as string, timezone: "Z", connectionLimit: 10 });
  const db = drizzle(pool, { schema: s, mode: "default" });
  const run = randomUUID().slice(0, 8);
  const tenant = randomUUID();
  const uid = `carol-${run}`;
  const calls: string[] = [];
  const gateway = {
    provider: "fakepay",
    capabilities: { currencies: "any" as const, countries: "any" as const, methods: ["card"], recurring: false, refunds: false },
    createCheckout: async (input: { orderId: string; amount: number }) => { calls.push(`${input.orderId}:${input.amount}`); return { kind: "redirect" as const, url: `https://pay.example/${input.orderId}` }; },
    parseWebhook: async () => [],
  };
  const deps: Deps = {
    db, storage: createLocalStorage(await mkdtemp(path.join(tmpdir(), "bs-"))), provider: getImageProvider("mock"), mailer: null, secretsKey: randomBytes(32), baseUrl: "http://localhost:3000",
    onlineGateway: async () => ({ gateway, config: {} }),
  };
  try {
    await db.insert(s.tenants).values({ id: tenant, type: "direct", name: "C" });
    await db.insert(s.user).values({ id: uid, name: "Carol", email: `carol-${run}@example.test` });
    const id = await createProjectWithSample(deps, { tenantId: tenant, userId: uid, input });
    const buy = await startPurchase(deps, { tenantId: tenant, userId: uid, projectId: id });
    assert.equal(buy.redirectUrl, `https://pay.example/${buy.orderId}`);
    assert.equal((await db.select().from(s.payments).where(eq(s.payments.orderId, buy.orderId)))[0]?.provider, "fakepay");
    const again = await startPurchase(deps, { tenantId: tenant, userId: uid, projectId: id });
    assert.equal(again.orderId, buy.orderId, "second click reuses the order");

    const markPaid = (orderId: string) => markOrderPaid(deps, { tenantId: tenant, orderId, actorId: "system:test" });
    const ev = (over: object) => ({ eventId: `evt-${randomUUID()}`, type: "payment.succeeded" as const, orderId: buy.orderId, amount: 499, currency: "USD", ...over });
    const wrongAmount = await applyPaymentEvents(db, { provider: "fakepay", tenantId: tenant, events: [ev({ amount: 100 })], markPaid });
    const wrongCurrency = await applyPaymentEvents(db, { provider: "fakepay", tenantId: tenant, events: [ev({ currency: "EUR" })], markPaid });
    const wrongTenant = await applyPaymentEvents(db, { provider: "fakepay", tenantId: randomUUID(), events: [ev({})], markPaid });
    assert.deepEqual([wrongAmount.paid, wrongCurrency.paid, wrongTenant.paid], [0, 0, 0]);
    assert.equal((await getOwnedProject(db, tenant, uid, id)).status, "awaiting_payment");

    const sameEvent = ev({});
    const r1 = await applyPaymentEvents(db, { provider: "fakepay", tenantId: tenant, events: [sameEvent, sameEvent], markPaid });
    assert.equal(r1.paid, 2, "both are applied, the second changes nothing");
    assert.equal((await getOwnedProject(db, tenant, uid, id)).status, "purchased");
    assert.equal((await db.select().from(s.auditLog).where(eq(s.auditLog.tenantId, tenant))).length, 1);
    assert.ok((await readFile(deps, { tenantId: tenant, userId: uid, projectId: id, kind: "final" })).data.length > 1000);
  } finally {
    for (const t of [s.payments, s.orders, s.bsProjects, s.auditLog]) await db.delete(t).where(eq(t.tenantId, tenant));
    await db.delete(s.webhookEvents).where(eq(s.webhookEvents.provider, "fakepay"));
    await db.delete(s.user).where(eq(s.user.id, uid));
    await db.delete(s.tenants).where(eq(s.tenants.id, tenant));
    await pool.end();
  }
});
