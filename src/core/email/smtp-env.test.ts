import assert from "node:assert/strict";
import { test } from "node:test";
import { smtpFromEnv } from "./send.ts";

test("returns null when SMTP_HOST is not set", () => {
  assert.equal(smtpFromEnv({}), null);
  assert.equal(smtpFromEnv({ SMTP_PORT: "465" }), null);
});

test("uses port 587, no TLS and the default sender when only the host is set", () => {
  const cfg = smtpFromEnv({ SMTP_HOST: "smtp.example.com" });
  assert.deepEqual(cfg, { host: "smtp.example.com", port: 587, secure: false, user: undefined, pass: undefined, from: "WaallooW <no-reply@localhost>" });
});

test("reads port, TLS, login and sender; secure only when SMTP_SECURE is exactly true", () => {
  const base = { SMTP_HOST: "smtp.example.com", SMTP_PORT: "465", SMTP_USER: "me@example.com", SMTP_PASS: "pw", EMAIL_FROM: "Shop <me@example.com>" };
  assert.deepEqual(smtpFromEnv({ ...base, SMTP_SECURE: "true" }), { host: "smtp.example.com", port: 465, secure: true, user: "me@example.com", pass: "pw", from: "Shop <me@example.com>" });
  assert.equal(smtpFromEnv({ ...base, SMTP_SECURE: "yes" })?.secure, false);
  assert.equal(smtpFromEnv(base)?.secure, false);
});

test("treats an empty user or password as not set", () => {
  const cfg = smtpFromEnv({ SMTP_HOST: "smtp.example.com", SMTP_USER: "", SMTP_PASS: "" });
  assert.equal(cfg?.user, undefined);
  assert.equal(cfg?.pass, undefined);
});
