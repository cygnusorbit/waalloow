import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { createFalClient, createFalProvider, firstFileUrl, registerFalProviderFromEnv } from "./fal-client.ts";
import { getImageProvider } from "./image-provider.ts";
import { createOpenAiProvider, registerOpenAiProviderFromEnv } from "./openai-provider.ts";
import { registerProvidersFromEnv } from "./providers-env.ts";

const png = async (w = 300, h = 200) => sharp({ create: { width: w, height: h, channels: 3, background: "#336699" } }).png().toBuffer();
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const req = { brandName: "Acme", brandColor: "#336699", style: "modern-office", width: 640, height: 360 };

test("openai provider sends the key in a header, asks for an image and crops it to size", async () => {
  const calls: { url: string; init?: RequestInit }[] = [];
  const img = (await png(1536, 1024)).toString("base64");
  const p = createOpenAiProvider({ apiKey: "sk-test-123", fetchImpl: async (url, init) => { calls.push({ url, init }); return json({ data: [{ b64_json: img }] }); } });
  const out = await p.generateBackdrop(req);
  const meta = await sharp(out).metadata();
  assert.equal(meta.width, 640);
  assert.equal(meta.height, 360);
  assert.equal(calls[0]?.url, "https://api.openai.com/v1/images/generations");
  const headers = calls[0]?.init?.headers as Record<string, string>;
  assert.equal(headers.Authorization, "Bearer sk-test-123");
  const body = JSON.parse(String(calls[0]?.init?.body));
  assert.equal(body.model, "gpt-image-2");
  assert.ok(!String(calls[0]?.init?.body).includes("sk-test-123"), "the key must not be in the body");
});

test("openai errors are readable and never hold the key", async () => {
  const p = createOpenAiProvider({ apiKey: "sk-secret-999", fetchImpl: async () => json({ error: { message: "Incorrect API key provided" } }, 401) });
  await assert.rejects(p.generateBackdrop(req), (e: Error) => /401/.test(e.message) && /Incorrect API key/.test(e.message) && !e.message.includes("sk-secret-999"));
  const empty = createOpenAiProvider({ apiKey: "k", fetchImpl: async () => json({ data: [] }) });
  await assert.rejects(empty.generateBackdrop(req), /did not return an image/);
});

test("fal provider submits, polls, reads the result and downloads without the key", async () => {
  const log: string[] = [];
  let polls = 0;
  const file = await png();
  const p = createFalProvider({
    apiKey: "fal-key-1", pollMs: 1,
    fetchImpl: async (url, init) => {
      log.push(`${init?.method ?? "GET"} ${url}`);
      const auth = (init?.headers as Record<string, string> | undefined)?.Authorization;
      if (url === "https://queue.fal.run/fal-ai/flux-pro/v1.1") { assert.equal(auth, "Key fal-key-1"); return json({ status_url: "https://queue.fal.run/fal-ai/flux-pro/requests/1/status", response_url: "https://queue.fal.run/fal-ai/flux-pro/requests/1" }); }
      if (url.endsWith("/status")) { polls += 1; return json({ status: polls < 2 ? "IN_PROGRESS" : "COMPLETED" }); }
      if (url.endsWith("/requests/1")) return json({ images: [{ url: "https://v3.fal.media/files/a.png" }] });
      if (url === "https://v3.fal.media/files/a.png") { assert.equal(auth, undefined, "no key to the file host"); return new Response(new Uint8Array(file)); }
      throw new Error(`unexpected ${url}`);
    },
  });
  const out = await p.generateBackdrop(req);
  assert.equal((await sharp(out).metadata()).width, 640);
  assert.equal(polls, 2);
});

test("fal refuses job addresses outside its queue, bad model names and plain http", async () => {
  const evil = createFalClient({ apiKey: "k", fetchImpl: async () => json({ status_url: "https://evil.example/s", response_url: "https://queue.fal.run/x" }) });
  await assert.rejects(evil.run("fal-ai/flux", {}), /outside fal's queue/);
  await assert.rejects(createFalClient({ apiKey: "k" }).run("../etc/passwd", {}), /not valid/);
  await assert.rejects(createFalClient({ apiKey: "k" }).download("http://files.example/a.png"), /https/);
});

test("fal reports a vendor error and a timeout", async () => {
  const refuse = createFalClient({ apiKey: "k", fetchImpl: async () => json({ detail: "Insufficient credits" }, 403) });
  await assert.rejects(refuse.run("fal-ai/flux", {}), /403.*Insufficient credits/);
  const slow = createFalClient({
    apiKey: "k", timeoutMs: 30, pollMs: 5,
    fetchImpl: async (url) => (url.endsWith("/status") ? json({ status: "IN_QUEUE" }) : json({ status_url: "https://queue.fal.run/a/b/status", response_url: "https://queue.fal.run/a/b" })),
  });
  await assert.rejects(slow.run("fal-ai/flux", {}), /too long/);
});

test("firstFileUrl reads images, image, video and output shapes", () => {
  assert.equal(firstFileUrl({ images: [{ url: "u1" }] }), "u1");
  assert.equal(firstFileUrl({ image: { url: "u2" } }), "u2");
  assert.equal(firstFileUrl({ video: { url: "u3" } }), "u3");
  assert.equal(firstFileUrl({}), undefined);
});

test("providers register only when their key is set", () => {
  assert.equal(registerOpenAiProviderFromEnv({}), false);
  assert.equal(registerFalProviderFromEnv({ FAL_KEY: "  " }), false);
  assert.deepEqual(registerProvidersFromEnv({ OPENAI_API_KEY: "sk-x", FAL_KEY: "f-x" }), ["openai", "fal"]);
  assert.equal(getImageProvider("openai").key, "openai");
  assert.equal(getImageProvider("fal").key, "fal");
});
