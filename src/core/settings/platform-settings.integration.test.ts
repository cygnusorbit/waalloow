import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { test } from "node:test";
import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";
import * as s from "../db/schema.ts";
import { getCaptchaSettings, saveCaptchaSettings } from "./captcha.ts";
import { DEFAULT_LIMITS, getLimits, saveLimits } from "./limits.ts";
import { DEFAULT_CONSENT_TEXT, EMPTY_GENERAL, getGeneralSettings, getLegalSettings, listDomains, saveGeneralSettings, saveLegalSettings } from "./platform-settings.ts";

const url = process.env.DATABASE_URL;

test("platform settings: saved per tenant, legal text kept beside other extra data, limits default, captcha secret encrypted", { skip: !url }, async () => {
  const pool = createPool({ uri: url as string, timezone: "Z", connectionLimit: 5, flags: ["FOUND_ROWS"] });
  const db = drizzle(pool, { schema: s, mode: "default" });
  const a = randomUUID();
  const b = randomUUID();
  const ids = [a, b];
  const key = randomBytes(32);
  try {
    await db.insert(s.tenants).values(ids.map((id, i) => ({ id, type: "direct" as const, name: `P${i}` })));
    await db.insert(s.tenantDomains).values({ id: randomUUID(), tenantId: a, host: `${a}.example.test` });

    assert.deepEqual(await getGeneralSettings(db, a), EMPTY_GENERAL, "nothing saved: blanks");
    assert.equal((await getLegalSettings(db, a)).consentText, DEFAULT_CONSENT_TEXT, "nothing saved: the default wording");
    assert.deepEqual(await getLimits(db, a, key), DEFAULT_LIMITS);
    assert.equal(await getCaptchaSettings(db, a, key), null);

    const g = { ...EMPTY_GENERAL, businessName: "Acme", country: "TH", currency: "THB", timezone: "Asia/Bangkok", taxMode: "inclusive" as const, contactEmail: "hi@acme.test" };
    await saveGeneralSettings(db, a, g);
    assert.deepEqual(await getGeneralSettings(db, a), g);
    await saveGeneralSettings(db, a, { ...g, businessName: "Acme 2", taxMode: "" });
    const again = await getGeneralSettings(db, a);
    assert.equal(again.businessName, "Acme 2");
    assert.equal(again.taxMode, "", "cleared back to not set");
    assert.deepEqual(await getGeneralSettings(db, b), EMPTY_GENERAL, "another tenant is untouched");

    await db.update(s.tenantSettings).set({ extra: { other: 1 } }).where(eq(s.tenantSettings.tenantId, a));
    await saveLegalSettings(db, a, { consentText: "Tell me things", privacyUrl: "https://a.test/p", termsUrl: "" });
    assert.deepEqual(await getLegalSettings(db, a), { consentText: "Tell me things", privacyUrl: "https://a.test/p", termsUrl: "" });
    const [row] = await db.select().from(s.tenantSettings).where(eq(s.tenantSettings.tenantId, a));
    assert.equal((row?.extra as { other?: number }).other, 1, "other data in extra is kept");
    assert.equal((await getGeneralSettings(db, a)).businessName, "Acme 2", "saving legal text does not touch general");
    await saveLegalSettings(db, b, { consentText: "B wording", privacyUrl: "", termsUrl: "" });
    assert.equal((await getLegalSettings(db, a)).consentText, "Tell me things", "tenants do not share wording");

    await saveLimits(db, a, { signupPerEmailPerHour: 2, signupPerIpPerHour: 9, scanPerIpPerMinute: 4, scanPerUserPerMinute: 6 }, key);
    assert.equal((await getLimits(db, a, key)).signupPerIpPerHour, 9);
    assert.deepEqual(await getLimits(db, b, key), DEFAULT_LIMITS);

    await saveCaptchaSettings(db, a, { provider: "turnstile", siteKey: "site-abc", secretKey: "very-secret-xyz" }, key);
    assert.equal((await getCaptchaSettings(db, a, key))?.secretKey, "very-secret-xyz");
    const [cfg] = await db.select().from(s.tenantConfig).where(eq(s.tenantConfig.tenantId, a));
    const raw = (await db.select().from(s.tenantConfig).where(eq(s.tenantConfig.tenantId, a))).filter((r) => r.namespace === "captcha")[0];
    assert.ok(cfg);
    assert.equal(raw?.encrypted, true);
    assert.ok(!raw?.value.includes("very-secret-xyz"), "the secret key is not readable in the database");

    assert.deepEqual(await listDomains(db, a), [{ host: `${a}.example.test`, verified: false }]);
    assert.deepEqual(await listDomains(db, b), []);
  } finally {
    for (const t of [s.tenantConfig, s.tenantSettings, s.tenantDomains]) await db.delete(t).where(inArray(t.tenantId, ids));
    await db.delete(s.tenants).where(inArray(s.tenants.id, ids));
    await pool.end();
  }
});
