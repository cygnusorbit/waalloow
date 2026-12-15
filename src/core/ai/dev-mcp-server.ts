import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import sharp from "sharp";
import { z } from "zod";
import { makeLoopMp4 } from "./loop-ffmpeg.ts";


/**
 * A small stand-in for a real AI server, for local testing only. It draws a plain gradient, loops a
 * still with ffmpeg, and answers with canned text. A real image/video model replaces it via AI_MCP_URL.
 */
export const createDevMcpServer = (): McpServer => {
  const server = new McpServer({ name: "waalloow-dev-ai", version: "0.1.0" });

  server.registerTool(
    "generate_image",
    { description: "Draws a simple branded backdrop (development stand-in).", inputSchema: { prompt: z.string(), width: z.number().int().min(64).max(4096), height: z.number().int().min(64).max(4096), brand_name: z.string(), brand_color: z.string().regex(/^#[0-9a-fA-F]{6}$/), style: z.string() } },
    async ({ width, height, brand_color }) => {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f4f5"/><stop offset="1" stop-color="${brand_color}" stop-opacity="0.55"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`;
      const png = await sharp(Buffer.from(svg)).png().toBuffer();
      return { content: [{ type: "image" as const, data: png.toString("base64"), mimeType: "image/png" }] };
    },
  );

  server.registerTool(
    "generate_loop_video",
    { description: "Turns a still image into a 4 second seamless looping MP4 (development stand-in, needs ffmpeg).", inputSchema: { image_base64: z.string().max(30_000_000), seconds: z.number().min(2).max(10), brand_name: z.string() } },
    async ({ image_base64, seconds }) => {
      try {
        const mp4 = await makeLoopMp4(Buffer.from(image_base64, "base64"), seconds);
        return { content: [{ type: "resource" as const, resource: { uri: "file:///loop.mp4", mimeType: "video/mp4", blob: mp4.toString("base64") } }] };
      } catch (e) {
        return { isError: true, content: [{ type: "text" as const, text: `ffmpeg failed: ${e instanceof Error ? e.message.slice(0, 200) : "unknown"}` }] };
      }
    },
  );

  server.registerTool(
    "assist",
    { description: "Answers a setup question (development stand-in with canned text).", inputSchema: { question: z.string(), app: z.string(), brand_name: z.string() } },
    async ({ question, app, brand_name }) => ({
      content: [{ type: "text" as const, text: `(Development assistant) For ${brand_name} on ${app}: open the video settings, choose Background, add your downloaded image or loop, then select it. Your question was: ${question}` }],
    }),
  );

  return server;
};
