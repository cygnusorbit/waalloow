import assert from "node:assert/strict";
import { test } from "node:test";
import { expiryFor, hashShareToken, isShareToken, newShareToken, shareState } from "./share-rules.ts";

const NOW = new Date("2026-12-18T00:00:00Z");

test("a token is 32 URL-safe characters, different each time, and only its hash is kept", () => {
  const a = newShareToken();
  const b = newShareToken();
  assert.ok(isShareToken(a) && isShareToken(b));
  assert.notEqual(a, b);
  assert.notEqual(hashShareToken(a), a);
  assert.equal(hashShareToken(a), hashShareToken(a));
  assert.equal(hashShareToken(a).length, 64);
});
test("anything that is not a 32-character token is refused before the database is asked", () => {
  for (const bad of ["", "short", "x".repeat(31), "x".repeat(33), `${"x".repeat(31)}!`, `${"x".repeat(31)}/`]) assert.equal(isShareToken(bad), false, bad);
});
test("expiry choices: days from now, never, and nothing else", () => {
  assert.equal(expiryFor("7", NOW)?.toISOString(), "2026-12-25T00:00:00.000Z");
  assert.equal(expiryFor("1", NOW)?.toISOString(), "2026-12-19T00:00:00.000Z");
  assert.equal(expiryFor("never", NOW), null);
  assert.equal(expiryFor("365", NOW), undefined);
  assert.equal(expiryFor("", NOW), undefined);
});
test("a link is active until it expires or is turned off, and off wins", () => {
  assert.equal(shareState({ expiresAt: null, revokedAt: null }, NOW), "active");
  assert.equal(shareState({ expiresAt: new Date("2026-12-19T00:00:00Z"), revokedAt: null }, NOW), "active");
  assert.equal(shareState({ expiresAt: NOW, revokedAt: null }, NOW), "expired");
  assert.equal(shareState({ expiresAt: new Date("2026-12-01T00:00:00Z"), revokedAt: null }, NOW), "expired");
  assert.equal(shareState({ expiresAt: new Date("2026-12-01T00:00:00Z"), revokedAt: NOW }, NOW), "off");
});
