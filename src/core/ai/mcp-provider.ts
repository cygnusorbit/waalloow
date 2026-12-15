import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import sharp from "sharp";
import { registerImageProvider, type BackdropRequest, type ImageProvider } from "./image-provider.ts";

export type McpProviderOptions = {
  /** Opens a transport to the MCP server. Tests pass an in-memory one. */
  transport: () => Transport;
  /** The server's image-generating tool. */
  tool?: string;
  timeoutMs?: number;
};

const STYLE_WORDS: Record<string, string> = {
  "modern-office": "a modern, bright office",
  "cozy-library": "a cozy library with warm light and bookshelves",
  "industrial-loft": "an industrial loft with brick and steel",
  "bright-studio": "a bright minimal studio",
};

/** User text goes into a prompt, so it is flattened to one short line first. */
const clean = (s: string, max: number) => s.replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

export const buildPrompt = (req: BackdropRequest): string =>
  `A photorealistic empty ${STYLE_WORDS[req.style] ?? "office"} used as a video-call background, no people, ` +
  `soft depth of field, accent colour ${req.brandColor}. Leave a large plain, evenly lit wall area on the left third with no text, no logos and no signs. Wide 16:9.`;

/** An image provider that asks any MCP server to draw. The tool must return an image content item. */
export const createMcpProvider = (opts: McpProviderOptions): ImageProvider => ({
  key: "mcp",
  async generateBackdrop(req) {
    const client = new Client({ name: "waalloow", version: "0.1.0" });
    try {
      await client.connect(opts.transport());
      const result = (await client.callTool(
        {
          name: opts.tool ?? "generate_image",
          arguments: { prompt: buildPrompt(req), width: req.width, height: req.height, brand_name: clean(req.brandName, 60), brand_color: req.brandColor, style: req.style },
        },
        undefined,
        { timeout: opts.timeoutMs ?? 120000 },
      )) as { isError?: boolean; content?: { type: string; data?: string; text?: string }[] };
      if (result.isError) throw new Error(`The image tool reported an error: ${result.content?.find((c) => c.type === "text")?.text ?? "unknown"}`);
      const img = result.content?.find((c) => c.type === "image" && c.data);
      if (!img?.data) throw new Error("The image tool did not return an image.");
      return await sharp(Buffer.from(img.data, "base64")).resize(req.width, req.height, { fit: "cover" }).png().toBuffer();
    } finally {
      await client.close().catch(() => undefined);
    }
  },
});

/** Reads AI_MCP_URL (and optional AI_MCP_TOKEN, AI_MCP_TOOL) and registers the provider as "mcp". Returns whether it did. */
export const registerMcpProviderFromEnv = (env: Record<string, string | undefined> = process.env): boolean => {
  const raw = env.AI_MCP_URL;
  if (!raw) return false;
  const url = new URL(raw);
  if (url.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("AI_MCP_URL must be https (or localhost)");
  const token = env.AI_MCP_TOKEN;
  registerImageProvider(
    createMcpProvider({
      tool: env.AI_MCP_TOOL || undefined,
      transport: () => new StreamableHTTPClientTransport(url, token ? { requestInit: { headers: { Authorization: `Bearer ${token}` } } } : undefined),
    }),
  );
  return true;
};
