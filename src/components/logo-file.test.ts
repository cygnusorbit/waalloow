import assert from "node:assert/strict";
import { test } from "node:test";
import { logoFileProblem, LOGO_ACCEPT, MAX_LOGO_BYTES, nameFromFileName } from "./logo-file.ts";

test("PNG, JPG and WebP logos up to 2 MB are fine", () => {
  for (const type of ["image/png", "image/jpeg", "image/webp"]) assert.equal(logoFileProblem({ type, size: 1000 }), null);
  assert.equal(logoFileProblem({ type: "image/png", size: MAX_LOGO_BYTES }), null);
});

test("SVG, other types, empty and oversize files are refused in words", () => {
  assert.equal(logoFileProblem({ type: "image/svg+xml", size: 1000 }), "Use a PNG, JPG or WebP logo.");
  assert.equal(logoFileProblem({ type: "application/pdf", size: 1000 }), "Use a PNG, JPG or WebP logo.");
  assert.equal(logoFileProblem({ type: "image/png", size: 0 }), "The logo file is empty.");
  assert.equal(logoFileProblem({ type: "image/png", size: MAX_LOGO_BYTES + 1 }), "The logo must be smaller than 2 MB.");
});

test("the accept list names exactly the allowed types", () => {
  assert.equal(LOGO_ACCEPT, "image/png,image/jpeg,image/webp");
});

test("a brand name is guessed from the file name", () => {
  assert.equal(nameFromFileName("acme-logo_v2.png"), "Acme logo v2");
  assert.equal(nameFromFileName("  Blue.Sky..webp"), "Blue Sky");
  assert.equal(nameFromFileName("logo"), "Logo");
  assert.equal(nameFromFileName(".png"), "");
  assert.equal(nameFromFileName("x".repeat(200) + ".png").length, 80);
});
