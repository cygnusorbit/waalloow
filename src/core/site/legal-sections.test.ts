import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLegalText, toSections } from "./legal-sections.ts";

test("legal text: first line is the heading, titled paragraphs become sections", () => {
  const r = parseLegalText("Terms\n\nBy using us you agree.\n\nYour account. Keep it safe.\n\nChanges\n\nWe may update these.", "Fallback");
  assert.equal(r.heading, "Terms");
  assert.deepEqual(r.sections.map((s) => s.title), ["", "Your account", "Changes"]);
  assert.deepEqual(r.sections[1]?.body, ["Keep it safe."]);
  assert.deepEqual(r.sections[2]?.body, ["We may update these."]);
});

test("legal text: empty first line uses the fallback heading and nothing is dropped", () => {
  assert.equal(parseLegalText("\n\nOne paragraph here.", "Privacy policy").heading, "Privacy policy");
  assert.equal(toSections(["a b c.", "d e f."]).flatMap((s) => s.body).length, 2);
});
