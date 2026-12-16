declare module "opentype.js" {
  export type BoundingBox = { x1: number; y1: number; x2: number; y2: number };
  export type Path = { getBoundingBox(): BoundingBox; toPathData(decimalPlaces?: number): string };
  export type Font = { unitsPerEm: number; getPath(text: string, x: number, y: number, fontSize: number): Path; getAdvanceWidth(text: string, fontSize: number): number };
  export function parse(buffer: ArrayBuffer): Font;
}
