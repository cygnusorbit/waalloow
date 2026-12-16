import { parseSecretsKey } from "../../core/crypto/secrets.ts";
import "../../core/ai/mock-provider.ts";
import { getImageProvider } from "../../core/ai/image-provider.ts";
import { registerProvidersFromEnv } from "../../core/ai/providers-env.ts";
import { getDb } from "../../core/db/client.ts";
import { getStorage } from "../../core/storage/local.ts";
import type { Deps } from "./service.ts";

/** Real dependencies for the running app. The server's image provider is the fallback when the Master has not picked one. */
export const buildDeps = (): Deps => {
  registerProvidersFromEnv();
  return { db: getDb(), storage: getStorage(), secretsKey: parseSecretsKey(process.env.SECRETS_KEY), provider: getImageProvider() };
};
