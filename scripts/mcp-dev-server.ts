import { createServer } from "node:http";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createDevMcpServer } from "../src/core/ai/dev-mcp-server.ts";

const port = Number(process.env.MCP_DEV_PORT ?? 3200);

createServer(async (req, res) => {
  if (!req.url?.startsWith("/mcp")) { res.writeHead(404).end(); return; }
  const server = createDevMcpServer();
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  res.on("close", () => { void transport.close(); void server.close(); });
  await server.connect(transport);
  await transport.handleRequest(req, res);
}).listen(port, "127.0.0.1", () => console.log(`Dev AI server on http://127.0.0.1:${port}/mcp (images, loop video, assistant)`));
