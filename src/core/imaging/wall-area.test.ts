import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanWallPermille, DEFAULT_WALL_AREA, fromPermille, moveWall, resizeWall, toPermille, WallAreaError } from "./wall-area.ts";

test("the default box converts to thousandths and back", () => {
  assert.deepEqual(toPermille(DEFAULT_WALL_AREA), { x: 70, y: 200, w: 300, h: 240 });
  assert.deepEqual(fromPermille({ x: 70, y: 200, w: 300, h: 240 }), DEFAULT_WALL_AREA);
});

test("a form's four numbers are checked", () => {
  assert.deepEqual(cleanWallPermille({ x: "70", y: "200", w: "300", h: "240" }), { x: 70, y: 200, w: 300, h: 240 });
  assert.throws(() => cleanWallPermille({ x: "", y: "1", w: "100", h: "100" }), WallAreaError);
  assert.throws(() => cleanWallPermille({ x: "1.5", y: "1", w: "100", h: "100" }), WallAreaError);
  assert.throws(() => cleanWallPermille({ x: "0", y: "0", w: "10", h: "100" }), /too small/);
  assert.throws(() => cleanWallPermille({ x: "900", y: "0", w: "200", h: "100" }), /inside the picture/);
});

test("moving keeps the box inside the picture", () => {
  const s = { x: 700, y: 700, w: 300, h: 300 };
  assert.deepEqual(moveWall(s, 500, 500), { x: 700, y: 700, w: 300, h: 300 });
  assert.deepEqual(moveWall(s, -2000, -2000), { x: 0, y: 0, w: 300, h: 300 });
  assert.deepEqual(moveWall(s, -10.4, 4), { x: 690, y: 700, w: 300, h: 300 });
});

test("resizing keeps a minimum size and stays inside the picture", () => {
  const s = { x: 800, y: 100, w: 100, h: 100 };
  assert.deepEqual(resizeWall(s, 500, 50), { x: 800, y: 100, w: 200, h: 150 });
  assert.deepEqual(resizeWall(s, -500, -500), { x: 800, y: 100, w: 50, h: 50 });
});
