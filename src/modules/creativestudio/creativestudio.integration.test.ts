import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";
import sharp from "sharp";
import * as s from "../../core/db/schema.ts";
import { makeCleanup } from "../../core/db/test-cleanup.ts";
import { exportUserData, deleteAccount } from "../../core/account/account.ts";
import { mockProvider } from "../../core/ai/mock-provider.ts";
import { AiVendorError } from "../../core/ai/vendor-http.ts";
import { hasAcceptedTerms, hasHeadshotConsent, listRefusals, saveBlockedWords } from "../../core/moderation/moderation.ts";
import { saveAiSettings } from "../../core/ai/usage.ts";
import { saveCreditCosts } from "../../core/payments/credit-costs.ts";
import { savePricing } from "../../core/payments/pricing.ts";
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
  const deps: Deps = { db, storage, secretsKey: KEY, provider: mockProvider };
  const cleanup = makeCleanup(db);
  const tenant = async () => {
    const id = randomUUID();
    await db.insert(s.tenants).values({ id, type: "direct", name: "T" });
    return cleanup.tenant(id);
  };
  const person = async (tenantId: string) => {
    const id = randomUUID();
    await db.insert(s.user).values({ id, name: "P", email: `p-${id.slice(0, 8)}@example.test` });
    cleanup.user(id);
    await db.insert(s.tenantUsers).values({ id: randomUUID(), tenantId, userId: id, role: "member" });
    const workspaceId = await ensurePersonalWorkspace(db, tenantId, id);
    return { id, workspaceId };
  };
  /** Removes the tenants and people this test made, then closes the connection. */
  const end = async () => { await cleanup.run(); await pool.end(); };
  return { end, db, deps, storage, tenant, person };
};

test("creativestudio: upload, list, run tools, charge, refuse and isolate", { skip: !url }, async () => {
  const { end, db, deps, storage, tenant, person } = await setup();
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
    await saveCreditCosts(db, t, { "backscreen.loop": 5, "creativestudio.remove-background": 4, "creativestudio.upscale": 3, "creativestudio.vectorize": 2, "creativestudio.generate-image": 4, "creativestudio.edit-photo": 4, "creativestudio.restyle": 4, "creativestudio.expand-image": 4, "creativestudio.enhance": 1, "creativestudio.design-poster": 5, "creativestudio.brand-mockup": 1, "creativestudio.logo-designer": 6, "creativestudio.headshots": 8 }, KEY);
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

    // Batch B: AI tools on the mock provider. Balance is 11 here.
    const base = { tenantId: t, workspaceId: alice.workspaceId, workspaceIds: [alice.workspaceId], userId: alice.id };
    const gen = await runTool(deps, { ...base, tool: "generate-image", assetId: "", options: { prompt: "a quiet blue living room", size: "wide" } });
    assert.deepEqual([gen.width, gen.height], [1344, 768]);
    assert.equal(gen.parentId, null, "a generated picture has no source");
    assert.equal(await getBalance(db, t, alice.id), 7, "Generate image costs 4");
    await assert.rejects(() => runTool(deps, { ...base, tool: "generate-image", assetId: "", options: { prompt: "   ", size: "wide" } }), /Describe what you want/);
    assert.equal(await getBalance(db, t, alice.id), 7, "an empty prompt costs nothing");

    await addCredits(db, { tenantId: t, userId: alice.id, amount: 13, reason: "test", idempotencyKey: `g-${randomUUID()}` });
    const edited = await runTool(deps, { ...base, tool: "edit-photo", assetId: up.id, options: { instruction: "make the wall green" } });
    assert.equal(edited.parentId, up.id);
    const styled = await runTool(deps, { ...base, tool: "restyle", assetId: up.id, options: { style: "watercolor" } });
    assert.equal(styled.mime, "image/png");
    await assert.rejects(() => runTool(deps, { ...base, tool: "restyle", assetId: up.id, options: { style: "nope" } }), /Choose one of the styles/);
    const wide = await runTool(deps, { ...base, tool: "expand-image", assetId: up.id, options: { ratio: "16:9" } });
    assert.ok(Math.abs(wide.width! / wide.height! - 16 / 9) < 0.02, "the canvas has the new shape");
    await assert.rejects(() => runTool(deps, { ...base, tool: "expand-image", assetId: wide.id, options: { ratio: "16:9" } }), /already has that shape/);
    const better = await runTool(deps, { ...base, tool: "enhance", assetId: up.id, options: {} });
    assert.deepEqual([better.width, better.height], [120, 80]);
    assert.equal(await getBalance(db, t, alice.id), 7, "three AI tools at 4 and Enhance at 1");

    // A provider failure costs nothing; a provider that cannot do the job is refused in plain words
    const failing = { ...mockProvider, key: "failing", editImage: async () => { throw new Error("boom"); } };
    const beforeFail = await getBalance(db, t, alice.id);
    await assert.rejects(() => runTool({ ...deps, provider: failing }, { ...base, tool: "restyle", assetId: up.id, options: { style: "pencil" } }), /boom/);
    assert.equal(await getBalance(db, t, alice.id), beforeFail, "no charge when the provider fails");
    const noEdit = { key: "noedit", generateBackdrop: mockProvider.generateBackdrop };
    await assert.rejects(() => runTool({ ...deps, provider: noEdit }, { ...base, tool: "edit-photo", assetId: up.id, options: { instruction: "x" } }), /cannot do this yet/);
    assert.equal(await getBalance(db, t, alice.id), beforeFail);

    // The monthly AI budget stops the call and nothing is charged
    await saveAiSettings(db, t, { provider: "", costs: { image: 100, loop: 0, assistant: 0 }, monthlyBudget: 50 }, KEY);
    await assert.rejects(() => runTool(deps, { ...base, tool: "generate-image", assetId: "", options: { prompt: "tree", size: "square" } }), /paused/);
    assert.equal(await getBalance(db, t, alice.id), beforeFail);
    await saveAiSettings(db, t, { provider: "", costs: { image: 0, loop: 0, assistant: 0 }, monthlyBudget: 0 }, KEY);

    // Pricing settings: a switched-off tool is refused and costs nothing; the cost per use the Master set is what the usage log records
    await savePricing(db, t, { vendorCosts: { "creativestudio.generate-image": 7 }, targetMarginPct: 50, off: ["creativestudio.restyle"] }, KEY);
    await addCredits(db, { tenantId: t, userId: alice.id, amount: 10, reason: "test", idempotencyKey: `g-${randomUUID()}` });
    const beforeOff = await getBalance(db, t, alice.id);
    await assert.rejects(() => runTool(deps, { ...base, tool: "restyle", assetId: up.id, options: { style: "watercolor" } }), /switched off/);
    assert.equal(await getBalance(db, t, alice.id), beforeOff, "no credits are taken for a switched-off tool");
    const usedBefore = (await db.select().from(s.aiUsage).where(eq(s.aiUsage.tenantId, t))).reduce((n, r) => n + r.cost, 0);
    await runTool(deps, { ...base, tool: "generate-image", assetId: "", options: { prompt: "a tree", size: "square" } });
    const usedAfter = (await db.select().from(s.aiUsage).where(eq(s.aiUsage.tenantId, t))).reduce((n, r) => n + r.cost, 0);
    assert.equal(usedAfter - usedBefore, 7, "the usage log records the cost per use set for this tool");
    await savePricing(db, t, { vendorCosts: {}, targetMarginPct: 50, off: [] }, KEY);
    await runTool(deps, { ...base, tool: "restyle", assetId: up.id, options: { style: "watercolor" } });

    // Batch C: Brand mockup (our code, 1 credit) and Design poster (5 credits; AI background or the customer's own picture)
    await addCredits(db, { tenantId: t, userId: alice.id, amount: 20, reason: "test", idempotencyKey: `g-${randomUUID()}` });
    const b0 = await getBalance(db, t, alice.id);
    const mock = await runTool(deps, { ...base, tool: "brand-mockup", assetId: up.id, options: { template: "mug", color: "sand" } });
    assert.deepEqual([mock.width, mock.height, mock.parentId], [1600, 1200, up.id]);
    assert.equal(await getBalance(db, t, alice.id), b0 - 1, "Brand mockup costs 1");
    await assert.rejects(() => runTool(deps, { ...base, tool: "brand-mockup", assetId: up.id, options: { template: "boat", color: "sand" } }), /Choose one of the products/);
    assert.equal(await getBalance(db, t, alice.id), b0 - 1, "a refused mockup costs nothing");

    const poster = { headline: "Open day", subtitle: "Everyone welcome", details: "Saturday 10 am", shape: "portrait", layout: "bottom", scheme: "ocean" };
    const aiCountBefore = (await db.select().from(s.aiUsage).where(eq(s.aiUsage.tenantId, t))).length;
    const made = await runTool(deps, { ...base, tool: "design-poster", assetId: "", options: { ...poster, prompt: "a sunny school garden" } });
    assert.deepEqual([made.width, made.height], [1200, 1800]);
    assert.equal(await getBalance(db, t, alice.id), b0 - 6, "Design poster costs 5");
    assert.equal((await db.select().from(s.aiUsage).where(eq(s.aiUsage.tenantId, t))).length, aiCountBefore + 1, "an AI background is one logged call");
    const files = await listAssets(db, t, alice.workspaceId, "generated");
    assert.ok(files.some((f) => f.name.endsWith("-design-poster-background.png")), "the background is kept in My Files so the words can be changed later");
    const bgFile = files.find((f) => f.name.endsWith("-design-poster-background.png"))!;
    const again = await runTool(deps, { ...base, tool: "design-poster", assetId: bgFile.id, options: { ...poster, headline: "New words", layout: "left" } });
    assert.equal(again.parentId, bgFile.id);
    assert.equal((await db.select().from(s.aiUsage).where(eq(s.aiUsage.tenantId, t))).length, aiCountBefore + 1, "a picture from My Files needs no AI call");
    assert.equal(await getBalance(db, t, alice.id), b0 - 11);
    await assert.rejects(() => runTool(deps, { ...base, tool: "design-poster", assetId: "", options: { ...poster, prompt: "   " } }), /Describe the background/);
    await assert.rejects(() => runTool(deps, { ...base, tool: "design-poster", assetId: bgFile.id, options: { ...poster, headline: "" } }), /Type the headline/);
    assert.equal(await getBalance(db, t, alice.id), b0 - 11, "refused posters cost nothing");
    const failBg = { ...mockProvider, key: "failing2", generateImage: async () => { throw new Error("boom"); } };
    const filesBefore = (await listAssets(db, t, alice.workspaceId)).length;
    await assert.rejects(() => runTool({ ...deps, provider: failBg }, { ...base, tool: "design-poster", assetId: "", options: { ...poster, prompt: "a tree" } }), /boom/);
    assert.equal(await getBalance(db, t, alice.id), b0 - 11, "no charge when the background fails");
    assert.equal((await listAssets(db, t, alice.workspaceId)).length, filesBefore, "nothing half-saved");
    await savePricing(db, t, { vendorCosts: {}, targetMarginPct: 50, off: ["creativestudio.design-poster", "creativestudio.brand-mockup"] }, KEY);
    await assert.rejects(() => runTool(deps, { ...base, tool: "design-poster", assetId: "", options: { ...poster, prompt: "x" } }), /switched off/);
    await assert.rejects(() => runTool(deps, { ...base, tool: "brand-mockup", assetId: up.id, options: { template: "mug", color: "sand" } }), /switched off/);
    await savePricing(db, t, { vendorCosts: {}, targetMarginPct: 50, off: [] }, KEY);

    // Batch C part 2: Logo designer, shared word check and generated content terms
    const logoOpts = { brandName: "Blue Fox", tagline: "Pet care", about: "a pet shop", style: "modern", palette: "ocean", layout: "above" };
    const l0 = await getBalance(db, t, alice.id);
    await assert.rejects(() => runTool(deps, { ...base, tool: "logo-designer", assetId: "", options: logoOpts }), /generated content terms/);
    assert.equal(await getBalance(db, t, alice.id), l0, "no terms accepted: nothing made, nothing charged");
    await assert.rejects(() => runTool(deps, { ...base, tool: "logo-designer", assetId: "", options: { ...logoOpts, agree: "on", brandName: "Nike Runners" } }), /We can't make that/);
    assert.equal(await getBalance(db, t, alice.id), l0, "a blocked word is free");
    const refusals = await listRefusals(db, t);
    assert.deepEqual([refusals.total, refusals.byReason["blocked-word"]], [1, 1], "the refusal is counted");
    assert.ok(!JSON.stringify(refusals).includes("Runners"), "the typed words are not stored");
    assert.equal(await hasAcceptedTerms(db, t, alice.id), false, "a refused request does not record acceptance");
    const logoMade = await runTool(deps, { ...base, tool: "logo-designer", assetId: "", options: { ...logoOpts, agree: "on" } });
    assert.equal(logoMade.mime, "image/png");
    assert.equal(await getBalance(db, t, alice.id), l0 - 6, "Logo designer costs 6");
    assert.equal(await hasAcceptedTerms(db, t, alice.id), true);
    const logoFiles = (await listAssets(db, t, alice.workspaceId, "generated")).filter((f) => f.tool === "logo-designer");
    assert.deepEqual(logoFiles.map((f) => f.mime).sort(), ["image/png", "image/svg+xml"], "PNG and SVG are both kept");
    await runTool(deps, { ...base, tool: "logo-designer", assetId: "", options: { ...logoOpts, layout: "name" } });
    assert.equal(await getBalance(db, t, alice.id), l0 - 12, "Name only still costs 6 and needs no accept again");
    const refusedByService = { ...mockProvider, key: "refusing", generateImage: async () => { throw new AiVendorError("OpenAI refused the request (400): content_policy_violation"); } };
    await assert.rejects(() => runTool({ ...deps, provider: refusedByService }, { ...base, tool: "logo-designer", assetId: "", options: logoOpts }), /We can't make that/);
    assert.equal(await getBalance(db, t, alice.id), l0 - 12, "an image service refusal is free");
    assert.equal((await listRefusals(db, t)).byReason["image-service"], 1);
    await saveBlockedWords(db, t, "bluefox", KEY);
    await assert.rejects(() => runTool(deps, { ...base, tool: "logo-designer", assetId: "", options: logoOpts }), /We can't make that/);
    await saveBlockedWords(db, t, "", KEY);
    await assert.rejects(() => runTool(deps, { ...base, tool: "generate-image", assetId: "", options: { prompt: "a Pikachu on a bike" } }), /We can't make that/);
    await savePricing(db, t, { vendorCosts: {}, targetMarginPct: 50, off: ["creativestudio.logo-designer"] }, KEY);
    await assert.rejects(() => runTool(deps, { ...base, tool: "logo-designer", assetId: "", options: logoOpts }), /switched off/);
    await savePricing(db, t, { vendorCosts: {}, targetMarginPct: 50, off: [] }, KEY);

    // Batch C part 3: Headshots (selfie never saved, consent once, own-photo confirmation every run)
    const selfie = await sharp({ create: { width: 640, height: 800, channels: 3, background: "#c49a7a" } }).png().toBuffer();
    const hs = { look: "studio", clothing: "suit" };
    await addCredits(db, { tenantId: t, userId: alice.id, amount: 30, reason: "test", idempotencyKey: `g-${randomUUID()}` });
    const h0 = await getBalance(db, t, alice.id);
    const filesBeforeHs = (await db.select().from(s.csAssets).where(eq(s.csAssets.tenantId, t))).length;
    await assert.rejects(() => runTool(deps, { ...base, tool: "headshots", assetId: "", options: { ...hs, own: "on", agree: "on" } }), /Choose a photo first/);
    await assert.rejects(() => runTool(deps, { ...base, tool: "headshots", assetId: "", picture: selfie, options: { ...hs, agree: "on" } }), /18 or older/);
    await assert.rejects(() => runTool(deps, { ...base, tool: "headshots", assetId: "", picture: selfie, options: { ...hs, own: "on" } }), /photo notice/);
    assert.equal(await hasHeadshotConsent(db, t, alice.id), false, "a refused run does not record consent");
    assert.equal(await getBalance(db, t, alice.id), h0, "refused runs cost nothing");
    const shot = await runTool(deps, { ...base, tool: "headshots", assetId: "", picture: selfie, options: { ...hs, own: "on", agree: "on" } });
    assert.deepEqual([shot.width, shot.height, shot.parentId], [1200, 1500, null]);
    assert.equal(await getBalance(db, t, alice.id), h0 - 8, "Headshots costs 8");
    assert.equal((await db.select().from(s.csAssets).where(eq(s.csAssets.tenantId, t))).length, filesBeforeHs + 1, "only the result is saved, the selfie never");
    await runTool(deps, { ...base, tool: "headshots", assetId: "", picture: selfie, options: { ...hs, own: "on" } });
    assert.equal(await getBalance(db, t, alice.id), h0 - 16, "consent is asked once, the own-photo confirmation every run");
    await assert.rejects(() => runTool({ ...deps, provider: { ...mockProvider, key: "failing3", editImage: async () => { throw new Error("boom"); } } }, { ...base, tool: "headshots", assetId: "", picture: selfie, options: { ...hs, own: "on" } }), /boom/);
    assert.equal(await getBalance(db, t, alice.id), h0 - 16, "no charge when the AI fails");
    await assert.rejects(() => runTool(deps, { ...base, tool: "headshots", assetId: "", picture: Buffer.from("not a picture"), options: { ...hs, own: "on" } }), StudioError);
    assert.equal(await getBalance(db, t, alice.id), h0 - 16, "a file that is not a picture costs nothing");

    // Filters
    assert.equal((await listAssets(db, t, alice.workspaceId, "uploads")).length, 1);
    assert.equal((await listAssets(db, t, alice.workspaceId, "generated")).length, 21);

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
    assert.equal((await exportUserData(db, t, alice.id)).creativeStudioFiles.length, 21);
    await deleteAccount(db, storage, t, alice.id);
    assert.equal((await db.select().from(s.csAssets).where(eq(s.csAssets.tenantId, t))).length, 0);
    assert.equal(await storage.exists(t, `cs/${cropped.id}/file`), false);
  } finally {
    await end();
  }
});
