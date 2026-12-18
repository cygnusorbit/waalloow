import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { writeAudit } from "../../core/audit/log.ts";
import { AiBudgetError, metered, resolveImageProvider } from "../../core/ai/usage.ts";
import { AiVendorError } from "../../core/ai/vendor-http.ts";
import type { ImageProvider } from "../../core/ai/image-provider.ts";
import { csAssets } from "../../core/db/schema.ts";
import { scoped } from "../../core/db/scoped.ts";
import { cleanPrompt, editPrompt, enhance, finishAiResult, finishExpand, generateSize, planExpand, prepareForAi, restylePrompt } from "../../core/imaging/ai-tools.ts";
import { finishHeadshot, headshotChoices, headshotPrompt } from "../../core/imaging/headshot.ts";
import { logoChoices, logoIconPrompt, logoText, makeLogo } from "../../core/imaging/logo-designer.ts";
import { makeMockup } from "../../core/imaging/mockup.ts";
import { makePoster, posterShape, posterText } from "../../core/imaging/poster.ts";
import { crop, ImageToolError, readImage, removeFlatBackground, upscale, vectorize } from "../../core/imaging/tools.ts";
import { assertAllowed, hasAcceptedTerms, hasHeadshotConsent, ModerationError, recordHeadshotConsent, recordRefusal, recordTermsAccepted, REFUSED_MESSAGE } from "../../core/moderation/moderation.ts";
import { getCreditCost } from "../../core/payments/credit-costs.ts";
import { getPricing, isActionOn } from "../../core/payments/pricing.ts";
import { addCredits, getBalance, InsufficientCreditsError, spendCredits } from "../../core/payments/ledger.ts";
import type { TenantStorage } from "../../core/storage/local.ts";

type Db = MySql2Database<Record<string, unknown>>;
/** `provider` is the server's image provider; the Master's choice on AI providers and cost wins over it. */
export type Deps = { db: Db; storage: TenantStorage; secretsKey: Buffer; provider: ImageProvider };
export type Asset = typeof csAssets.$inferSelect;

export class StudioError extends Error {
  code: "not_found" | "invalid_input" | "limit";
  constructor(code: "not_found" | "invalid_input" | "limit", message: string) {
    super(message);
    this.code = code;
  }
}

export type ToolKey = "remove-background" | "upscale" | "crop" | "vectorize" | "generate-image" | "edit-photo" | "restyle" | "expand-image" | "enhance" | "design-poster" | "brand-mockup" | "logo-designer" | "headshots";
/** creditAction is the key on the Credits page (Credit costs); Crop has none because it is free. `needsPicture` is false for Generate image; `optionalPicture` tools may start from a picture but do not need one; `ai` tools call the image provider (Design poster only when no picture is given). */
export const TOOLS: readonly { key: ToolKey; label: string; blurb: string; creditAction: string | null; needsPicture: boolean; optionalPicture?: boolean; selfie?: boolean; ai: boolean }[] = [
  { key: "headshots", label: "Headshots", blurb: "Upload a selfie and get a professional headshot. Your selfie is sent to our image provider to make the result and is never saved by us.", creditAction: "creativestudio.headshots", needsPicture: false, selfie: true, ai: true },
  { key: "generate-image", label: "Generate image", blurb: "Describe a picture and get it made. Saved in My Files.", creditAction: "creativestudio.generate-image", needsPicture: false, ai: true },
  { key: "design-poster", label: "Design poster", blurb: "Type your words, pick a layout and a colour mood. The background is made for you from a description, or use a picture from My Files. The text is set by our code, so it is spelled exactly as you typed.", creditAction: "creativestudio.design-poster", needsPicture: false, optionalPicture: true, ai: true },
  { key: "logo-designer", label: "Logo designer", blurb: "Type your brand name, pick a style and colours, and get a logo as a transparent PNG and a clean SVG. The icon is drawn by AI; our code sets your name in real letters, so it is spelled exactly as you typed.", creditAction: "creativestudio.logo-designer", needsPicture: false, ai: true },
  { key: "brand-mockup", label: "Brand mockup", blurb: "See your logo on a business card, mug, wall sign or T-shirt. Our code draws the product and places your logo exactly, no AI.", creditAction: "creativestudio.brand-mockup", needsPicture: true, ai: false },
  { key: "edit-photo", label: "Edit photo", blurb: "Describe a change to your picture, such as a new wall colour or evening light.", creditAction: "creativestudio.edit-photo", needsPicture: true, ai: true },
  { key: "restyle", label: "Restyle", blurb: "Turn a picture into a painting, sketch or another look, keeping what is in it.", creditAction: "creativestudio.restyle", needsPicture: true, ai: true },
  { key: "expand-image", label: "Expand image", blurb: "Make the canvas wider or taller; the new edges are painted to match and your picture stays exactly as it was.", creditAction: "creativestudio.expand-image", needsPicture: true, ai: true },
  { key: "enhance", label: "Enhance", blurb: "Clean up noise, even out the tones and sharpen. Done by our own code, no AI.", creditAction: "creativestudio.enhance", needsPicture: true, ai: false },
  { key: "remove-background", label: "Remove background", blurb: "Cut out a subject that sits on one plain background colour. Saves a transparent PNG.", creditAction: "creativestudio.remove-background", needsPicture: true, ai: false },
  { key: "upscale", label: "Upscale", blurb: "Make a picture 2 or 4 times larger with clean edges.", creditAction: "creativestudio.upscale", needsPicture: true, ai: false },
  { key: "crop", label: "Crop", blurb: "Cut a picture to a shape such as square or 16:9. Free.", creditAction: null, needsPicture: true, ai: false },
  { key: "vectorize", label: "Vectorize", blurb: "Turn a logo or simple drawing into an SVG with flat colour shapes.", creditAction: "creativestudio.vectorize", needsPicture: true, ai: false },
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

/** Removes a file that was just saved when the rest of a run could not be saved. */
const discardAsset = async (deps: Deps, tenantId: string, id: string) => {
  await scoped(deps.db, { tenantId }).remove(csAssets, eq(csAssets.id, id));
  await deps.storage.removeFolder(tenantId, `cs/${id}`);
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

/**
 * `extras` are more files saved with the main result: the picture a poster was set on when the AI made it (so the words can be changed later
 * without a new AI picture), or the SVG that goes with a logo PNG. `suffix` is added to the file name; empty keeps the main name.
 */
type Result = { data: Buffer; width: number; height: number; mime: string; extras?: { suffix: string; data: Buffer; width: number; height: number; mime: string }[] };

/** The image service itself refused the words or the picture (its own safety checks). Counted like our own refusals. */
class ServiceRefusal extends StudioError {}
const VENDOR_REFUSAL = /moderation|safety|content[ _-]?policy|policy violation|not allowed|inappropriate|blocked/i;

/** One call to the image provider, counted against the monthly AI budget and logged with its cost. A vendor failure is shown in plain words and the details stay in the server log. */
const aiCall = async <T>(deps: Deps, tenantId: string, tool: ToolKey, method: "generateImage" | "editImage", fn: (p: ImageProvider) => Promise<T>): Promise<T> => {
  const provider = await resolveImageProvider(deps.db, tenantId, deps.secretsKey, deps.provider);
  if (!provider[method]) throw new StudioError("invalid_input", "The image service that is switched on cannot do this yet. Ask the site owner to pick another one on AI providers and cost.");
  const actionKey = findTool(tool)?.creditAction;
  const unitCost = actionKey ? (await getPricing(deps.db, tenantId, deps.secretsKey)).vendorCosts[actionKey] : undefined;
  try {
    return await metered(deps.db, { tenantId, module: "creativestudio", action: "image", provider: provider.key, key: deps.secretsKey, unitCost }, () => fn(provider));
  } catch (e) {
    if (e instanceof AiBudgetError) throw new StudioError("limit", e.message);
    if (e instanceof AiVendorError) {
      console.error("[creativestudio] image service error:", e.message);
      if (VENDOR_REFUSAL.test(e.message)) throw new ServiceRefusal("invalid_input", REFUSED_MESSAGE);
      throw new StudioError("limit", "The image service could not finish this time. Nothing was charged. Please try again.");
    }
    throw e;
  }
};

const runOne = async (deps: Deps, tenantId: string, tool: ToolKey, data: Buffer | null, options: Record<string, string>): Promise<Result> => {
  switch (tool) {
    case "upscale":
      return upscale(data!, Number(options.factor));
    case "crop": {
      const w = (options.width ?? "").trim();
      return crop(data!, { ratio: options.ratio ?? "", focus: options.focus ?? "", outputWidth: w === "" ? undefined : /^\d+$/.test(w) ? Number(w) : NaN });
    }
    case "remove-background":
      return removeFlatBackground(data!);
    case "vectorize":
      return vectorize(data!);
    case "enhance":
      return enhance(data!);
    case "brand-mockup":
      return makeMockup(data!, options.template ?? "", options.color ?? "");
    case "design-poster": {
      const text = posterText({ headline: options.headline, subtitle: options.subtitle, details: options.details });
      const shape = posterShape(options.shape ?? "");
      if (data) return makePoster(data, { shape: options.shape ?? "", layout: options.layout ?? "", scheme: options.scheme ?? "", text });
      const prompt = cleanPrompt(options.prompt ?? "", "Describe the background, or choose a picture from My Files,");
      const { width, height } = generateSize(shape.ai);
      const bg = await finishAiResult(await aiCall(deps, tenantId, tool, "generateImage", (p) => p.generateImage!({ prompt: `${prompt}. A poster background with calm, uncluttered areas for text. No words, no letters, no logos.`, width, height })), width, height);
      return { ...(await makePoster(bg.data, { shape: options.shape ?? "", layout: options.layout ?? "", scheme: options.scheme ?? "", text })), extras: [{ suffix: "background", data: bg.data, width: bg.width, height: bg.height, mime: "image/png" }] };
    }
    case "logo-designer": {
      const text = logoText({ name: options.brandName, tagline: options.tagline, about: options.about });
      const { style, palette, layout } = logoChoices({ style: options.style, palette: options.palette, layout: options.layout });
      let icon: Buffer | null = null;
      if (layout.key !== "name") {
        const { width, height } = generateSize("square");
        icon = (await finishAiResult(await aiCall(deps, tenantId, tool, "generateImage", (p) => p.generateImage!({ prompt: logoIconPrompt(text.about, style, palette), width, height })), width, height)).data;
      }
      const logo = await makeLogo(icon, { text, layout: layout.key, palette: palette.key });
      return { data: logo.data, width: logo.width, height: logo.height, mime: logo.mime, extras: [{ suffix: "", ...logo.svg }] };
    }
    case "headshots": {
      const { look, clothing } = headshotChoices({ look: options.look, clothing: options.clothing });
      const src = await prepareForAi(data!);
      const out = await aiCall(deps, tenantId, tool, "editImage", (p) => p.editImage!({ prompt: headshotPrompt(look, clothing), image: src.data, width: src.width, height: src.height }));
      return finishHeadshot(out);
    }
    case "generate-image": {
      const prompt = cleanPrompt(options.prompt ?? "");
      const { width, height } = generateSize(options.size ?? "square");
      return finishAiResult(await aiCall(deps, tenantId, tool, "generateImage", (p) => p.generateImage!({ prompt, width, height })), width, height);
    }
    case "edit-photo":
    case "restyle": {
      const prompt = tool === "restyle" ? restylePrompt(options.style ?? "") : editPrompt(options.instruction ?? "");
      const src = await prepareForAi(data!);
      return finishAiResult(await aiCall(deps, tenantId, tool, "editImage", (p) => p.editImage!({ prompt, image: src.data, width: src.width, height: src.height })), src.width, src.height);
    }
    case "expand-image": {
      const plan = await planExpand(data!, options.ratio ?? "");
      const painted = await aiCall(deps, tenantId, tool, "editImage", (p) =>
        p.editImage!({ prompt: "Extend this scene naturally into the blurred empty edges. Keep the centre exactly as it is.", image: plan.canvas, width: plan.canvasWidth, height: plan.canvasHeight }),
      );
      return finishExpand(plan, painted);
    }
  }
};

/** The boxes a person types words into. Each is checked against the Moderation list before anything is made or charged. */
const MODERATED_OPTIONS = ["prompt", "instruction", "headline", "subtitle", "details", "brandName", "tagline", "about"] as const;

const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "image";

/**
 * Runs one tool and saves the result as a new file in My Files (for tools that start from a picture, a new version of it).
 * Nothing is charged unless the tool succeeds: the balance is checked first, the tool runs, then the credits are taken,
 * and they are given back if saving the result fails.
 */
export const runTool = async (deps: Deps, args: { tenantId: string; workspaceId: string; workspaceIds: string[]; userId: string; tool: string; assetId: string; options: Record<string, string>; picture?: Buffer }): Promise<Asset> => {
  const tool = findTool(args.tool);
  if (!tool) throw new StudioError("invalid_input", "Unknown tool.");
  if (tool.creditAction && !(await isActionOn(deps.db, args.tenantId, deps.secretsKey, tool.creditAction))) throw new StudioError("limit", `${tool.label} is switched off for now.`);
  const typed = MODERATED_OPTIONS.map((k) => args.options[k] ?? "").filter((t) => t.trim() !== "");
  if (typed.length > 0) {
    try {
      await assertAllowed(deps.db, { tenantId: args.tenantId, userId: args.userId, tool: tool.key, texts: typed, key: deps.secretsKey });
    } catch (e) {
      if (e instanceof ModerationError) throw new StudioError("invalid_input", e.message);
      throw e;
    }
  }
  if (tool.key === "logo-designer" && !(await hasAcceptedTerms(deps.db, args.tenantId, args.userId))) {
    if (args.options.agree !== "on") throw new StudioError("invalid_input", "Please read the generated content terms and turn on the switch to accept them first.");
    await recordTermsAccepted(deps.db, args.tenantId, args.userId);
  }
  if (tool.selfie) {
    // A selfie comes in with the request and is never saved: it is used for this one run and dropped.
    if (!args.picture) throw new StudioError("invalid_input", "Choose a photo first.");
    if (args.options.own !== "on") throw new StudioError("invalid_input", "Please confirm the photo is of you, or that you have the person's permission, and that the person is 18 or older.");
    if (!(await hasHeadshotConsent(deps.db, args.tenantId, args.userId))) {
      if (args.options.agree !== "on") throw new StudioError("invalid_input", "Please read the photo notice and turn on the switch to accept it first.");
      await recordHeadshotConsent(deps.db, args.tenantId, args.userId);
    }
  }
  const source = tool.needsPicture || (tool.optionalPicture && args.assetId) ? await readAssetFile(deps, args.tenantId, [args.workspaceId], args.assetId) : null;
  const cost = tool.creditAction ? await getCreditCost(deps.db, args.tenantId, deps.secretsKey, tool.creditAction) : 0;
  if (cost > 0) {
    const have = await getBalance(deps.db, args.tenantId, args.userId);
    if (have < cost) throw new StudioError("limit", `${tool.label} costs ${cost} credits and you have ${have}.`);
  }
  const result = await fromToolError(() => runOne(deps, args.tenantId, tool.key, source?.data ?? args.picture ?? null, args.options)).catch(async (e) => {
    if (e instanceof ServiceRefusal) await recordRefusal(deps.db, args.tenantId, args.userId, { tool: tool.key, reason: "image-service" });
    throw e;
  });
  const runId = randomUUID();
  if (cost > 0) {
    try {
      await spendCredits(deps.db, { tenantId: args.tenantId, userId: args.userId, amount: cost, reason: `creativestudio_${tool.key}`, refType: "cs", refId: source?.asset.id ?? runId, idempotencyKey: `cs:${runId}`, module: "creativestudio" });
    } catch (e) {
      if (e instanceof InsufficientCreditsError) throw new StudioError("limit", `${tool.label} costs ${cost} credits and you do not have enough.`);
      throw e;
    }
  }
  const base = tool.selfie ? "headshot" : source ? source.asset.name.replace(/\.[A-Za-z0-9]+$/, "") : slug(args.options.prompt ?? args.options.headline ?? args.options.brandName ?? "");
  const extras: Asset[] = [];
  try {
    const mine = { tenantId: args.tenantId, workspaceId: args.workspaceId, userId: args.userId, kind: "generated" as const, tool: tool.key };
    for (const x of result.extras ?? []) extras.push(await saveAsset(deps, { ...mine, name: `${base}-${tool.key}${x.suffix ? `-${x.suffix}` : ""}.${fileExtension(x.mime)}`.slice(0, 120), mime: x.mime, width: x.width, height: x.height, data: x.data }));
    const saved = await saveAsset(deps, { ...mine, name: `${base}-${tool.key}.${fileExtension(result.mime)}`.slice(0, 120), parentId: source?.asset.id, mime: result.mime, width: result.width, height: result.height, data: result.data });
    await writeAudit(deps.db, args.tenantId, { actorId: args.userId, action: "creativestudio.run", target: saved.id, detail: { tool: tool.key, credits: cost } });
    return saved;
  } catch {
    for (const x of extras) await discardAsset(deps, args.tenantId, x.id).catch(() => undefined);
    if (cost > 0) await addCredits(deps.db, { tenantId: args.tenantId, userId: args.userId, amount: cost, reason: "creativestudio_refund", refType: "cs-refund", refId: source?.asset.id ?? runId, idempotencyKey: `cs-refund:${runId}` });
    throw new StudioError("limit", "We could not save the result this time. Your credits were returned. Please try again.");
  }
};
