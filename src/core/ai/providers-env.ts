import "./mock-provider.ts";
import { registerFalProviderFromEnv } from "./fal-client.ts";
import { registerMcpProviderFromEnv } from "./mcp-provider.ts";
import { registerOpenAiProviderFromEnv } from "./openai-provider.ts";

/** Makes every provider this server has keys for available: "mcp" (AI_MCP_URL), "openai" (OPENAI_API_KEY), "fal" (FAL_KEY). The mock is always there. */
export const registerProvidersFromEnv = (env: Record<string, string | undefined> = process.env): string[] => {
  const added: string[] = [];
  if (registerMcpProviderFromEnv(env)) added.push("mcp");
  if (registerOpenAiProviderFromEnv(env)) added.push("openai");
  if (registerFalProviderFromEnv(env)) added.push("fal");
  return added;
};
