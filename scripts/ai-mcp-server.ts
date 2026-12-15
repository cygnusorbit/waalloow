import { timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createAiMcpServer } from "../src/core/ai/ai-mcp-server.ts";

const token = process.env.MCP_AUTH_TOKEN;
if (!token || token.length < 24) {
  console.error("Set MCP_AUTH_TOKEN to a random secret of at least 24 characters. WaallooW sends it as AI_MCP_TOKEN.");
  process.exit(1);
}
const port = Number(process.env.PORT ?? process.env.MCP_PORT ?? 3200);
const host = process.env.HOST ?? "127.0.0.1";
const MAX_BODY = 40 * 1024 * 1024;
const PER_MINUTE = Number(process.env.MCP_RATE_PER_MINUTE ?? 30);

const okToken = (header: string | undefined) => {
  const given = Buffer.from((header ?? "").replace(/^Bearer /, ""));
  const want = Buffer.from(token);
  return given.length === want.length && timingSafeEqual(given, want);
};

const hits = new Map<string, number[]>();
const limited = (ip: string) => {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > PER_MINUTE;
};

const readBody = (req: import("node:http").IncomingMessage) =>
  new Promise<unknown>((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY) { reject(new Error("too large")); req.destroy(); return; }
      chunks.push(c);
    });
    req.on("end", () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : undefined); } catch (e) { reject(e); } });
    req.on("error", reject);
  });

createServer(async (req, res) => {
  try {
    if (req.url === "/health") { res.writeHead(200).end("ok"); return; }
    if (!req.url?.startsWith("/mcp")) { res.writeHead(404).end(); return; }
    if (!okToken(req.headers.authorization)) { res.writeHead(401).end("Unauthorized"); return; }
    if (limited(req.socket.remoteAddress ?? "?")) { res.writeHead(429).end("Too many requests"); return; }
    const body = req.method === "POST" ? await readBody(req) : undefined;
    const server = createAiMcpServer();
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on("close", () => { void transport.close(); void server.close(); });
    await server.connect(transport);
    await transport.handleRequest(req, res, body);
  } catch {
    if (!res.headersSent) res.writeHead(400).end("Bad request");
  }
}).listen(port, host, () => {
  const on = [process.env.OPENAI_API_KEY ? "images" : null, "loop video", process.env.ANTHROPIC_API_KEY ? "assistant" : null].filter(Boolean).join(", ");
  console.log(`WaallooW AI server on http://${host}:${port}/mcp  (${on})`);
});
