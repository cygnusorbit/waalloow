import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { test } from "node:test";
import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";
import * as s from "../db/schema.ts";
import { resolveSmtpWithSource, saveEmailSettings, type EmailSettings } from "./settings.ts";

const url = process.env.DATABASE_URL;

test("email settings: this tenant, then the platform, then the environment; password encrypted at rest", { skip: !url }, async () => {
  const pool = createPool({ uri: url as string, timezone: "Z", connectionLimit: 5, flags: ["FOUND_ROWS"] });
  const db = drizzle(pool, { schema: s, mode: "default" });
  const platform = randomUUID();
  const child = randomUUID();
  const other = randomUUID();
  const key = randomBytes(32);
  const env = { SMTP_HOST: "env.example.test", EMAIL_FROM: "Env <env@example.test>" };
  const base: EmailSettings = { host: "smtp.platform.test", port: 465, secure: true, user: "u@example.test", pass: "app-pass-123", fromName: "Shop", fromAddress: "u@example.test" };
  const ids = [platform, child, other];
  const realError = console.error;
  try {
    await db.insert(s.tenants).values(ids.map((id, i) => ({ id, type: "direct" as const, name: `T${i}` })));
    const look = (tenantId: string, e: Record<string, string | undefined> = env) => resolveSmtpWithSource(db, tenantId, key, { env: e, platformTenantId: platform });

    assert.equal((await look(child, {})).source, "none", "nothing saved and no environment: email is off");
    const fromEnv = await look(child);
    assert.equal(fromEnv.source, "environment");
    assert.equal(fromEnv.config?.host, "env.example.test");

    await saveEmailSettings(db, platform, base, key);
    const viaPlatform = await look(child);
    assert.equal(viaPlatform.source, "platform");
    assert.equal(viaPlatform.config?.host, "smtp.platform.test");
    assert.equal(viaPlatform.config?.from, "Shop <u@example.test>");

    await saveEmailSettings(db, child, { ...base, host: "smtp.child.test", pass: "child-pass-456" }, key);
    const own = await look(child);
    assert.equal(own.source, "saved");
    assert.equal(own.config?.host, "smtp.child.test");
    assert.equal(own.config?.pass, "child-pass-456");
    assert.equal(own.config?.secure, true);
    assert.equal((await look(other)).config?.host, "smtp.platform.test", "another tenant still gets the platform's settings");
    assert.equal((await look(platform)).source, "saved", "the platform's own saved settings count as saved");

    const [raw] = await db.select().from(s.tenantConfig).where(eq(s.tenantConfig.tenantId, child));
    assert.ok(raw?.encrypted, "stored as an encrypted value");
    assert.ok(raw && !raw.value.includes("child-pass") && !raw.value.includes("smtp.child.test"), "nothing readable in the database");

    // A saved value that cannot be decrypted (the secrets key changed) must not break sending: fall back and log.
    console.error = () => undefined;
    const wrongKey = await resolveSmtpWithSource(db, child, randomBytes(32), { env, platformTenantId: platform });
    assert.equal(wrongKey.source, "environment");
  } finally {
    console.error = realError;
    await db.delete(s.tenantConfig).where(inArray(s.tenantConfig.tenantId, ids));
    await db.delete(s.tenants).where(inArray(s.tenants.id, ids));
    await pool.end();
  }
});
