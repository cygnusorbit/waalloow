import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";
import sharp from "sharp";
import * as s from "../../core/db/schema.ts";
import { exportUserData, deleteAccount } from "../../core/account/account.ts";
import { saveCreditCosts } from "../../core/payments/credit-costs.ts";
import { addCredits, getBalance } from "../../core/payments/ledger.ts";
import { createLocalStorage, type TenantStorage } from "../../core/storage/local.ts";
import { ensurePersonalWorkspace } from "../../core/workspaces/workspaces.ts";
import { deleteAsset, getAsset, listAssets, readAssetFile, runTool, StudioError, uploadAsset, type Deps } from "./service.ts";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const url = process.env.DATABASE_URL;
const KEY = Buffer.alloc(32, 7);

const logo = () =>
  sharp({ create: { width: 120, height: 80, channels: 3, background: "#ffffff" } })
    .composite([{ input: { create: { width: 40, height: 40, channels: 3, background: { r: 200, g: 20, b: 20 } } }, left: 40, top: 20 }])
    .png()
    .toBuffer();

const setup = async () => {
  const pool = createPool({ uri: url as string, timezone: "Z", connectionLimit: 4 });
  const db = drizzle(pool, { schema: s, mode: "default" });
  const storage: TenantStorage = createLocalStorage(await mkdtemp(path.join(tmpdir(), "cs-")));
  const deps: Deps = { db, storage, secretsKey: KEY };
  const tenant = async () => {
    const id = randomUUID();
    await db.insert(s.tenants).values({ id, type: "direct", name: "T" });
    return id;
  };
  const person = async (tenantId: string) => {
    const id = randomUUID();
    await db.insert(s.user).values({ id, name: "P", email: `p-${id.slice(0, 8)}@example.test` });
    await db.insert(s.tenantUsers).values({ id: randomUUID(), tenantId, userId: id, role: "member" });
    const workspaceId = await ensurePersonalWorkspace(db, tenantId, id);
    return { id, workspaceId };
  };
  return { pool, db, deps, storage, tenant, person };
};

test("creativestudio: upload, list, run tools, charge, refuse and isolate", { skip: !url }, async () => {
  const { pool, db, deps, storage, tenant, person } = await setup();
  try {
    const t = await tenant();
    const alice = await person(t);
    const bob = await person(t);
    const otherTenant = await tenant();

    // upload: real images only
    const up = await uploadAsset(deps, { tenantId: t, workspaceId: alice.workspaceId, userId: alice.id, fileName: "../My Logo!.png", data: await logo() });
    assert.equal(up.name, "My Logo-.png", "the name is cleaned and cannot climb out of the folder");
    assert.equal(up.kind, "upload");
    await assert.rejects(() => uploadAsset(deps, { tenantId: t, workspaceId: alice.workspaceId, userId: alice.id, fileName: "x.png", data: Buffer.from("nope") }), StudioError);

    // Crop is free
    const cropped = await runTool(deps, { tenantId: t, workspaceId: alice.workspaceId, workspaceIds: [alice.workspaceId], userId: alice.id, tool: "crop", assetId: up.id, options: { ratio: "1:1", focus: "center" } });
    assert.equal(cropped.kind, "generated");
    assert.equal(cropped.parentId, up.id, "a result points at its source");
    assert.deepEqual([cropped.width, cropped.height], [80, 80]);
    assert.equal(await getBalance(db, t, alice.id), 0);

    // A paid tool needs credits and nothing is saved or charged without them
    const before = (await listAssets(db, t, alice.workspaceId)).length;
    await assert.rejects(() => runTool(deps, { tenantId: t, workspaceId: alice.workspaceId, workspaceIds: [alice.workspaceId], userId: alice.id, tool: "upscale", assetId: up.id, options: { factor: "2" } }), /costs 3 credits and you have 0/);
    assert.equal((await listAssets(db, t, alice.workspaceId)).length, before);

    await addCredits(db, { tenantId: t, userId: alice.id, amount: 20, reason: "test", idempotencyKey: `g-${randomUUID()}` });
    const big = await runTool(deps, { tenantId: t, workspaceId: alice.workspaceId, workspaceIds: [alice.workspaceId], userId: alice.id, tool: "upscale", assetId: up.id, options: { factor: "2" } });
    assert.deepEqual([big.width, big.height], [240, 160]);
    assert.equal(await getBalance(db, t, alice.id), 17, "default Upscale cost is 3");

    // The Master's saved cost is what is charged
    await saveCreditCosts(db, t, { "backscreen.loop": 5, "creativestudio.remove-background": 4, "creativestudio.upscale": 3, "creativestudio.vectorize": 2 }, KEY);
    const cut = await runTool(deps, { tenantId: t, workspaceId: alice.workspaceId, workspaceIds: [alice.workspaceId], userId: alice.id, tool: "remove-background", assetId: up.id, options: {} });
    assert.equal(cut.mime, "image/png");
    assert.equal(await getBalance(db, t, alice.id), 13);

    // A tool that fails on this picture costs nothing
    await assert.rejects(() => runTool(deps, { tenantId: t, workspaceId: alice.workspaceId, workspaceIds: [alice.workspaceId], userId: alice.id, tool: "remove-background", assetId: cut.id, options: {} }), /already has a transparent/);
    assert.equal(await getBalance(db, t, alice.id), 13, "no charge for a failed run");

    const svg = await runTool(deps, { tenantId: t, workspaceId: alice.workspaceId, workspaceIds: [alice.workspaceId], userId: alice.id, tool: "vectorize", assetId: up.id, options: {} });
    assert.equal(svg.mime, "image/svg+xml");
    assert.equal(await getBalance(db, t, alice.id), 11);
    assert.ok((await readAssetFile(deps, t, [alice.workspaceId], svg.id)).data.toString().startsWith("<svg"));

    // Bad options and unknown tools
    await assert.rejects(() => runTool(deps, { tenantId: t, workspaceId: alice.workspaceId, workspaceIds: [alice.workspaceId], userId: alice.id, tool: "upscale", assetId: up.id, options: { factor: "9" } }), /2x or 4x/);
    await assert.rejects(() => runTool(deps, { tenantId: t, workspaceId: alice.workspaceId, workspaceIds: [alice.workspaceId], userId: alice.id, tool: "sparkle", assetId: up.id, options: {} }), /Unknown tool/);
    assert.equal(await getBalance(db, t, alice.id), 11);

    // Filters
    assert.equal((await listAssets(db, t, alice.workspaceId, "uploads")).length, 1);
    assert.equal((await listAssets(db, t, alice.workspaceId, "generated")).length, 4);

    // Isolation: another workspace and another tenant cannot see or use these files
    await assert.rejects(() => getAsset(db, t, [bob.workspaceId], up.id), StudioError);
    await assert.rejects(() => runTool(deps, { tenantId: t, workspaceId: bob.workspaceId, workspaceIds: [bob.workspaceId], userId: bob.id, tool: "crop", assetId: up.id, options: { ratio: "1:1", focus: "center" } }), StudioError);
    await assert.rejects(() => getAsset(db, otherTenant, [alice.workspaceId], up.id), StudioError);
    assert.deepEqual(await listAssets(db, t, bob.workspaceId), []);

    // Delete: only the person who added it; the chain is kept
    await assert.rejects(() => deleteAsset(deps, { tenantId: t, workspaceIds: [alice.workspaceId], userId: bob.id, id: up.id }), /Only the person who added/);
    await deleteAsset(deps, { tenantId: t, workspaceIds: [alice.workspaceId], userId: alice.id, id: up.id });
    assert.equal(await storage.exists(t, `cs/${up.id}/file`), false);
    assert.equal((await getAsset(db, t, [alice.workspaceId], cropped.id)).parentId, null, "a result stays when its source is deleted");

    // Download my data lists the files; deleting the account removes rows and files
    assert.equal((await exportUserData(db, t, alice.id)).creativeStudioFiles.length, 4);
    await deleteAccount(db, storage, t, alice.id);
    assert.equal((await db.select().from(s.csAssets).where(eq(s.csAssets.tenantId, t))).length, 0);
    assert.equal(await storage.exists(t, `cs/${cropped.id}/file`), false);
  } finally {
    await pool.end();
  }
});
