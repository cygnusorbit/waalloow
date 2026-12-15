import assert from "node:assert/strict";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { test } from "node:test";
import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";
import * as s from "../db/schema.ts";
import { createAuth } from "./auth.ts";
import { isMaster } from "./master.ts";

const url = process.env.DATABASE_URL;

test("sign-up, sign-in and the Master check work against real MySQL", { skip: !url }, async () => {
  const pool = createPool({ uri: url as string, timezone: "Z", connectionLimit: 4, flags: ["FOUND_ROWS"] });
  const db = drizzle(pool, { schema: s, mode: "default" });
  const auth = createAuth({ db, secret: randomBytes(32).toString("base64"), baseURL: "http://localhost:3000" });
  const run = randomUUID().slice(0, 8);
  const email = `master-${run}@example.test`;
  const platformId = randomUUID();
  const password = `Pw-${randomUUID()}`;

  try {
    await assert.rejects(auth.api.signUpEmail({ body: { name: "Short", email: `short-${run}@example.test`, password: "short" } }), "short passwords are refused");

    await auth.api.signUpEmail({ body: { name: "Master", email, password } });
    const [u] = await db.select().from(s.user).where(eq(s.user.email, email));
    assert.ok(u);
    assert.notEqual(u.role, "admin", "a new account is never admin");

    const signedIn = await auth.api.signInEmail({ body: { email, password } });
    assert.equal(signedIn.user.email, email);
    await assert.rejects(auth.api.signInEmail({ body: { email, password: password + "x" } }), "wrong password is refused");

    const [acct] = await db.select().from(s.account).where(eq(s.account.userId, u.id));
    assert.ok(acct?.password && !acct.password.includes(password), "password is hashed");

    // Master needs BOTH the admin role and platform membership
    await db.insert(s.tenants).values({ id: platformId, type: "platform", name: "P" });
    assert.equal(await isMaster(db, u.id), false, "no role and no membership");
    await db.update(s.user).set({ role: "admin" }).where(eq(s.user.id, u.id));
    assert.equal(await isMaster(db, u.id), false, "role without platform membership");
    await db.insert(s.tenantUsers).values({ id: randomUUID(), tenantId: platformId, userId: u.id, role: "owner" });
    assert.equal(await isMaster(db, u.id), true);
    await db.update(s.user).set({ banned: true }).where(eq(s.user.id, u.id));
    assert.equal(await isMaster(db, u.id), false, "a banned Master is locked out");
    await db.update(s.user).set({ banned: false, role: "user" }).where(eq(s.user.id, u.id));
    assert.equal(await isMaster(db, u.id), false, "membership without the admin role is not enough");
  } finally {
    const users = await db.select({ id: s.user.id }).from(s.user).where(inArray(s.user.email, [email, `short-${run}@example.test`]));
    const ids = users.map((x) => x.id);
    if (ids.length) {
      await db.delete(s.session).where(inArray(s.session.userId, ids));
      await db.delete(s.account).where(inArray(s.account.userId, ids));
      await db.delete(s.tenantUsers).where(inArray(s.tenantUsers.userId, ids));
      await db.delete(s.user).where(inArray(s.user.id, ids));
    }
    await db.delete(s.tenants).where(eq(s.tenants.id, platformId));
    await pool.end();
  }
});

/** RFC 6238 TOTP (SHA-1, 6 digits, 30 s) so the test can act like an authenticator app. */
const totp = (base32Secret: string, at = Date.now()): string => {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const ch of base32Secret.replace(/=+$/, "").toUpperCase()) bits += alphabet.indexOf(ch).toString(2).padStart(5, "0");
  const bytes = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 1000 / 30)));
  const h = createHmac("sha1", bytes).update(counter).digest();
  const o = h[h.length - 1]! & 0xf;
  const code = (((h[o]! & 0x7f) << 24) | (h[o + 1]! << 16) | (h[o + 2]! << 8) | h[o + 3]!) % 1_000_000;
  return String(code).padStart(6, "0");
};

const cookieHeader = (headers: Headers): string =>
  headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");

test("sign-up cannot grant itself the admin role", { skip: !url }, async () => {
  const pool = createPool({ uri: url as string, timezone: "Z", connectionLimit: 4, flags: ["FOUND_ROWS"] });
  const db = drizzle(pool, { schema: s, mode: "default" });
  const auth = createAuth({ db, secret: randomBytes(32).toString("base64"), baseURL: "http://localhost:3000" });
  const email = `sneaky-${randomUUID().slice(0, 8)}@example.test`;
  try {
    // Better Auth refuses the request outright; either way no admin account may come out of it.
    await assert.rejects(
      auth.api.signUpEmail({ body: { name: "Sneaky", email, password: `Pw-${randomUUID()}`, role: "admin" } as never }),
      "a role sent at sign-up must be refused",
    );
    const [u] = await db.select().from(s.user).where(eq(s.user.email, email));
    assert.ok(!u || u.role !== "admin");
  } finally {
    const [u] = await db.select({ id: s.user.id }).from(s.user).where(eq(s.user.email, email));
    if (u) {
      await db.delete(s.account).where(eq(s.account.userId, u.id));
      await db.delete(s.session).where(eq(s.session.userId, u.id));
      await db.delete(s.user).where(eq(s.user.id, u.id));
    }
    await pool.end();
  }
});

test("two-factor: enable, then sign-in needs the code", { skip: !url }, async () => {
  const pool = createPool({ uri: url as string, timezone: "Z", connectionLimit: 4, flags: ["FOUND_ROWS"] });
  const db = drizzle(pool, { schema: s, mode: "default" });
  const auth = createAuth({ db, secret: randomBytes(32).toString("base64"), baseURL: "http://localhost:3000" });
  const email = `tfa-${randomUUID().slice(0, 8)}@example.test`;
  const password = `Pw-${randomUUID()}`;
  try {
    await auth.api.signUpEmail({ body: { name: "Tfa", email, password } });
    const first = await auth.api.signInEmail({ body: { email, password }, returnHeaders: true });
    const cookie = cookieHeader(first.headers);

    const enabled = await auth.api.enableTwoFactor({ body: { password }, headers: new Headers({ cookie }) });
    assert.ok("totpURI" in enabled && enabled.totpURI.startsWith("otpauth://"));
    const secret = new URL(enabled.totpURI).searchParams.get("secret");
    assert.ok(secret);

    // not on until the first code is confirmed
    const verified = await auth.api.verifyTOTP({ body: { code: totp(secret) }, headers: new Headers({ cookie }) });
    assert.ok(verified);

    const again = await auth.api.signInEmail({ body: { email, password } });
    assert.ok("twoFactorRedirect" in again && again.twoFactorRedirect, "password alone must not complete sign-in once 2FA is on");
  } finally {
    const [u] = await db.select({ id: s.user.id }).from(s.user).where(eq(s.user.email, email));
    if (u) {
      await db.delete(s.twoFactor).where(eq(s.twoFactor.userId, u.id));
      await db.delete(s.account).where(eq(s.account.userId, u.id));
      await db.delete(s.session).where(eq(s.session.userId, u.id));
      await db.delete(s.user).where(eq(s.user.id, u.id));
    }
    await pool.end();
  }
});
