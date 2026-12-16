import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_BLOCKED, findBlocked, ModerationError, normalise, parseBlockedList } from "./moderation.ts";

test("normalise: case, accents, punctuation and spacing are ignored", () => {
  assert.equal(normalise("  Hello,  WORLD!! "), normalise("hello world"));
  assert.equal(normalise("Café"), normalise("cafe"));
});

test("findBlocked: whole words and phrases only, and spaces cannot hide a long name", () => {
  const list = ["nike", "mickey mouse", "starbucks"];
  assert.equal(findBlocked("a Nike style shoe", list), "nike");
  assert.equal(findBlocked("MICKEY   mouse club", list), "mickey mouse");
  assert.equal(findBlocked("star bucks coffee", list), "starbucks", "a long name with spaces inserted is still caught");
  assert.equal(findBlocked("a unique hiking shoe", list), null, "a word inside another word is not a match");
  assert.equal(findBlocked("", list), null);
});

test("starter list: has real entries and no ambiguous everyday words", () => {
  assert.ok(DEFAULT_BLOCKED.length >= 30);
  for (const w of ["apple", "amazon", "visa", "zoom", "supreme"]) assert.ok(!DEFAULT_BLOCKED.includes(w), `${w} must stay off the starter list`);
});

test("parseBlockedList: one per line, de-duplicated, limited", () => {
  assert.deepEqual(parseBlockedList("Nike\r\n nike \n\nAdidas"), ["Nike", "Adidas"]);
  assert.throws(() => parseBlockedList(Array.from({ length: 501 }, (_, i) => `word${i}`).join("\n")), ModerationError);
  assert.throws(() => parseBlockedList("x".repeat(61)), ModerationError);
});
