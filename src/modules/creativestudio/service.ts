import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { writeAudit } from "../../core/audit/log.ts";
import { csAssets } from "../../core/db/schema.ts";
import { scoped } from "../../core/db/scoped.ts";
import { crop, ImageToolError, readImage, removeFlatBackground, upscale, vectorize } from "../../core/imaging/tools.ts";
import { getCreditCost } from "../../core/payments/credit-costs.ts";
import { addCredits, getBalance, InsufficientCreditsError, spendCredits } from "../../core/payments/ledger.ts";
import type { TenantStorage } from "../../core/storage/local.ts";

type Db = MySql2Database<Record<string, unknown>>;
export type Deps = { db: Db; storage: TenantStorage; secretsKey: Buffer };
export type Asset = typeof csAssets.$inferSelect;

export class StudioError extends Error {
  code: "not_found" | "invalid_input" | "limit";
  constructor(code: "not_found" | "invalid_input" | "limit", message: string) {
    super(message);
    this.code = code;
  }
}

export type ToolKey = "remove-background" | "upscale" | "crop" | "vectorize";
/** creditAction is the key on the Credits page (Credit costs); Crop has none because it is free. */
export const TOOLS: readonly { key: ToolKey; label: string; blurb: string; creditAction: string | null }[] = [
  { key: "remove-background", label: "Remove background", blurb: "Cut out a subject that sits on one plain background colour. Saves a transparent PNG.", creditAction: "creativestudio.remove-background" },
  { key: "upscale", label: "Upscale", blurb: "Make a picture 2 or 4 times larger with clean edges.", creditAction: "creativestudio.upscale" },
  { key: "crop", label: "Crop", blurb: "Cut a picture to a shape such as square or 16:9. Free.", creditAction: null },
  { key: "vectorize", label: "Vectorize", blurb: "Turn a logo or simple drawing into an SVG with flat colour shapes.", creditAction: "creativestudio.vectorize" },
];
export const findTool = (key: string) => TOOLS.find((t) => t.key === key);

const fileKey = (id: string) => `cs/${id}/file`;
const safeName = (n: string) => (n.split(/[\\/]/).pop() ?? "").replace(/[^A-Za-z0-9._ -]+/g, "-").replace(/^[-. ]+/, "").slice(0, 100) || "picture";
const EXT: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/svg+xml": "svg" };
export const fileExtension = (mime: string) => EXT[mime] ?? "bin";

const saveAsset = async (deps: Deps, a: { tenantId: string; workspaceId: string; userId: string; kind: "upload" | "generated"; tool?: string; name: string; parentId?: string; mime: string; width: number; height: number; data: Buffer }): Promise<Asset> => {
  const id = randomUUID();
  await deps.storage.put(a.tenantId, fileKey(id), a.data);
  try {
    await scoped(deps.db, { tenantId: a.tenantId }).insert(csAssets, {
      id, workspaceId: a.workspaceId, userId: a.userId, kind: a.kind, tool: a.tool ?? null, name: a.name, parentId: a.parentId ?? null, mime: a.mime, width: a.width, height: a.height, bytes: a.data.length,
    });
  } catch (e) {
    await deps.storage.removeFolder(a.tenantId, `cs/${id}`);
    throw e;
  }
  const [row] = await scoped(deps.db, { tenantId: a.tenantId }).select(csAssets, eq(csAssets.id, id));
  return row!;
};

const fromToolError = <T>(work: () => Promise<T>) =>
  work().catch((e) => {
    if (e instanceof ImageToolError) throw new StudioError("invalid_input", e.message);
    throw e;
  });

/** Puts a picture into My Files (Uploads). */
export const uploadAsset = async (deps: Deps, args: { tenantId: string; workspaceId: string; userId: string; fileName: string; data: Buffer }): Promise<Asset> => {
  const info = await fromToolError(() => readImage(args.data));
  return saveAsset(deps, { ...args, kind: "upload", name: safeName(args.fileName), mime: info.mime, width: info.width, height: info.height });
};

/** My Files of one workspace, newest first. */
export const listAssets = (db: Db, tenantId: string, workspaceId: string, filter: "all" | "uploads" | "generated" = "all"): Promise<Asset[]> =>
  scoped(db, { tenantId, workspaceId })
    .selectInWorkspace(csAssets, filter === "all" ? undefined : eq(csAssets.kind, filter === "uploads" ? "upload" : "generated"))
    .orderBy(desc(csAssets.createdAt))
    .limit(200);

/** A file the person may see: it must be in one of their workspaces. */
export const getAsset = async (db: Db, tenantId: string, workspaceIds: string[], id: string): Promise<Asset> => {
  const [row] = await scoped(db, { tenantId }).select(csAssets, eq(csAssets.id, id));
  if (!row || !workspaceIds.includes(row.workspaceId)) throw new StudioError("not_found", "We could not find that file.");
  return row;
};

export const readAssetFile = async (deps: Deps, tenantId: string, workspaceIds: string[], id: string): Promise<{ asset: Asset; data: Buffer }> => {
  const asset = await getAsset(deps.db, tenantId, workspaceIds, id);
  const data = await deps.storage.get(tenantId, fileKey(asset.id));
  if (!data) throw new StudioError("not_found", "We could not find that file.");
  return { asset, data };
};

/** Only the person who added a file may delete it. */
export const deleteAsset = async (deps: Deps, args: { tenantId: string; workspaceIds: string[]; userId: string; id: string }): Promise<void> => {
  const asset = await getAsset(deps.db, args.tenantId, args.workspaceIds, args.id);
  if (asset.userId !== args.userId) throw new StudioError("invalid_input", "Only the person who added this file can delete it.");
  await scoped(deps.db, { tenantId: args.tenantId }).update(csAssets, { parentId: null }, eq(csAssets.parentId, asset.id));
  await scoped(deps.db, { tenantId: args.tenantId }).remove(csAssets, and(eq(csAssets.id, asset.id), eq(csAssets.userId, args.userId))!);
  await deps.storage.removeFolder(args.tenantId, `cs/${asset.id}`);
  await writeAudit(deps.db, args.tenantId, { actorId: args.userId, action: "creativestudio.delete", target: asset.id });
};

const runOne = async (tool: ToolKey, data: Buffer, options: Record<string, string>) => {
  switch (tool) {
    case "upscale":
      return upscale(data, Number(options.factor));
    case "crop": {
      const w = (options.width ?? "").trim();
      return crop(data, { ratio: options.ratio ?? "", focus: options.focus ?? "", outputWidth: w === "" ? undefined : /^\d+$/.test(w) ? Number(w) : NaN });
    }
    case "remove-background":
      return removeFlatBackground(data);
    case "vectorize":
      return vectorize(data);
  }
};

/**
 * Runs one tool on one of the workspace's files and saves the result as a new version in My Files.
 * Nothing is charged unless the tool succeeds: the balance is checked first, the tool runs, then the credits are taken,
 * and they are given back if saving the result fails.
 */
export const runTool = async (deps: Deps, args: { tenantId: string; workspaceId: string; workspaceIds: string[]; userId: string; tool: string; assetId: string; options: Record<string, string> }): Promise<Asset> => {
  const tool = findTool(args.tool);
  if (!tool) throw new StudioError("invalid_input", "Unknown tool.");
  const source = await readAssetFile(deps, args.tenantId, [args.workspaceId], args.assetId);
  const cost = tool.creditAction ? await getCreditCost(deps.db, args.tenantId, deps.secretsKey, tool.creditAction) : 0;
  if (cost > 0) {
    const have = await getBalance(deps.db, args.tenantId, args.userId);
    if (have < cost) throw new StudioError("limit", `${tool.label} costs ${cost} credits and you have ${have}.`);
  }
  const result = await fromToolError(() => runOne(tool.key, source.data, args.options));
  const runId = randomUUID();
  if (cost > 0) {
    try {
      await spendCredits(deps.db, { tenantId: args.tenantId, userId: args.userId, amount: cost, reason: `creativestudio_${tool.key}`, refType: "cs", refId: source.asset.id, idempotencyKey: `cs:${runId}` });
    } catch (e) {
      if (e instanceof InsufficientCreditsError) throw new StudioError("limit", `${tool.label} costs ${cost} credits and you do not have enough.`);
      throw e;
    }
  }
  const base = source.asset.name.replace(/\.[A-Za-z0-9]+$/, "");
  try {
    const saved = await saveAsset(deps, { tenantId: args.tenantId, workspaceId: args.workspaceId, userId: args.userId, kind: "generated", tool: tool.key, name: `${base}-${tool.key}.${fileExtension(result.mime)}`.slice(0, 120), parentId: source.asset.id, mime: result.mime, width: result.width, height: result.height, data: result.data });
    await writeAudit(deps.db, args.tenantId, { actorId: args.userId, action: "creativestudio.run", target: saved.id, detail: { tool: tool.key, credits: cost } });
    return saved;
  } catch {
    if (cost > 0) await addCredits(deps.db, { tenantId: args.tenantId, userId: args.userId, amount: cost, reason: "creativestudio_refund", refType: "cs-refund", refId: source.asset.id, idempotencyKey: `cs-refund:${runId}` });
    throw new StudioError("limit", "We could not save the result this time. Your credits were returned. Please try again.");
  }
};
