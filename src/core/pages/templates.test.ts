import assert from "node:assert/strict";
import { test } from "node:test";
import { getTemplate, PAGE_TEMPLATES } from "./templates.ts";

test("templates only use known blocks, have unique ids, and unknown keys fall back to blank", () => {
  const known = new Set(["Hero", "Section", "Features", "Cta"]) // keep in step with config.tsx;
  assert.ok(PAGE_TEMPLATES.length >= 3);
  for (const t of PAGE_TEMPLATES) {
    const ids = new Set<string>();
    for (const b of t.data.content as { type: string; props: { id: string } }[]) {
      assert.ok(known.has(b.type), `${t.key}: unknown block ${b.type}`);
      assert.ok(!ids.has(b.props.id));
      ids.add(b.props.id);
    }
  }
  assert.equal(getTemplate("nope").key, "blank");
});
