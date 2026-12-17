import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";
import * as s from "../db/schema.ts";
import { makeCleanup } from "../db/test-cleanup.ts";
import { assignPlan } from "../subscriptions/service.ts";
import { getStaffRole, listStaff, removeStaff, setStaffRole, StaffError } from "../staff/roles.ts";
import { deleteAccount } from "../account/account.ts";
import { createLocalStorage } from "../storage/local.ts";
import { getBrandKit, saveBrandKit, saveKitLogo, validateKit } from "./brandkit.ts";
import { acceptInvite, createInvite, lookupInvite, revokeInvite } from "./invites.ts";
import { changeMemberRole, ensurePersonalWorkspace, getMembership, listAllWorkspaces, listInvites, listMembers, removeMember, seatLimit, seatsUsed, WorkspaceError } from "./workspaces.ts";

const url = process.env.DATABASE_URL;
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");

const setup = () => {
  const pool = createPool({ uri: url as string, timezone: "Z", connectionLimit: 4 });
  const db = drizzle(pool, { schema: s, mode: "default" });
  const cleanup = makeCleanup(db);
  const tenant = async () => {
    const id = randomUUID();
    await db.insert(s.tenants).values({ id, type: "direct", name: "T" });
    return cleanup.tenant(id);
  };
  const person = async (label: string) => {
    const id = randomUUID();
    await db.insert(s.user).values({ id, name: label, email: `${label}-${id.slice(0, 8)}@example.test` });
    cleanup.user(id);
    return { id, email: `${label}-${id.slice(0, 8)}@example.test` };
  };
  const teamPlan = async (seats: number | null) => {
    const planId = randomUUID();
    await db.insert(s.plans).values({ id: planId, key: `team-${planId.slice(0, 8)}`, name: "Team", status: "active" });
    await db.insert(s.planEntitlements).values({ id: randomUUID(), planId, key: "team.seats", limitValue: seats });
    return planId;
  };
  /** Removes the tenants and people this test made, then closes the connection. */
  const end = async () => { await cleanup.run(); await pool.end(); };
  return { end, db, tenant, person, teamPlan };
};

test("Workspaces: created once per person, Team gate follows the plan, invites, seats and roles", { skip: !url }, async () => {
  const { end, db, tenant, person, teamPlan } = setup();
  try {
    const t = await tenant();
    const t2 = await tenant();
    const owner = await person("owner");
    const guest = await person("guest");
    const stranger = await person("stranger");

    const [a, b] = await Promise.all([ensurePersonalWorkspace(db, t, owner.id), ensurePersonalWorkspace(db, t, owner.id)]);
    assert.equal(a, b, "two requests at once still make one workspace");
    assert.equal(await ensurePersonalWorkspace(db, t, owner.id), a);
    assert.notEqual(await ensurePersonalWorkspace(db, t2, owner.id), a, "another tenant has its own");
    const ws = a;

    assert.equal(await seatLimit(db, t, owner.id), null, "no team entitlement: Team features are off");
    await assert.rejects(createInvite(db, { tenantId: t, workspaceId: ws, actorId: owner.id, email: guest.email, role: "member" }), /Team plan/);

    await assignPlan(db, { tenantId: t, userId: owner.id, planId: await teamPlan(2), source: "manual" });
    assert.equal(await seatLimit(db, t, owner.id), 2);

    const inv = await createInvite(db, { tenantId: t, workspaceId: ws, actorId: owner.id, email: ` ${guest.email.toUpperCase()} `, role: "member" });
    assert.equal(inv.email, guest.email);
    const [stored] = await db.select().from(s.workspaceInvites).where(eq(s.workspaceInvites.workspaceId, ws));
    assert.notEqual(stored!.tokenHash, inv.token, "only a hash is stored");
    assert.equal(await seatsUsed(db, t, ws), 2, "the owner plus the waiting invite");
    await assert.rejects(createInvite(db, { tenantId: t, workspaceId: ws, actorId: owner.id, email: guest.email, role: "member" }), /already has an invite/);
    await assert.rejects(createInvite(db, { tenantId: t, workspaceId: ws, actorId: owner.id, email: stranger.email, role: "member" }), /seats/);
    await assert.rejects(createInvite(db, { tenantId: t, workspaceId: ws, actorId: owner.id, email: "not-an-email", role: "member" }), WorkspaceError);

    assert.equal((await lookupInvite(db, t, inv.token))?.state, "ok");
    assert.equal(await lookupInvite(db, t2, inv.token), null, "the link only works on its own tenant");
    await assert.rejects(acceptInvite(db, { tenantId: t, token: inv.token, userId: stranger.id, userEmail: stranger.email }), /for .* Sign in with that address/);
    await assert.rejects(acceptInvite(db, { tenantId: t, token: "wrong", userId: guest.id, userEmail: guest.email }), /not valid/);
    await assert.rejects(acceptInvite(db, { tenantId: t, token: inv.token, userId: guest.id, userEmail: guest.email, now: new Date(Date.now() + 8 * 86_400_000) }), /expired/);

    await acceptInvite(db, { tenantId: t, token: inv.token, userId: guest.id, userEmail: guest.email });
    assert.equal((await getMembership(db, t, ws, guest.id))?.role, "member");
    await assert.rejects(acceptInvite(db, { tenantId: t, token: inv.token, userId: guest.id, userEmail: guest.email }), /already used/);
    assert.equal((await listInvites(db, t, ws)).length, 0);
    assert.equal((await listMembers(db, t, ws)).length, 2);

    // Roles: a member cannot manage; the owner is protected; the last owner cannot leave.
    await assert.rejects(changeMemberRole(db, t, ws, guest.id, owner.id, "viewer"), /owner or admin/);
    await assert.rejects(changeMemberRole(db, t, ws, owner.id, owner.id, "viewer"), /owner's role/);
    await changeMemberRole(db, t, ws, owner.id, guest.id, "viewer");
    assert.equal((await getMembership(db, t, ws, guest.id))?.role, "viewer");
    await assert.rejects(changeMemberRole(db, t, ws, owner.id, guest.id, "owner"), /admin, member or viewer/);
    await assert.rejects(removeMember(db, t, ws, owner.id, owner.id), /needs an owner/);
    await assert.rejects(removeMember(db, t, ws, stranger.id, guest.id), /owner or admin/);
    await removeMember(db, t, ws, guest.id, guest.id); // anyone may leave
    assert.equal(await getMembership(db, t, ws, guest.id), null);

    // Revoke frees the seat.
    const inv2 = await createInvite(db, { tenantId: t, workspaceId: ws, actorId: owner.id, email: stranger.email, role: "viewer" });
    const [row] = await db.select().from(s.workspaceInvites).where(eq(s.workspaceInvites.email, stranger.email));
    await assert.rejects(revokeInvite(db, t, ws, guest.id, row!.id), /owner or admin/);
    await revokeInvite(db, t, ws, owner.id, row!.id);
    assert.equal(await lookupInvite(db, t, inv2.token), null);

    // Master list is per tenant.
    const all = await listAllWorkspaces(db, t);
    assert.equal(all.length, 1);
    assert.equal(all[0]!.ownerEmail, owner.email);
  } finally {
    await end();
  }
});

test("Brand kit: saved per workspace, logo checked and removed with the account", { skip: !url }, async () => {
  const { end, db, tenant, person } = setup();
  try {
    const t = await tenant();
    const owner = await person("kit");
    const ws = await ensurePersonalWorkspace(db, t, owner.id);
    const other = await ensurePersonalWorkspace(db, t, (await person("kit2")).id);
    assert.equal((await getBrandKit(db, t, ws)).brandName, "");
    await saveBrandKit(db, t, ws, validateKit({ brandName: "Acme", brandColor: "#336699", approvedStyles: ["modern-office"], lockStyles: true }, ["modern-office"]));
    await saveBrandKit(db, t, ws, validateKit({ brandName: "Acme 2", brandColor: "#336699", approvedStyles: ["modern-office"] }, ["modern-office"]));
    assert.equal((await getBrandKit(db, t, ws)).brandName, "Acme 2", "second save updates, not duplicates");
    assert.equal((await getBrandKit(db, t, other)).brandName, "", "another workspace is untouched");
    assert.equal((await getBrandKit(db, randomUUID(), ws)).brandName, "", "another tenant cannot read it");

    const { mkdtemp, access } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const path = await import("node:path");
    const dir = await mkdtemp(path.join(tmpdir(), "kit-"));
    const storage = createLocalStorage(dir);
    await assert.rejects(saveKitLogo(db, storage, t, ws, Buffer.from("<svg onload=alert(1)>")), /PNG, JPG or WebP/);
    await saveKitLogo(db, storage, t, ws, png);
    assert.equal((await getBrandKit(db, t, ws)).hasLogo, true);
    assert.deepEqual(await storage.get(t, `brand/${ws}/logo`), png);

    await deleteAccount(db, storage, t, owner.id);
    assert.equal(await storage.get(t, `brand/${ws}/logo`), null, "the logo goes with the account");
    assert.equal((await getBrandKit(db, t, ws)).brandName, "");
    assert.equal((await listAllWorkspaces(db, t)).length, 1, "only the other person's workspace is left");
    await access(dir);
  } finally {
    await end();
  }
});

test("Staff roles: given by the Master by email, one role each, never to the Master, removed cleanly", { skip: !url }, async () => {
  const { end, db, tenant, person } = setup();
  try {
    const t = await tenant();
    const a = await person("staff");
    const master = await person("master");
    await db.update(s.user).set({ role: "admin" }).where(eq(s.user.id, master.id));
    await assert.rejects(setStaffRole(db, t, a.email, "boss"), StaffError);
    await assert.rejects(setStaffRole(db, t, "nobody@example.test", "support"), /No customer/);
    await assert.rejects(setStaffRole(db, t, master.email, "support"), /Master/);
    await setStaffRole(db, t, a.email.toUpperCase(), "support");
    assert.equal(await getStaffRole(db, t, a.id), "support");
    await setStaffRole(db, t, a.email, "finance");
    assert.equal(await getStaffRole(db, t, a.id), "finance", "changing the role keeps one row");
    assert.equal((await listStaff(db, t)).length, 1);
    assert.equal(await getStaffRole(db, randomUUID(), a.id), null, "the role belongs to one tenant");
    await removeStaff(db, t, a.id);
    assert.equal(await getStaffRole(db, t, a.id), null);
  } finally {
    await end();
  }
});
