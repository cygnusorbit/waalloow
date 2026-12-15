"use server";
import { getDb } from "../db/client.ts";
import { parseSecretsKey } from "../crypto/secrets.ts";
import { optOut, readUnsubscribeToken } from "./optins.ts";

export async function unsubscribeAction(token: string): Promise<{ done: boolean }> {
  const data = readUnsubscribeToken(token, parseSecretsKey(process.env.SECRETS_KEY));
  if (!data) return { done: false };
  await optOut(getDb(), data.tenantId, data.email);
  return { done: true };
}
