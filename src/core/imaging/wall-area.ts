/** Where the logo goes on a backdrop, as fractions of the picture (0 to 1). Pure code with no image library, so the browser editor and the server share it. */
export type WallArea = { x: number; y: number; w: number; h: number };
/** The same box in thousandths, as whole numbers: how it is stored and how the editor works. */
export type WallPermille = { x: number; y: number; w: number; h: number };

export const DEFAULT_WALL_AREA: WallArea = { x: 0.07, y: 0.2, w: 0.3, h: 0.24 };
export const MIN_WALL_PERMILLE = 50;

export class WallAreaError extends Error {}

export const toPermille = (a: WallArea): WallPermille => ({ x: Math.round(a.x * 1000), y: Math.round(a.y * 1000), w: Math.round(a.w * 1000), h: Math.round(a.h * 1000) });
export const fromPermille = (p: WallPermille): WallArea => ({ x: p.x / 1000, y: p.y / 1000, w: p.w / 1000, h: p.h / 1000 });

const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), Math.max(lo, hi));

/** Checks the four numbers a form sent. Whole numbers only, a sensible size, and fully inside the picture. */
export const cleanWallPermille = (raw: { x: unknown; y: unknown; w: unknown; h: unknown }): WallPermille => {
  const num = (v: unknown) => {
    const s = String(v ?? "").trim();
    return /^\d{1,4}$/.test(s) ? Number(s) : Number.NaN;
  };
  const p = { x: num(raw.x), y: num(raw.y), w: num(raw.w), h: num(raw.h) };
  if (Object.values(p).some(Number.isNaN)) throw new WallAreaError("Place the logo spot on the picture first.");
  if (p.w < MIN_WALL_PERMILLE || p.h < MIN_WALL_PERMILLE) throw new WallAreaError("The logo spot is too small.");
  if (p.x + p.w > 1000 || p.y + p.h > 1000) throw new WallAreaError("The logo spot must stay inside the picture.");
  return p;
};

/** Moves the box by dx and dy thousandths and keeps it inside the picture. */
export const moveWall = (s: WallPermille, dx: number, dy: number): WallPermille => ({ ...s, x: clamp(Math.round(s.x + dx), 0, 1000 - s.w), y: clamp(Math.round(s.y + dy), 0, 1000 - s.h) });

/** Grows or shrinks the box from its top left corner, keeping a minimum size and staying inside the picture. */
export const resizeWall = (s: WallPermille, dw: number, dh: number): WallPermille => ({ ...s, w: clamp(Math.round(s.w + dw), MIN_WALL_PERMILLE, 1000 - s.x), h: clamp(Math.round(s.h + dh), MIN_WALL_PERMILLE, 1000 - s.y) });
