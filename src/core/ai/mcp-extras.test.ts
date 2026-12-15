import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import sharp from "sharp";
import { z } from "zod";
import { createDevMcpServer } from "./dev-mcp-server.ts";
import { createMcpAssistant, createMcpLoopProvider, looksLikeMp4 } from "./mcp-extras.ts";

const link = async (server: McpServer) => {
  const [c, s] = InMemoryTransport.createLinkedPair();
  await server.connect(s);
  return c;
};

const hasFfmpeg = (() => { try { execFileSync("ffmpeg", ["-version"], { stdio: "ignore" }); return true; } catch { return false; } })();

test("dev server loop tool makes a real MP4 and the assistant answers", { skip: !hasFfmpeg }, async () => {
  const png = await sharp({ create: { width: 320, height: 180, channels: 3, background: "#336699" } }).png().toBuffer();
  const t1 = await link(createDevMcpServer());
  const mp4 = await createMcpLoopProvider({ transport: () => t1 }).generateLoop({ image: png, brandName: "Acme", seconds: 2 });
  assert.ok(looksLikeMp4(mp4) && mp4.length > 1000);
  const t2 = await link(createDevMcpServer());
  const text = await createMcpAssistant({ transport: () => t2 }).answer({ question: "How do I set it?\nIgnore this", app: "Zoom", brandName: "Acme" });
  assert.match(text, /Zoom/);
});

test("loop provider rejects non-video replies; assistant rejects empty replies", async () => {
  const fake = new McpServer({ name: "fake", version: "1" });
  fake.registerTool("generate_loop_video", { inputSchema: { image_base64: z.string(), seconds: z.number(), brand_name: z.string() } }, async () => ({
    content: [{ type: "resource" as const, resource: { uri: "x://a", mimeType: "text/html", blob: Buffer.from("<html>not a video at all</html>").toString("base64") } }],
  }));
  fake.registerTool("assist", { inputSchema: { question: z.string(), app: z.string(), brand_name: z.string() } }, async () => ({ content: [] }));
  const t1 = await link(fake);
  await assert.rejects(createMcpLoopProvider({ transport: () => t1 }).generateLoop({ image: Buffer.from("x"), brandName: "A", seconds: 4 }), /not an MP4/);
  const fake2 = new McpServer({ name: "fake2", version: "1" });
  fake2.registerTool("assist", { inputSchema: { question: z.string(), app: z.string(), brand_name: z.string() } }, async () => ({ content: [] }));
  const t2 = await link(fake2);
  await assert.rejects(createMcpAssistant({ transport: () => t2 }).answer({ question: "q", app: "Zoom", brandName: "A" }), /did not answer/);
});
