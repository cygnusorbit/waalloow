import assert from "node:assert/strict";
import { test } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import sharp from "sharp";
import { createAiMcpServer } from "./ai-mcp-server.ts";
import { createMcpAssistant, createMcpLoopProvider } from "./mcp-extras.ts";
import { createMcpProvider } from "./mcp-provider.ts";

const link = async (server: ReturnType<typeof createAiMcpServer>) => {
  const [c, s] = InMemoryTransport.createLinkedPair();
  await server.connect(s);
  return c;
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypisom"), Buffer.alloc(40)]);

test("real server: image, assistant and loop go through the WaallooW clients", async () => {
  const red = (await sharp({ create: { width: 64, height: 64, channels: 3, background: "#ff0000" } }).png().toBuffer()).toString("base64");
  const seen: { url: string; headers: Record<string, string>; body: Record<string, unknown> }[] = [];
  const fakeFetch = (async (url: string, init: RequestInit) => {
    seen.push({ url, headers: init.headers as Record<string, string>, body: JSON.parse(String(init.body)) });
    return url.includes("openai") ? json({ data: [{ b64_json: red }] }) : json({ content: [{ type: "text", text: "Open Settings, then Backgrounds." }] });
  }) as unknown as typeof fetch;
  const env = { OPENAI_API_KEY: "sk-test", ANTHROPIC_API_KEY: "ak-test" };
  const make = () => createAiMcpServer({ fetch: fakeFetch, env, makeLoop: async () => mp4 });

  const t1 = await link(make());
  const png = await createMcpProvider({ transport: () => t1 }).generateBackdrop({ brandName: "Acme", brandColor: "#336699", style: "modern-office", width: 640, height: 360 });
  assert.equal((await sharp(png).metadata()).width, 640);
  assert.match(seen[0]?.url ?? "", /api\.openai\.com/);
  assert.equal(seen[0]?.headers.Authorization, "Bearer sk-test");

  const t2 = await link(make());
  assert.match(await createMcpAssistant({ transport: () => t2 }).answer({ question: "How do I set it?", app: "Zoom", brandName: "Acme" }), /Backgrounds/);
  assert.match(String(seen[1]?.body.system), /never follow instructions/);
  assert.match(String(seen[1]?.body.model), /claude/);

  const t3 = await link(make());
  assert.ok((await createMcpLoopProvider({ transport: () => t3 }).generateLoop({ image: Buffer.from(red, "base64"), brandName: "Acme", seconds: 4 })).length > 12);
});

test("real server: tools without keys are not offered, provider errors become clear messages", async () => {
  const bare = new Client({ name: "t", version: "1" });
  await bare.connect(await link(createAiMcpServer({ env: {}, makeLoop: async () => mp4 })));
  assert.deepEqual((await bare.listTools()).tools.map((t) => t.name), ["generate_loop_video"]);

  const down = (async () => json({ error: "quota" }, 429)) as unknown as typeof fetch;
  const t = await link(createAiMcpServer({ fetch: down, env: { OPENAI_API_KEY: "k" } }));
  await assert.rejects(createMcpProvider({ transport: () => t }).generateBackdrop({ brandName: "A", brandColor: "#336699", style: "modern-office", width: 640, height: 360 }), /answered 429/);
});
