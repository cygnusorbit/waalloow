import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";

/** Turns a still backdrop into a short seamless loop (an MP4). */
export type LoopProvider = {
  key: string;
  generateLoop(req: { image: Buffer; brandName: string; seconds: number }): Promise<Buffer>;
};

/** Answers a customer's setup question in plain text. */
export type Assistant = {
  key: string;
  answer(req: { question: string; app: string; brandName: string }): Promise<string>;
};

export type McpToolOptions = { transport: () => Transport; tool?: string; timeoutMs?: number };

type Content = { type: string; data?: string; text?: string; resource?: { blob?: string; mimeType?: string; text?: string } };

const clean = (s: string, max: number) => s.replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

const call = async (opts: McpToolOptions, fallbackTool: string, args: Record<string, unknown>, label: string): Promise<Content[]> => {
  const client = new Client({ name: "waalloow", version: "0.1.0" });
  try {
    await client.connect(opts.transport());
    const result = (await client.callTool({ name: opts.tool ?? fallbackTool, arguments: args }, undefined, { timeout: opts.timeoutMs ?? 300000 })) as { isError?: boolean; content?: Content[] };
    const content = result.content ?? [];
    if (result.isError) throw new Error(`The ${label} tool reported an error: ${content.find((c) => c.type === "text")?.text ?? "unknown"}`);
    return content;
  } finally {
    await client.close().catch(() => undefined);
  }
};

/** MP4 files carry "ftyp" at byte 4. This stops a text or HTML reply being stored as a video. */
export const looksLikeMp4 = (b: Buffer) => b.length > 12 && b.subarray(4, 8).toString("latin1") === "ftyp";

export const createMcpLoopProvider = (opts: McpToolOptions): LoopProvider => ({
  key: "mcp",
  async generateLoop(req) {
    const content = await call(opts, "generate_loop_video", { image_base64: req.image.toString("base64"), seconds: req.seconds, brand_name: clean(req.brandName, 60) }, "loop video");
    const blob = content.find((c) => c.type === "resource" && c.resource?.blob)?.resource?.blob;
    if (!blob) throw new Error("The loop tool did not return a video.");
    if (blob.length > MAX_VIDEO_BYTES * 1.4) throw new Error("The loop video is too large.");
    const video = Buffer.from(blob, "base64");
    if (!looksLikeMp4(video)) throw new Error("The loop tool returned something that is not an MP4 video.");
    return video;
  },
});

export const createMcpAssistant = (opts: McpToolOptions): Assistant => ({
  key: "mcp",
  async answer(req) {
    const content = await call(opts, "assist", { question: clean(req.question, 500), app: clean(req.app, 30), brand_name: clean(req.brandName, 60) }, "assistant");
    const text = content.filter((c) => c.type === "text" && c.text).map((c) => c.text).join("\n").trim();
    if (!text) throw new Error("The assistant did not answer.");
    return text.slice(0, 4000);
  },
});

let loop: LoopProvider | null | undefined;
let assistant: Assistant | null | undefined;

const fromEnv = (env: Record<string, string | undefined>) => {
  const raw = env.AI_MCP_URL;
  if (!raw) return null;
  const url = new URL(raw);
  if (url.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("AI_MCP_URL must be https (or localhost)");
  const token = env.AI_MCP_TOKEN;
  return () => new StreamableHTTPClientTransport(url, token ? { requestInit: { headers: { Authorization: `Bearer ${token}` } } } : undefined);
};

/** Loop videos and the setup assistant use the same MCP server as images (AI_MCP_URL). Null when it is not set. */
export const getLoopProvider = (env: Record<string, string | undefined> = process.env): LoopProvider | null => {
  if (loop !== undefined && env === process.env) return loop;
  const transport = fromEnv(env);
  const p = transport ? createMcpLoopProvider({ transport, tool: env.AI_MCP_VIDEO_TOOL || undefined }) : null;
  if (env === process.env) loop = p;
  return p;
};

export const getAssistant = (env: Record<string, string | undefined> = process.env): Assistant | null => {
  if (assistant !== undefined && env === process.env) return assistant;
  const transport = fromEnv(env);
  const a = transport ? createMcpAssistant({ transport, tool: env.AI_MCP_ASSIST_TOOL || undefined, timeoutMs: 60000 }) : null;
  if (env === process.env) assistant = a;
  return a;
};
