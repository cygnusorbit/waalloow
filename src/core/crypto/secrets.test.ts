import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import { decryptSecret, encryptSecret, parseSecretsKey } from "./secrets.ts";

const key = randomBytes(32);

test("secret round-trips and is not stored in clear", () => {
  const enc = encryptSecret("smtp-password", key);
  assert.ok(!enc.includes("smtp-password"));
  assert.equal(decryptSecret(enc, key), "smtp-password");
});

test("same text encrypts differently each time", () => {
  assert.notEqual(encryptSecret("x", key), encryptSecret("x", key));
});

test("wrong key or tampered data is rejected", () => {
  const enc = encryptSecret("secret", key);
  assert.throws(() => decryptSecret(enc, randomBytes(32)));
  const parts = enc.split(".");
  parts[3] = Buffer.from("tampered").toString("base64url");
  assert.throws(() => decryptSecret(parts.join("."), key));
});

test("key must be 32 bytes", () => {
  assert.throws(() => parseSecretsKey(undefined));
  assert.throws(() => parseSecretsKey(Buffer.from("short").toString("base64")));
  assert.equal(parseSecretsKey(key.toString("base64")).length, 32);
});
