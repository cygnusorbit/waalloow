import { cleanWallPermille, WallAreaError, type WallPermille } from "../../core/imaging/wall-area.ts";

export class BackdropError extends Error {}

/** Checks what the backdrop forms sent: a name of 1 to 80 characters and the logo spot. Pure, so it is tested without a database. */
export const cleanBackdropInput = (raw: { name: unknown; x: unknown; y: unknown; w: unknown; h: unknown }): { name: string; wall: WallPermille } => {
  const name = String(raw.name ?? "").replace(/\s+/g, " ").trim();
  if (!name) throw new BackdropError("Type a name for the backdrop.");
  if (name.length > 80) throw new BackdropError("The name can be at most 80 characters.");
  try {
    return { name, wall: cleanWallPermille(raw) };
  } catch (e) {
    if (e instanceof WallAreaError) throw new BackdropError(e.message);
    throw e;
  }
};
