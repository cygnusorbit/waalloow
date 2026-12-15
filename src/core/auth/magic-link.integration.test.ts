import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { test } from "node:test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";
import * as s from "../db/schema.ts";
import { createAuth } from "./auth.ts";

const url = process.env.DATABASE_URL;

test("magic link: creates a verified account, works once, and never for admin or 2FA accounts", { skip: !url }, async () => {
  const pool = createPool({ uri: url as string, timezone: "Z", connectionLimit: 4, flags: ["FOUND_ROWS"] });
  const db = drizzle(pool, { schema: s, mode: "default" });
  const sent: { email: string; url: string }[] = [];
  const auth = createAuth({ db, secret: randomBytes(32).toString("base64"), baseURL: "http://localhost:3000", sendMagicLink: async (m) => void sent.push(m) });
  const run = randomUUID().slice(0, 8);
  const fresh = `fresh-${run}@example.test`;
  const adminEmail = `admin-${run}@example.test`;
  const tfEmail = `tf-${run}@example.test`;
  const headers = new Headers({ origin: "http://localhost:3000" });
  const tokenOf = (u: string) => new URL(u).searchParams.get("token") as string;

  try {
    await db.insert(s.user).values([
      { id: `a-${run}`, name: "Admin", email: adminEmail, role: "admin" },
      { id: `t-${run}`, name: "TF", email: tfEmail, twoFactorEnabled: true },
    ]);

    // a new address gets a link, and following it creates a verified account
    await auth.api.signInMagicLink({ body: { email: fresh, name: "Fresh Person", callbackURL: "/welcome" }, headers });
    assert.equal(sent.length, 1);
    assert.equal(sent[0]?.email, fresh);
    const token = tokenOf(sent[0]!.url);
    const ok = await auth.api.magicLinkVerify({ query: { token }, headers });
    assert.equal(ok?.user.email, fresh);
    const [u] = await db.select().from(s.user).where(eq(s.user.email, fresh));
    assert.equal(u?.emailVerified, true, "the click proves the address");
    assert.notEqual(u?.role, "admin");

    // the link works once
    await assert.rejects(auth.api.magicLinkVerify({ query: { token }, headers }), "second use is refused");

    // admin and 2FA accounts are never emailed a link (password + code only)
    await auth.api.signInMagicLink({ body: { email: adminEmail, callbackURL: "/welcome" }, headers });
    await auth.api.signInMagicLink({ body: { email: tfEmail, callbackURL: "/welcome" }, headers });
    assert.equal(sent.length, 1, "no email for admin or 2FA accounts");
  } finally {
    const emails = [fresh, adminEmail, tfEmail];
    for (const e of emails) {
      const [x] = await db.select({ id: s.user.id }).from(s.user).where(eq(s.user.email, e));
      if (x) {
        await db.delete(s.session).where(eq(s.session.userId, x.id));
        await db.delete(s.account).where(eq(s.account.userId, x.id));
        await db.delete(s.user).where(eq(s.user.id, x.id));
      }
    }
    await db.delete(s.verification).where(eq(s.verification.identifier, "x")).catch(() => undefined);
    await pool.end();
  }
});
