import assert from "node:assert/strict";
import { test } from "node:test";
import { formatSender, toSmtpConfig, validateEmailInput } from "./settings.ts";

const ok = { host: "smtp.gmail.com", port: "465", user: "me@gmail.com", fromName: "Shop", fromAddress: "me@gmail.com" };

test("accepts a normal Gmail set-up and trims what was typed", () => {
  assert.deepEqual(validateEmailInput({ ...ok, host: "  smtp.gmail.com ", port: " 465 " }), { host: "smtp.gmail.com", port: 465, user: "me@gmail.com", fromName: "Shop", fromAddress: "me@gmail.com" });
});

test("accepts local hosts used in development", () => {
  assert.equal(validateEmailInput({ ...ok, host: "127.0.0.1", port: "1025" }).host, "127.0.0.1");
  assert.equal(validateEmailInput({ ...ok, host: "localhost" }).host, "localhost");
});

test("rejects a bad host, port or sender address", () => {
  assert.throws(() => validateEmailInput({ ...ok, host: "" }), /Host/);
  assert.throws(() => validateEmailInput({ ...ok, host: "smtp.gmail.com/evil" }), /Host/);
  assert.throws(() => validateEmailInput({ ...ok, host: "-bad.example.com" }), /Host/);
  assert.throws(() => validateEmailInput({ ...ok, port: "0" }), /Port/);
  assert.throws(() => validateEmailInput({ ...ok, port: "70000" }), /Port/);
  assert.throws(() => validateEmailInput({ ...ok, port: "46x5" }), /Port/);
  assert.throws(() => validateEmailInput({ ...ok, fromAddress: "not-an-address" }), /sender address/);
  assert.throws(() => validateEmailInput({ ...ok, fromAddress: "a@b.com\r\nBcc: x@y.com" }), /sender address/);
  assert.throws(() => validateEmailInput({ ...ok, user: "me@gmail.com\r\nX: 1" }), /username/);
});

test("drops characters that could break the sender header", () => {
  assert.equal(validateEmailInput({ ...ok, fromName: 'Shop <evil@x.com>"\r\n' }).fromName, "Shop evil@x.com");
  assert.equal(formatSender('Sh"op', "me@gmail.com"), "Shop <me@gmail.com>");
  assert.equal(formatSender("", "me@gmail.com"), "me@gmail.com");
});

test("turns saved settings into an SMTP config; an empty login stays unset", () => {
  assert.deepEqual(toSmtpConfig({ host: "smtp.gmail.com", port: 465, secure: true, user: "me@gmail.com", pass: "pw", fromName: "Shop", fromAddress: "me@gmail.com" }), {
    host: "smtp.gmail.com", port: 465, secure: true, user: "me@gmail.com", pass: "pw", from: "Shop <me@gmail.com>",
  });
  const open = toSmtpConfig({ host: "127.0.0.1", port: 1025, secure: false, user: "", pass: "", fromName: "", fromAddress: "a@b.test" });
  assert.equal(open.user, undefined);
  assert.equal(open.pass, undefined);
  assert.equal(open.from, "a@b.test");
});
