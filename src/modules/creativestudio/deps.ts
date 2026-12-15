import { parseSecretsKey } from "../../core/crypto/secrets.ts";
import { getDb } from "../../core/db/client.ts";
import { getStorage } from "../../core/storage/local.ts";
import type { Deps } from "./service.ts";

/** Real dependencies for the running app. */
export const buildDeps = (): Deps => ({ db: getDb(), storage: getStorage(), secretsKey: parseSecretsKey(process.env.SECRETS_KEY) });
