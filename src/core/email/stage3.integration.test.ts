import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { test } from "node:test";
import { and, eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";
import { AiBudgetError, assertAiBudget, getAiSettings, metered, monthSpend, resolveImageProvider, saveAiSettings, usageByMonth } from "../ai/usage.ts";
import { registerImageProvider, type ImageProvider } from "../ai/image-provider.ts";
import { availableImageProviders, getVendorKeys, saveVendorKeys } from "../ai/vendor-keys.ts";
import * as s from "../db/schema.ts";
import { confirmOptin, optOut, recordPendingOptin } from "./optins.ts";
import type { Mail, Mailer } from "./send.ts";
import { addSuppression, canSendMarketing, isSuppressed, listSuppressions, removeSuppression, withSuppression } from "./suppression.ts";
import { getTemplates, loadTemplate, resetTemplate, saveTemplate, TEMPLATE_DEFS } from "./templates.ts";

const url = process.env.DATABASE_URL;

test("AI usage: logged per tenant, budget refuses before the call, failures cost nothing", { skip: !url }, async () => {
  const pool = createPool({ uri: url as string, timezone: "Z", connectionLimit: 5, flags: ["FOUND_ROWS"] });
  const db = drizzle(pool, { schema: s, mode: "default" });
  const [a, b] = [randomUUID(), randomUUID()];
  const key = randomBytes(32);
  const realError = console.error;
  try {
    await db.insert(s.tenants).values([a, b].map((id, i) => ({ id, type: "direct" as const, name: `T${i}` })));
    const args = (tenantId: string, action: "image" | "loop" = "image") => ({ tenantId, module: "backscreen", action, provider: "mock", key });
    await saveAiSettings(db, a, { provider: "", costs: { image: 40, loop: 100, assistant: 1 }, monthlyBudget: 100 }, key);

    assert.equal(await metered(db, args(a), async () => "one"), "one");
    assert.equal(await monthSpend(db, a), 40);
    assert.equal(await monthSpend(db, b), 0, "another tenant's spend is separate");
    await metered(db, args(a), async () => "two");
    assert.equal(await monthSpend(db, a), 80);
    console.error = () => {};
    let ran = false;
    await assert.rejects(() => metered(db, args(a), async () => { ran = true; }), AiBudgetError, "a third image would reach 120 of 100");
    assert.equal(ran, false, "the call never started");
    await assert.rejects(() => metered(db, args(a, "loop"), async () => "never"), AiBudgetError, "80 + 100 passes the budget of 100");
    assert.equal((await assertAiBudget(db, b, "loop", key)).monthlyBudget, 0, "no budget set means no limit");

    // a failed call is recorded with no cost and the real error still comes through
    await saveAiSettings(db, b, { provider: "", costs: { image: 7, loop: 0, assistant: 0 }, monthlyBudget: 0 }, key);
    await assert.rejects(() => metered(db, args(b), async () => { throw new Error("provider down"); }), /provider down/);
    await metered(db, args(b), async () => 1);
    const rows = await usageByMonth(db, b);
    assert.equal(rows.length, 1);
    assert.deepEqual([rows[0]!.ok, rows[0]!.failed, rows[0]!.cost], [1, 1, 7]);

    // a chosen provider is used only while the server has it
    const fake: ImageProvider = { key: "t3-fake", async generateBackdrop() { return Buffer.from("x"); } };
    const fallback: ImageProvider = { key: "t3-fallback", async generateBackdrop() { return Buffer.from("y"); } };
    registerImageProvider(fake);
    await saveAiSettings(db, a, { ...(await getAiSettings(db, a, key)), provider: "t3-fake" }, key);
    assert.equal((await resolveImageProvider(db, a, key, fallback)).key, "t3-fake");
    assert.equal((await resolveImageProvider(db, b, key, fallback)).key, "t3-fallback");
    await saveAiSettings(db, a, { ...(await getAiSettings(db, a, key)), provider: "gone" }, key);
    assert.equal((await resolveImageProvider(db, a, key, fallback)).key, "t3-fallback");

    // a vendor key saved here selects that vendor even when the server has no key of its own
    await saveVendorKeys(db, a, { openai: "sk-saved-0001" }, key);
    await saveAiSettings(db, a, { ...(await getAiSettings(db, a, key)), provider: "openai" }, key);
    assert.equal((await resolveImageProvider(db, a, key, fallback)).key, "openai");
    assert.deepEqual(await getVendorKeys(db, a, key), { openai: "sk-saved-0001" });
    assert.deepEqual(await getVendorKeys(db, b, key), {}, "another tenant has no keys");
    assert.ok((await availableImageProviders(db, a, key)).includes("openai"));
    const [raw] = await db.select().from(s.tenantConfig).where(and(eq(s.tenantConfig.tenantId, a), eq(s.tenantConfig.namespace, "ai_keys")));
    assert.equal(raw?.encrypted, true);
    assert.ok(!raw?.value.includes("sk-saved-0001"), "the key is not stored in plain text");
  } finally {
    console.error = realError;
    await db.delete(s.aiUsage).where(inArray(s.aiUsage.tenantId, [a, b]));
    await db.delete(s.tenantConfig).where(inArray(s.tenantConfig.tenantId, [a, b]));
    await db.delete(s.tenants).where(inArray(s.tenants.id, [a, b]));
    await pool.end();
  }
});

test("suppression and templates: per tenant, marketing rules, bounce goes on the list", { skip: !url }, async () => {
  const pool = createPool({ uri: url as string, timezone: "Z", connectionLimit: 5, flags: ["FOUND_ROWS"] });
  const db = drizzle(pool, { schema: s, mode: "default" });
  const [a, b] = [randomUUID(), randomUUID()];
  const key = randomBytes(32);
  const realError = console.error;
  const realWarn = console.warn;
  try {
    await db.insert(s.tenants).values([a, b].map((id, i) => ({ id, type: "direct" as const, name: `T${i}` })));

    assert.equal(await addSuppression(db, a, { email: " Jo@Example.com ", reason: "manual", note: "asked by phone" }), true);
    assert.equal(await addSuppression(db, a, { email: "jo@example.com", reason: "bounce" }), false, "a second add keeps the first entry");
    assert.equal(await isSuppressed(db, a, "JO@example.com", { marketing: true }), true);
    assert.equal(await isSuppressed(db, a, "jo@example.com", { marketing: false }), false, "a hand-made entry does not block sign-in links");
    assert.equal(await isSuppressed(db, b, "jo@example.com", { marketing: true }), false, "other tenant is not affected");

    await recordPendingOptin(db, a, { email: "kim@example.com", consentText: "yes", source: "signup" });
    assert.equal(await canSendMarketing(db, a, "kim@example.com"), false, "pending is not enough");
    await confirmOptin(db, a, "kim@example.com", "user-1");
    assert.equal(await canSendMarketing(db, a, "kim@example.com"), true);
    await addSuppression(db, a, { email: "kim@example.com", reason: "complaint" });
    assert.equal(await canSendMarketing(db, a, "kim@example.com"), false, "suppressed");
    const kim = (await listSuppressions(db, a)).find((r) => r.email === "kim@example.com")!;
    await removeSuppression(db, b, kim.id);
    assert.equal(await isSuppressed(db, a, "kim@example.com", { marketing: true }), true, "another tenant cannot remove it");
    await removeSuppression(db, a, kim.id);
    assert.equal(await canSendMarketing(db, a, "kim@example.com"), true);
    await optOut(db, a, "kim@example.com");
    assert.equal(await canSendMarketing(db, a, "kim@example.com"), false, "unsubscribed");

    // the mail wrapper
    const sent: string[] = [];
    const wasSent = (to: string) => sent.some((x) => x === to);
    let failWith: unknown = null;
    const inner: Mailer = { async send(m: Mail) { if (failWith) throw failWith; sent.push(m.to); } };
    const wrapped = withSuppression(inner, db, a);
    console.warn = () => {};
    console.error = () => {};
    const mail = (to: string, marketing = false): Mail => ({ to, subject: "s", text: "t", html: "<p>t</p>", ...(marketing ? { headers: { "List-Unsubscribe": "<https://x.test/u>" } } : {}) });
    await wrapped.send(mail("jo@example.com", true));
    assert.equal(sent.length, 0, "marketing skips a suppressed address");
    await wrapped.send(mail("jo@example.com"));
    assert.equal(wasSent("jo@example.com"), true, "sign-in mail still goes to a hand-made entry");

    failWith = Object.assign(new Error("550 5.1.1 unknown"), { responseCode: 550, command: "RCPT TO", response: "550 5.1.1 unknown user" });
    await assert.rejects(() => wrapped.send(mail("gone@example.com")), /550/);
    assert.equal(await isSuppressed(db, a, "gone@example.com", { marketing: false }), true, "a permanent bounce is recorded");
    failWith = Object.assign(new Error("452 mailbox busy"), { responseCode: 452, command: "RCPT TO" });
    await assert.rejects(() => wrapped.send(mail("busy@example.com")), /452/);
    assert.equal(await isSuppressed(db, a, "busy@example.com", { marketing: true }), false, "a temporary failure is not recorded");
    failWith = null;
    await wrapped.send(mail("gone@example.com"));
    assert.equal(wasSent("gone@example.com"), false, "a bounced address is skipped next time");

    // templates: saved per tenant, default text is stored as "no change", reset returns to the default
    const d = TEMPLATE_DEFS.magic_link.defaults;
    assert.equal((await getTemplates(db, a, key)).magic_link.custom, false);
    await saveTemplate(db, a, "magic_link", { subject: "Come in", text: "Go: {{link}}" }, key);
    assert.equal((await loadTemplate(db, a, "magic_link", key))?.subject, "Come in");
    assert.equal(await loadTemplate(db, b, "magic_link", key), undefined, "other tenant keeps the default");
    await saveTemplate(db, a, "magic_link", d, key);
    assert.equal(await loadTemplate(db, a, "magic_link", key), undefined, "default wording is not stored");
    await saveTemplate(db, a, "delivery", { subject: "Ready", text: "{{link}}" }, key);
    await resetTemplate(db, a, "delivery", key);
    assert.equal((await getTemplates(db, a, key)).delivery.custom, false);
  } finally {
    console.error = realError;
    console.warn = realWarn;
    await db.delete(s.emailSuppressions).where(inArray(s.emailSuppressions.tenantId, [a, b]));
    await db.delete(s.emailOptins).where(inArray(s.emailOptins.tenantId, [a, b]));
    await db.delete(s.tenantConfig).where(inArray(s.tenantConfig.tenantId, [a, b]));
    await db.delete(s.tenants).where(inArray(s.tenants.id, [a, b]));
    await pool.end();
  }
});
