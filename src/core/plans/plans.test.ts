import assert from "node:assert/strict";
import { test } from "node:test";
import { parseEntitlements } from "./service.ts";

test("entitlement lines parse into keys and limits", () => {
  assert.deepEqual(parseEntitlements("backscreen\nbs.samples_per_day=20\n\nbs.loop_video=", ["backscreen"]), [
    { key: "backscreen", limitValue: null },
    { key: "bs.samples_per_day", limitValue: 20 },
    { key: "bs.loop_video", limitValue: null },
  ]);
});

test("bad lines are refused with the line shown", () => {
  for (const bad of ["Back Screen", "bs.x=abc", "bs.x=1=2", "nomodule", "bs.x=-1"]) assert.throws(() => parseEntitlements(bad, ["backscreen"]), /Not a valid line|Unknown module|whole number/);
});
