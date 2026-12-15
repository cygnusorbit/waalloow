import "../../core/ai/mock-provider.ts";
import { getImageProvider } from "../../core/ai/image-provider.ts";
import { getAssistant, getLoopProvider } from "../../core/ai/mcp-extras.ts";
import { registerProvidersFromEnv } from "../../core/ai/providers-env.ts";
import { parseSecretsKey } from "../../core/crypto/secrets.ts";
import { getDb } from "../../core/db/client.ts";
import { resolveMailer } from "../../core/email/settings.ts";
import { getStorage } from "../../core/storage/local.ts";
import { getGatewaySettings } from "../../core/payments/settings.ts";
import { createStripeGateway } from "../../core/payments/stripe.ts";
import type { Deps } from "./service.ts";

registerProvidersFromEnv(); // makes "mcp", "openai" and "fal" available when their keys or address are set

/** Real dependencies for the running app. `origin` is this request's own address, used in emails. */
export const buildDeps = (origin: string): Deps => {
  const secretsKey = parseSecretsKey(process.env.SECRETS_KEY);
  const db = getDb();
  return {
    db,
    storage: getStorage(),
    provider: getImageProvider(),
    loop: getLoopProvider(),
    assistant: getAssistant(),
    mailer: null,
    getMailer: (tenantId) => resolveMailer(db, tenantId, secretsKey),
    secretsKey,
    baseUrl: origin,
    onlineGateway: async (tenantId) => {
      const g = await getGatewaySettings(db, tenantId, "stripe", secretsKey);
      return g?.enabled ? { gateway: createStripeGateway(), config: g.config } : null;
    },
  };
};
