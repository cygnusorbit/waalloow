import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { makeWatermarkedSample } from "../../core/ai/watermark.ts";
import { bsProjects } from "../../core/db/schema.ts";
import { scoped } from "../../core/db/scoped.ts";
import { compositeLogo } from "../../core/imaging/compositor.ts";
import { toExportJpeg } from "../../core/imaging/export.ts";
import { cleanLogo, makeWordmark } from "../../core/imaging/logo.ts";
import type { WallArea } from "../../core/imaging/wall-area.ts";
import type { TenantStorage } from "../../core/storage/local.ts";
import { emitEvent } from "../../core/webhooks/webhooks.ts";
import { emailKey } from "./pending-start.ts";
import type { MySql2Database } from "drizzle-orm/mysql2";

type Db = MySql2Database<Record<string, unknown>>;

const pendingFolder = (email: string) => `pending/${emailKey(email)}`;
const hex = (n: number) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, "0");

/** The average colour of the wall box in a room picture, so the compositor can judge whether the logo needs a backing plate. */
export const wallColorOf = async (room: Buffer, area: WallArea): Promise<string> => {
  const meta = await sharp(room).metadata();
  const W = meta.width ?? 1920, H = meta.height ?? 1080;
  const region = { left: Math.max(0, Math.round(area.x * W)), top: Math.max(0, Math.round(area.y * H)), width: Math.max(1, Math.round(area.w * W)), height: Math.max(1, Math.round(area.h * H)) };
  region.width = Math.min(region.width, W - region.left);
  region.height = Math.min(region.height, H - region.top);
  const stats = await sharp(room).extract(region).stats();
  const [r, g, b] = stats.channels;
  return `#${hex(r?.mean ?? 128)}${hex(g?.mean ?? 128)}${hex(b?.mean ?? 128)}`;
};

/** Places the logo (or the brand name in plain letters) on the chosen room. Returns the full picture, the watermarked sample and the cleaned logo. */
export const makeFreeBackdrop = async (args: { room: Buffer; area: WallArea; logo: Buffer | null; brandName: string }): Promise<{ finalJpg: Buffer; sample: Buffer; logoPng: Buffer }> => {
  const logoPng = args.logo ? await cleanLogo(args.logo) : await makeWordmark(args.brandName);
  const { image } = await compositeLogo(args.room, logoPng, { wallColor: await wallColorOf(args.room, args.area), area: args.area });
  return { finalJpg: await toExportJpeg(image), sample: await makeWatermarkedSample(image), logoPng };
};

/** Keeps the made backdrop until the emailed link is opened (replacing any earlier one for this address). */
export const savePendingBackdrop = async (storage: TenantStorage, tenantId: string, email: string, made: { finalJpg: Buffer; sample: Buffer; logoPng: Buffer }): Promise<void> => {
  const f = pendingFolder(email);
  await storage.removeFolder(tenantId, f);
  await storage.put(tenantId, `${f}/final.jpg`, made.finalJpg);
  await storage.put(tenantId, `${f}/sample.jpg`, made.sample);
  await storage.put(tenantId, `${f}/logo.png`, made.logoPng);
};

export const discardPendingBackdrop = (storage: TenantStorage, tenantId: string, email: string) => storage.removeFolder(tenantId, pendingFolder(email));

/** Stores a made backdrop as a project with the status "sample_ready", so buying and downloading work as usual. Shared by the free sign-up flow and bulk generation. */
export const saveFreeProject = async (db: Db, storage: TenantStorage, secretsKey: Buffer, args: { tenantId: string; userId: string; brandName: string; finalJpg: Buffer; sample: Buffer; logoPng: Buffer | null }): Promise<string> => {
  const id = randomUUID();
  await storage.put(args.tenantId, `bs/${id}/final.jpg`, args.finalJpg);
  await storage.put(args.tenantId, `bs/${id}/sample.jpg`, args.sample);
  if (args.logoPng) await storage.put(args.tenantId, `bs/${id}/logo.png`, args.logoPng);
  await scoped(db, { tenantId: args.tenantId }).insert(bsProjects, { id, userId: args.userId, brandName: args.brandName.slice(0, 80), brandColor: "#000000", style: "library", status: "sample_ready" });
  await emitEvent(db, args.tenantId, "backdrop.created", { projectId: id, userId: args.userId, brandName: args.brandName, style: "library" }, secretsKey);
  return id;
};

/**
 * Turns the kept backdrop into the person's first project once the link is opened. Null when the files are gone (the folder is always removed afterwards).
 * The project has the status "sample_ready", like one made by the create form, so buying and downloading work as usual.
 */
export const adoptPendingBackdrop = async (db: Db, storage: TenantStorage, secretsKey: Buffer, args: { tenantId: string; userId: string; email: string; brandName: string }): Promise<string | null> => {
  const f = pendingFolder(args.email);
  try {
    const [finalJpg, sample, logo] = await Promise.all([storage.get(args.tenantId, `${f}/final.jpg`), storage.get(args.tenantId, `${f}/sample.jpg`), storage.get(args.tenantId, `${f}/logo.png`)]);
    if (!finalJpg || !sample) return null;
    return await saveFreeProject(db, storage, secretsKey, { ...args, finalJpg, sample, logoPng: logo });
  } finally {
    await storage.removeFolder(args.tenantId, f);
  }
};
