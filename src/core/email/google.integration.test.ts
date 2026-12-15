import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { test } from "node:test";
import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";
import * as s from "../db/schema.ts";
import { getGoogleSettings, saveGoogleSettings } from "./google.ts";
import { resolveMailerWithSource, saveEmailSettings } from "./settings.ts";

const url = process.env.DATABASE_URL;
const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });

test("Gmail connection: stored encrypted, wins over SMTP at the same level, and is ignored until connected", { skip: !url }, async () => {
  const pool = createPool({ uri: url as string, timezone: "Z", connectionLimit: 5, flags: ["FOUND_ROWS"] });
  const db = drizzle(pool, { schema: s, mode: "default" });
  const platform = randomUUID();
  const child = randomUUID();
  const other = randomUUID();
  const key = randomBytes(32);
  const ids = [platform, child, other];
  const smtp = { host: "smtp.child.test", port: 465, secure: true, user: "u@example.test", pass: "smtp-pass-1", fromName: "Shop", fromAddress: "u@example.test" };
  const google = { clientId: "cid.apps.googleusercontent.com", clientSecret: "client-secret-xyz", refreshToken: "refresh-token-abc", address: "me@gmail.com" };
  const calls: string[] = [];
  const fake = async (input: string | URL) => {
    calls.push(String(input));
    return String(input).includes("/token") ? json({ access_token: "at", expires_in: 3600 }) : json({ id: "m1" });
  };
  const look = (tenantId: string) => resolveMailerWithSource(db, tenantId, key, { env: {}, platformTenantId: platform, fetch: fake });
  try {
    await db.insert(s.tenants).values(ids.map((id, i) => ({ id, type: "direct" as const, name: `G${i}` })));

    await saveEmailSettings(db, child, smtp, key);
    assert.equal((await look(child)).source, "saved", "SMTP only");

    await saveGoogleSettings(db, child, { ...google, refreshToken: "", address: "" }, key);
    assert.equal((await look(child)).source, "saved", "client saved but not connected: still SMTP");

    await saveGoogleSettings(db, child, google, key);
    const connected = await look(child);
    assert.equal(connected.source, "google", "connected Gmail wins over SMTP at the same level");
    await connected.mailer?.send({ to: "x@y.test", subject: "s", text: "t", html: "<p>t</p>" });
    assert.ok(calls.some((c) => c.includes("gmail.googleapis.com")), "sent through the Gmail API");

    const [raw] = await db.select().from(s.tenantConfig).where(eq(s.tenantConfig.tenantId, child));
    const rows = await db.select().from(s.tenantConfig).where(eq(s.tenantConfig.tenantId, child));
    for (const r of rows) {
      assert.ok(r.encrypted, `${r.namespace} is encrypted`);
      assert.ok(!r.value.includes("refresh-token-abc") && !r.value.includes("client-secret-xyz") && !r.value.includes("me@gmail.com"), `${r.namespace} shows nothing readable`);
    }
    assert.ok(raw);
    assert.deepEqual(await getGoogleSettings(db, child, key), google);

    await saveGoogleSettings(db, platform, { ...google, address: "platform@gmail.com" }, key);
    assert.equal((await look(other)).source, "platform-google", "another tenant falls back to the platform's Gmail");
    assert.equal((await look(child)).source, "google", "its own connection still wins");
    assert.equal(await getGoogleSettings(db, other, key), null, "no leak across tenants");
  } finally {
    await db.delete(s.tenantConfig).where(inArray(s.tenantConfig.tenantId, ids));
    await db.delete(s.tenants).where(inArray(s.tenants.id, ids));
    await pool.end();
  }
});
