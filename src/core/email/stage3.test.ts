import assert from "node:assert/strict";
import { test } from "node:test";
import { checkDomain, DomainCheckError, domainFrom } from "./dns-check.ts";
import { composeDeliveryEmail, composeMagicLinkEmail, type Mailer } from "./send.ts";
import { isPermanentRecipientFailure, normalizeEmail, SuppressionError } from "./suppression.ts";
import { renderTemplate, TEMPLATE_DEFS, TEMPLATE_KINDS, TemplateError, validateTemplate } from "./templates.ts";

const resolver = (map: Record<string, string[][] | "error">) => async (name: string): Promise<string[][]> => {
  const v = map[name];
  if (v === "error") throw Object.assign(new Error("timeout"), { code: "ETIMEOUT" });
  if (!v) throw Object.assign(new Error("none"), { code: "ENOTFOUND" });
  return v;
};

test("every default template is valid and renders with its sample values", () => {
  for (const k of TEMPLATE_KINDS) {
    const d = TEMPLATE_DEFS[k];
    const t = validateTemplate(k, d.defaults);
    const m = renderTemplate(t, d.sample, "a@b.test");
    assert.ok(m.text.includes(d.sample.link!) && !m.text.includes("{{"), k);
    assert.ok(m.html.includes(`href="${d.sample.link}"`), k);
  }
});

test("a template needs {{link}} and only the placeholders of its email", () => {
  assert.throws(() => validateTemplate("magic_link", { subject: "Hi", text: "No link here" }), (e) => e instanceof TemplateError && /\{\{link\}\}/.test(e.message));
  assert.throws(() => validateTemplate("magic_link", { subject: "Hi", text: "{{link}} {{brandName}}" }), (e) => e instanceof TemplateError && /brandName/.test(e.message));
  assert.throws(() => validateTemplate("magic_link", { subject: "A\nB", text: "{{link}}" }), TemplateError);
  assert.throws(() => validateTemplate("magic_link", { subject: "", text: "{{link}}" }), TemplateError);
  assert.doesNotThrow(() => validateTemplate("delivery", { subject: "Done {{brandName}}", text: "Go: {{ link }}" }));
});

test("rendering escapes HTML, keeps a trailing full stop out of the link, and never lets a value add a header line", () => {
  const t = validateTemplate("delivery", { subject: "For {{brandName}}", text: "Hello {{brandName}}\n\nOpen {{link}}." });
  const m = renderTemplate(t, { link: "https://x.test/a?b=1&c=2", brandName: "A <b>&\nBcc: evil@x.test" }, "a@b.test");
  assert.ok(m.html.includes("A &lt;b&gt;&amp;"));
  assert.ok(!m.html.includes("<b>"));
  assert.ok(m.html.includes('href="https://x.test/a?b=1&amp;c=2">') && m.html.includes("</a>."));
  assert.ok(!m.subject.includes("\n"));
});

test("compose functions use the saved wording when given, the built-in wording otherwise", () => {
  const plain = composeMagicLinkEmail({ to: "a@b.test", url: "https://x.test/l", minutes: 15 });
  assert.equal(plain.subject, "Your sign-in link");
  const custom = composeMagicLinkEmail({ to: "a@b.test", url: "https://x.test/l", minutes: 15, template: { subject: "Come in", text: "Click {{link}} within {{minutes}} minutes\n" } });
  assert.equal(custom.subject, "Come in");
  assert.ok(custom.text.includes("https://x.test/l within 15 minutes"));
  const d = composeDeliveryEmail({ to: "a@b.test", brandName: "Acme", projectUrl: "https://x.test/p" });
  assert.equal(d.subject, "Your Acme backdrop is ready");
  // The default template wording matches the built-in email text, so editing only one line keeps the rest.
  const viaDefault = composeDeliveryEmail({ to: "a@b.test", brandName: "Acme", projectUrl: "https://x.test/p", template: TEMPLATE_DEFS.delivery.defaults });
  assert.equal(viaDefault.subject, d.subject);
  assert.equal(viaDefault.text.trim(), d.text.trim());
});

test("suppression: addresses are normalised and checked", () => {
  assert.equal(normalizeEmail("  Bob@Example.COM "), "bob@example.com");
  assert.throws(() => normalizeEmail("not-an-email"), SuppressionError);
});

test("bounce classifier: permanent recipient refusals only", () => {
  const err = (responseCode: number, command: string, response = "") => Object.assign(new Error(response), { responseCode, command, response });
  assert.equal(isPermanentRecipientFailure(err(550, "RCPT TO", "550 5.1.1 user unknown")), true);
  assert.equal(isPermanentRecipientFailure(err(553, "RCPT TO")), true);
  assert.equal(isPermanentRecipientFailure(err(550, "DATA", "550 5.1.1 no such user")), true);
  assert.equal(isPermanentRecipientFailure(err(552, "RCPT TO", "552 mailbox full")), false);
  assert.equal(isPermanentRecipientFailure(err(450, "RCPT TO")), false);
  assert.equal(isPermanentRecipientFailure(err(535, "AUTH PLAIN", "535 5.7.8 bad credentials")), false);
  assert.equal(isPermanentRecipientFailure(new Error("socket hang up")), false);
  assert.equal(isPermanentRecipientFailure(null), false);
});

test("domain check: SPF, DKIM and DMARC are read from DNS text records", async () => {
  const good = resolver({
    "example.com": [["v=spf1 include:_spf.google.com ", "~all"]],
    "google._domainkey.example.com": [["v=DKIM1; k=rsa; p=MIGfMA0"]],
    "_dmarc.example.com": [["v=DMARC1; p=quarantine; rua=mailto:d@example.com"]],
  });
  const r = await checkDomain("me@Example.com", "google", good);
  assert.deepEqual([r.domain, r.spf.status, r.dkim.status, r.dmarc.status], ["example.com", "ok", "ok", "ok"]);

  const weak = await checkDomain("example.com", "", resolver({ "example.com": [["v=spf1 +all"], ["v=spf1 -all"]], "_dmarc.example.com": [["v=DMARC1; p=none"]] }));
  assert.equal(weak.spf.status, "warn");
  assert.equal(weak.dkim.status, "skipped");
  assert.equal(weak.dmarc.status, "warn");

  const none = await checkDomain("example.com", "k1", resolver({}));
  assert.deepEqual([none.spf.status, none.dkim.status, none.dmarc.status], ["missing", "missing", "missing"]);

  const flaky = await checkDomain("example.com", "", resolver({ "example.com": "error", "_dmarc.example.com": "error" }));
  assert.deepEqual([flaky.spf.status, flaky.dmarc.status], ["error", "error"]);
  assert.equal((await checkDomain("example.com", "g", resolver({ "example.com": [["v=spf1 ~all"]], "g._domainkey.example.com": [["v=DKIM1; p="]] }))).dkim.status, "warn");
});

test("domain check refuses things that are not a domain or a selector", async () => {
  assert.throws(() => domainFrom("localhost"), DomainCheckError);
  assert.throws(() => domainFrom("a b.com"), DomainCheckError);
  await assert.rejects(() => checkDomain("example.com", "bad selector!", resolver({})), DomainCheckError);
  assert.equal(domainFrom("Me <x@Sub.Example.com>".replace(/.*</, "").replace(">", "")), "sub.example.com");
});

test("the mailer wrapper type is a plain Mailer (compile check)", () => {
  const m: Mailer = { async send() {} };
  assert.equal(typeof m.send, "function");
});
