import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { getGatewaySettings } from "@/core/payments/settings";
import { createStripeGateway } from "@/core/payments/stripe";
import { applySubscriptionEvents } from "@/core/subscriptions/webhook";
import { applyPaymentEvents } from "@/core/payments/webhook";
import { buildDeps } from "@/modules/backscreen/deps";
import { markOrderPaid } from "@/modules/backscreen/service";

export async function POST(req: Request, ctx: { params: Promise<{ tenantId: string }> }) {
  const { tenantId } = await ctx.params;
  const raw = await req.text();
  const db = getDb();
  const settings = await getGatewaySettings(db, tenantId, "stripe", parseSecretsKey(process.env.SECRETS_KEY));
  if (!settings?.enabled) return new Response("Not found", { status: 404 });
  try {
    const events = await createStripeGateway().parseWebhook(raw, { "stripe-signature": req.headers.get("stripe-signature") ?? "" }, settings.config);
    const deps = buildDeps(new URL(req.url).origin);
    await applyPaymentEvents(db, {
      provider: "stripe",
      tenantId,
      events,
      markPaid: (orderId) => markOrderPaid(deps, { tenantId, orderId, actorId: "system:stripe" }),
    });
    await applySubscriptionEvents(db, { tenantId, events, ghlKey: parseSecretsKey(process.env.SECRETS_KEY) });
    return new Response("ok");
  } catch {
    return new Response("Bad request", { status: 400 });
  }
}
