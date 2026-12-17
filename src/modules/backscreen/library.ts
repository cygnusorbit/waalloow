import { randomUUID } from "node:crypto";
import { asc, eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { bsBackdrops } from "../../core/db/schema.ts";
import { scoped } from "../../core/db/scoped.ts";
import { fromPermille, type WallArea, type WallPermille } from "../../core/imaging/wall-area.ts";
import type { TenantStorage } from "../../core/storage/local.ts";
import { prepareBackdropImage } from "./library-image.ts";
import { BackdropError, cleanBackdropInput } from "./library-input.ts";

type Db = MySql2Database<Record<string, unknown>>;
export type Backdrop = { id: string; name: string; enabled: boolean; wall: WallPermille; position: number };

const view = (r: typeof bsBackdrops.$inferSelect): Backdrop => ({ id: r.id, name: r.name, enabled: r.enabled, wall: { x: r.wallX, y: r.wallY, w: r.wallW, h: r.wallH }, position: r.position });
const folder = (id: string) => `backdrops/${id}`;

/** Every backdrop of the tenant, in the order people see them. */
export const listBackdrops = async (db: Db, tenantId: string): Promise<Backdrop[]> =>
  (await scoped(db, { tenantId }).select(bsBackdrops).orderBy(asc(bsBackdrops.position), asc(bsBackdrops.createdAt))).map(view);

/** What a visitor may pick from: only the backdrops that are on. */
export const listEnabledBackdrops = async (db: Db, tenantId: string): Promise<Backdrop[]> => (await listBackdrops(db, tenantId)).filter((b) => b.enabled);

export const getBackdrop = async (db: Db, tenantId: string, id: string): Promise<Backdrop | null> => {
  const row = (await scoped(db, { tenantId }).select(bsBackdrops, eq(bsBackdrops.id, id)).limit(1))[0];
  return row ? view(row) : null;
};

/** The box where the logo goes, as fractions of the picture, ready for the logo compositor. */
export const wallAreaOf = (b: Backdrop): WallArea => fromPermille(b.wall);

type Fields = { name: unknown; x: unknown; y: unknown; w: unknown; h: unknown };

export const addBackdrop = async (db: Db, storage: TenantStorage, tenantId: string, args: Fields & { enabled: boolean; file: Buffer }): Promise<string> => {
  const input = cleanBackdropInput(args);
  const { room, thumb } = await prepareBackdropImage(args.file);
  const id = randomUUID();
  const position = (await listBackdrops(db, tenantId)).length;
  await storage.put(tenantId, `${folder(id)}/room.jpg`, room);
  await storage.put(tenantId, `${folder(id)}/thumb.jpg`, thumb);
  await scoped(db, { tenantId }).insert(bsBackdrops, { id, name: input.name, enabled: args.enabled, wallX: input.wall.x, wallY: input.wall.y, wallW: input.wall.w, wallH: input.wall.h, position });
  return id;
};

export const updateBackdrop = async (db: Db, tenantId: string, id: string, args: Fields & { enabled: boolean }) => {
  const input = cleanBackdropInput(args);
  if (!(await getBackdrop(db, tenantId, id))) throw new BackdropError("That backdrop no longer exists.");
  await scoped(db, { tenantId }).update(bsBackdrops, { name: input.name, enabled: args.enabled, wallX: input.wall.x, wallY: input.wall.y, wallW: input.wall.w, wallH: input.wall.h }, eq(bsBackdrops.id, id));
};

export const removeBackdrop = async (db: Db, storage: TenantStorage, tenantId: string, id: string) => {
  if (!(await getBackdrop(db, tenantId, id))) throw new BackdropError("That backdrop no longer exists.");
  await scoped(db, { tenantId }).remove(bsBackdrops, eq(bsBackdrops.id, id));
  await storage.removeFolder(tenantId, folder(id));
};

export const readBackdropThumb = (storage: TenantStorage, tenantId: string, id: string) => storage.get(tenantId, `${folder(id)}/thumb.jpg`);
/** The full 1920 x 1080 room picture the logo is placed on (used when the backdrop is made). */
export const readBackdropRoom = (storage: TenantStorage, tenantId: string, id: string) => storage.get(tenantId, `${folder(id)}/room.jpg`);

export { BackdropError };
