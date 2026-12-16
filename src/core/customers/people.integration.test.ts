import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";
import { AccountError, deleteAccount, exportUserData, updateDisplayName } from "../account/account.ts";
import * as s from "../db/schema.ts";
import { addCredits, getBalance } from "../payments/ledger.ts";
import { CREDIT_ACTIONS, getCreditCost, getCreditCosts, saveCreditCosts } from "../payments/credit-costs.ts";
import { createLocalStorage } from "../storage/local.ts";
import { assertCanViewAs, findMemberByEmail, listCustomers, PeopleError, setMemberRole, setSuspended } from "./people.ts";

const url = process.env.DATABASE_URL;

test("customers, roles, suspension, credit costs, export and delete", { skip: !url }, async () => {
  const pool = createPool({ uri: url as string, timezone: "Z", connectionLimit: 5, flags: ["FOUND_ROWS"] });
  const db = drizzle(pool, { schema: s, mode: "default" });
  const platform = randomUUID();
  const t = randomUUID();
  const other = randomUUID();
  const tenantIds = [platform, t, other];
  const key = Buffer.alloc(32, 7);
  const dir = await mkdtemp(path.join(os.tmpdir(), "wlw-"));
  const storage = createLocalStorage(dir);
  const createdUsers: string[] = [];
  const mkUser = async (label: string, role: string | null = null) => {
    const id = randomUUID();
    createdUsers.push(id);
    await db.insert(s.user).values({ id, name: label, email: `${label}-${id}@x.test`, role });
    return id;
  };
  const member = (tenantId: string, userId: string, role: "owner" | "admin" | "staff" | "member") => db.insert(s.tenantUsers).values({ id: randomUUID(), tenantId, userId, role });
  const msg = async (p: Promise<unknown>) => p.then(() => "ok", (e: Error) => e.message);
  try {
    await db.insert(s.tenants).values([
      { id: platform, type: "platform", name: "P" },
      { id: t, type: "direct", name: "T" },
      { id: other, type: "direct", name: "O" },
    ]);
    const master = await mkUser("master", "admin");
    await member(platform, master, "owner");
    const owner = await mkUser("owner");
    const second = await mkUser("second");
    const alice = await mkUser("alice");
    const bob = await mkUser("bob");
    const stranger = await mkUser("stranger");
    await member(t, owner, "owner");
    await member(t, second, "admin");
    await member(t, alice, "member");
    await member(t, bob, "member");
    await member(other, stranger, "member");
    // the master is also a member of tenant t (as the real Master is of the platform tenant); here the platform tenant is p
    await member(t, master, "member");

    await addCredits(db, { tenantId: t, userId: alice, amount: 9, reason: "test", idempotencyKey: `k:${randomUUID()}` });
    await db.insert(s.bsProjects).values({ id: randomUUID(), tenantId: t, userId: alice, brandName: "A", brandColor: "#112233", style: "modern-office" });

    const all = await listCustomers(db, t);
    assert.deepEqual(all.map((c) => c.email.split("-")[0]).sort(), ["alice", "bob", "master", "owner", "second"]);
    const a = all.find((c) => c.id === alice);
    assert.equal(a?.credits, 9);
    assert.equal(a?.backdrops, 1);
    assert.equal((await listCustomers(db, t, { q: "ALI" })).length, 1, "search ignores case");
    assert.equal((await listCustomers(db, t, { q: "%" })).length, 0, "a % in the search is not a wildcard");
    assert.deepEqual((await listCustomers(db, t, { roles: ["owner", "admin"] })).map((c) => c.id).sort(), [owner, second].sort());
    assert.equal((await listCustomers(db, other)).some((c) => c.id === alice), false, "another tenant's customers are not listed");

    // suspension
    const sid = randomUUID();
    await db.insert(s.session).values({ id: sid, userId: alice, token: `tok-${sid}`, expiresAt: new Date(Date.now() + 1e6) });
    assert.match(await msg(setSuspended(db, t, { actorId: owner, targetId: owner, suspended: true })), /own account/);
    assert.match(await msg(setSuspended(db, t, { actorId: owner, targetId: stranger, suspended: true })), /not a customer/);
    await setSuspended(db, t, { actorId: owner, targetId: alice, suspended: true });
    assert.equal((await listCustomers(db, t, { q: "alice" }))[0]?.banned, true);
    assert.equal((await db.select().from(s.session).where(eq(s.session.userId, alice))).length, 0, "suspending ends sessions");
    assert.match(await msg(assertCanViewAs(db, t, owner, alice)), /suspended/);
    await setSuspended(db, t, { actorId: owner, targetId: alice, suspended: false });
    assert.equal(await assertCanViewAs(db, t, owner, alice), (await db.select().from(s.user).where(eq(s.user.id, alice)))[0]?.email);
    assert.match(await msg(assertCanViewAs(db, t, owner, master)), /Master/, "the Master cannot be viewed as or suspended");

    // roles
    assert.equal(await findMemberByEmail(db, t, (await db.select().from(s.user).where(eq(s.user.id, bob)))[0]!.email.toUpperCase()), bob);
    assert.equal(await findMemberByEmail(db, t, "nobody@x.test"), null);
    assert.match(await msg(setMemberRole(db, t, { actorId: owner, targetId: bob, role: "king" as never })), /valid role/);
    assert.deepEqual(await setMemberRole(db, t, { actorId: owner, targetId: bob, role: "staff" }), { from: "member", to: "staff" });
    assert.match(await msg(setMemberRole(db, t, { actorId: owner, targetId: owner, role: "member" })), /own account/);
    assert.match(await msg(setMemberRole(db, t, { actorId: second, targetId: owner, role: "member" })), /at least one owner/);
    await setMemberRole(db, t, { actorId: owner, targetId: second, role: "owner" });
    await setMemberRole(db, t, { actorId: second, targetId: owner, role: "admin" });
    assert.equal((await listCustomers(db, t, { roles: ["owner"] })).length, 1);

    // credit costs
    assert.deepEqual(await getCreditCosts(db, t, key), Object.fromEntries(CREDIT_ACTIONS.map((x) => [x.key, x.defaultCost])), "default when nothing is saved");
    await saveCreditCosts(db, t, { "backscreen.loop": 8 }, key);
    assert.equal(await getCreditCost(db, t, key, "backscreen.loop"), 8);
    assert.equal(await getCreditCost(db, other, key, "backscreen.loop"), 5, "another tenant keeps the default");
    await db.update(s.tenantConfig).set({ value: JSON.stringify({ "backscreen.loop": -4 }) }).where(eq(s.tenantConfig.tenantId, t));
    assert.equal(await getCreditCost(db, t, key, "backscreen.loop"), 5, "a damaged saved value falls back to the default");
    assert.match(await msg(getCreditCost(db, t, key, "nope")), /Unknown/);
    assert.equal(CREDIT_ACTIONS.length, 13);

    // profile, export, delete
    assert.equal(await updateDisplayName(db, alice, "  Alice   B  "), "Alice B");
    assert.match(await msg(updateDisplayName(db, alice, "   ")), /1 to 80/);
    const project = (await db.select().from(s.bsProjects).where(eq(s.bsProjects.userId, alice)))[0]!;
    await storage.put(t, `bs/${project.id}/final.png`, Buffer.from("x"));
    await db.insert(s.emailOptins).values({ id: randomUUID(), tenantId: t, email: (await db.select().from(s.user).where(eq(s.user.id, alice)))[0]!.email.toLowerCase(), userId: alice, source: "signup", consentText: "ok", confirmedAt: new Date() });
    const dump = await exportUserData(db, t, alice);
    assert.equal(dump.profile.name, "Alice B");
    assert.equal(dump.backdrops.length, 1);
    assert.equal(dump.credits.length, 1);
    assert.equal(dump.emailConsent.length, 1);
    assert.equal((await exportUserData(db, t, bob)).backdrops.length, 0, "export holds only that person's data");

    assert.match(await msg(deleteAccount(db, storage, platform, master)), /Master/);
    await deleteAccount(db, storage, t, alice);
    assert.equal(await storage.exists(t, `bs/${project.id}/final.png`), false, "files are removed");
    assert.equal((await db.select().from(s.user).where(eq(s.user.id, alice))).length, 0, "login removed when in no other tenant");
    assert.equal(await getBalance(db, t, alice), 0);
    const [optin] = await db.select().from(s.emailOptins).where(eq(s.emailOptins.tenantId, t));
    assert.ok(optin?.optedOutAt, "the address stays on the do-not-email list");
    assert.equal(optin?.userId, null);
    assert.equal((await listCustomers(db, t)).some((c) => c.id === alice), false);
    assert.ok(await db.select().from(s.user).where(eq(s.user.id, bob)).then((r) => r.length === 1), "other people are untouched");
    assert.ok(AccountError);
    assert.ok(PeopleError);
  } finally {
    const ids = [...tenantIds];
    for (const tb of [s.tenantConfig, s.creditLedger, s.bsProjects, s.emailOptins, s.tenantUsers]) await db.delete(tb).where(inArray(tb.tenantId, ids));
    await db.delete(s.tenants).where(inArray(s.tenants.id, ids));
    if (createdUsers.length) await db.delete(s.user).where(inArray(s.user.id, createdUsers));
    await rm(dir, { recursive: true, force: true });
    await pool.end();
  }
});
