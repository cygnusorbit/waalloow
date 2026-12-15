import assert from "node:assert/strict";
import { test } from "node:test";
import { readMcpUrl } from "./mcp-url.ts";

test("not set or empty: null", () => {
  assert.equal(readMcpUrl({}), null);
  assert.equal(readMcpUrl({ AI_MCP_URL: "" }), null);
  assert.equal(readMcpUrl({ AI_MCP_URL: "   " }), null);
});

test("a placeholder is not a URL: null, no throw", () => {
  const warn = console.warn;
  console.warn = () => undefined;
  try {
    assert.equal(readMcpUrl({ AI_MCP_URL: "#" }), null);
    assert.equal(readMcpUrl({ AI_MCP_URL: "e.g. 19JU23NF394R6HH" }), null);
  } finally {
    console.warn = warn;
  }
});

test("https and localhost are accepted", () => {
  assert.equal(readMcpUrl({ AI_MCP_URL: "https://ai.example.com/mcp" })?.hostname, "ai.example.com");
  assert.equal(readMcpUrl({ AI_MCP_URL: "http://127.0.0.1:3200/mcp" })?.port, "3200");
  assert.equal(readMcpUrl({ AI_MCP_URL: "http://localhost:3200/mcp" })?.hostname, "localhost");
});

test("http on a public host still throws", () => {
  assert.throws(() => readMcpUrl({ AI_MCP_URL: "http://ai.example.com/mcp" }), /must be https/);
});
