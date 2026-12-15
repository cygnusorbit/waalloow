"use server";
import { getDb } from "../db/client.ts";
import { funnelTarget } from "../engage/funnel.ts";
import { parseSecretsKey } from "../crypto/secrets.ts";
import { optOut, readUnsubscribeToken } from "./optins.ts";

export async function unsubscribeAction(token: string): Promise<{ done: boolean; redirectTo?: string }> {
  const data = readUnsubscribeToken(token, parseSecretsKey(process.env.SECRETS_KEY));
  if (!data) return { done: false };
  await optOut(getDb(), data.tenantId, data.email);
  const redirectTo = await funnelTarget(getDb(), data.tenantId, "afterUnsubscribe");
  return redirectTo ? { done: true, redirectTo } : { done: true };
}
