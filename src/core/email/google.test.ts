import assert from "node:assert/strict";
import { test } from "node:test";
import { buildAuthUrl, createGmailMailer, exchangeCode, fetchGoogleAddress, newOAuthState, oauthRedirectUri, revokeGoogleToken, statesMatch } from "./google.ts";

type Call = { url: string; init?: RequestInit };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const settings = { clientId: "cid.apps.googleusercontent.com", clientSecret: "csecret", refreshToken: "rtoken", address: "me@gmail.com" };

test("the authorisation link asks for offline access and only the needed scopes", () => {
  const u = new URL(buildAuthUrl({ clientId: "cid", redirectUri: "http://localhost:3100/admin/smtp-sender/callback", state: "abc" }));
  assert.equal(u.origin + u.pathname, "https://accounts.google.com/o/oauth2/v2/auth");
  assert.equal(u.searchParams.get("access_type"), "offline");
  assert.equal(u.searchParams.get("prompt"), "consent");
  assert.equal(u.searchParams.get("state"), "abc");
  assert.equal(u.searchParams.get("scope"), "openid email https://www.googleapis.com/auth/gmail.send");
  assert.equal(oauthRedirectUri("https://site.test/"), "https://site.test/admin/smtp-sender/callback");
});

test("the state is random and compared safely", () => {
  const a = newOAuthState();
  assert.notEqual(a, newOAuthState());
  assert.ok(statesMatch(a, a));
  assert.ok(!statesMatch(a, a.slice(1) + "x"));
  assert.ok(!statesMatch(a, ""));
  assert.ok(!statesMatch(undefined, a));
});

test("exchangeCode returns both tokens, and fails clearly without a refresh token or on a Google error", async () => {
  const calls: Call[] = [];
  const ok = async (url: string | URL, init?: RequestInit) => { calls.push({ url: String(url), init }); return json({ access_token: "at", refresh_token: "rt", expires_in: 3600 }); };
  assert.deepEqual(await exchangeCode({ clientId: "c", clientSecret: "s", code: "code1", redirectUri: "http://x/cb" }, ok), { accessToken: "at", refreshToken: "rt" });
  const sent = new URLSearchParams(String(calls[0]?.init?.body));
  assert.equal(sent.get("grant_type"), "authorization_code");
  assert.equal(sent.get("code"), "code1");
  await assert.rejects(exchangeCode({ clientId: "c", clientSecret: "s", code: "x", redirectUri: "r" }, async () => json({ access_token: "at" })), /refresh token/);
  await assert.rejects(exchangeCode({ clientId: "c", clientSecret: "s", code: "x", redirectUri: "r" }, async () => json({ error: "invalid_grant", error_description: "Bad code" }, 400)), /\(400\): Bad code/);
});

test("fetchGoogleAddress and revokeGoogleToken", async () => {
  assert.equal(await fetchGoogleAddress("at", async () => json({ email: "me@gmail.com" })), "me@gmail.com");
  await assert.rejects(fetchGoogleAddress("at", async () => json({}, 401)), /\(401\)/);
  await revokeGoogleToken("rt", async () => json({}));
  await assert.rejects(revokeGoogleToken("rt", async () => json({}, 400)), /\(400\)/);
});

test("the Gmail mailer posts a base64url message with the right headers and reuses the access token", async () => {
  const calls: Call[] = [];
  let clock = 1_000_000;
  const fake = async (url: string | URL, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    return String(url).includes("oauth2.googleapis.com/token") ? json({ access_token: "at-1", expires_in: 3600 }) : json({ id: "m1" });
  };
  const mailer = createGmailMailer({ settings, from: "Shop <me@gmail.com>", fetchFn: fake, now: () => clock });
  await mailer.send({ to: "buyer@example.test", subject: "Hello there", text: "Plain body", html: "<p>Html body</p>" });
  clock += 10_000;
  await mailer.send({ to: "buyer@example.test", subject: "Second", text: "b", html: "<p>b</p>" });

  assert.equal(calls.filter((c) => c.url.includes("/token")).length, 1, "one token request for two sends");
  const send = calls.filter((c) => c.url.includes("gmail.googleapis.com"));
  assert.equal(send.length, 2);
  assert.equal((send[0]?.init?.headers as Record<string, string>).Authorization, "Bearer at-1");
  const raw = Buffer.from((JSON.parse(String(send[0]?.init?.body)) as { raw: string }).raw, "base64url").toString("utf8");
  assert.match(raw, /From: Shop <me@gmail\.com>/);
  assert.match(raw, /To: buyer@example\.test/);
  assert.match(raw, /Subject: Hello there/);
  assert.match(raw, /Plain body/);

  clock += 4_000_000;
  await mailer.send({ to: "buyer@example.test", subject: "Third", text: "c", html: "<p>c</p>" });
  assert.equal(calls.filter((c) => c.url.includes("/token")).length, 2, "a new token after expiry");
});

test("Gmail errors surface without the tokens in the message", async () => {
  const fake = async (url: string | URL) => (String(url).includes("/token") ? json({ access_token: "secret-at", expires_in: 3600 }) : json({ error: { message: "Daily limit exceeded" } }, 429));
  const mailer = createGmailMailer({ settings, from: "me@gmail.com", fetchFn: fake });
  await assert.rejects(mailer.send({ to: "a@b.test", subject: "s", text: "t", html: "<p>t</p>" }), (e: Error) => /\(429\): Daily limit exceeded/.test(e.message) && !e.message.includes("secret-at") && !e.message.includes("rtoken"));
  const revoked = createGmailMailer({ settings, from: "me@gmail.com", fetchFn: async () => json({ error: "invalid_grant", error_description: "Token has been expired or revoked." }, 400) });
  await assert.rejects(revoked.send({ to: "a@b.test", subject: "s", text: "t", html: "<p>t</p>" }), /expired or revoked/);
});
