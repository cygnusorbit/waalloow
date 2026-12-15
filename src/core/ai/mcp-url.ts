/**
 * Reads AI_MCP_URL, the optional AI server.
 * - Not set: null (the feature is off).
 * - Not a valid URL, for example a placeholder such as "#": warns once and returns null, so an
 *   optional server cannot take the whole app or the build down.
 * - http on a public host: throws. That is a security rule and stays loud.
 */
let warned = false;

export const readMcpUrl = (env: Record<string, string | undefined> = process.env): URL | null => {
  const raw = env.AI_MCP_URL?.trim();
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    if (!warned) {
      warned = true;
      console.warn("AI_MCP_URL is not a valid URL, so the AI server is switched off. Set a full URL such as https://host/mcp, or remove the variable.");
    }
    return null;
  }
  if (url.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("AI_MCP_URL must be https (or localhost)");
  return url;
};
