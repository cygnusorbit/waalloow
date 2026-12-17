import { parseSecretsKey } from "@/core/crypto/secrets";
import { eq } from "drizzle-orm";
import { getBillingSettings } from "@/core/billing/settings";
import { getDb } from "@/core/db/client";
import { plans, user, userSubscriptions } from "@/core/db/schema";
import { getGeneralSettings } from "@/core/settings/platform-settings";
import { composePaymentFailedEmail } from "@/core/subscriptions/dunning";
import { generalVars } from "@/core/email/general-vars";
import { loadTemplate } from "@/core/email/templates";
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
    const key = parseSecretsKey(process.env.SECRETS_KEY);
    const subs = await applySubscriptionEvents(db, { tenantId, events, ghlKey: key, graceDays: (await getBillingSettings(db, tenantId, key)).graceDays });
    // A failed renewal: tell the customer once. A mail problem must never make Stripe retry the whole event.
    for (const p of subs.pastDue) {
      try {
        const mailer = deps.getMailer ? await deps.getMailer(tenantId) : deps.mailer;
        const [who] = await db.select({ email: user.email }).from(user).where(eq(user.id, p.userId)).limit(1);
        const [sub] = await db.select({ planId: userSubscriptions.planId }).from(userSubscriptions).where(eq(userSubscriptions.userId, p.userId)).limit(1);
        const [plan] = sub ? await db.select({ name: plans.name }).from(plans).where(eq(plans.id, sub.planId)).limit(1) : [];
        if (mailer && who) {
          const general = await getGeneralSettings(db, tenantId);
          await mailer.send(composePaymentFailedEmail({ to: who.email, siteName: general.businessName || "us", planUrl: `${deps.baseUrl}/app/payment-method`, graceUntil: p.graceUntil, planName: plan?.name ?? "paid", template: await loadTemplate(db, tenantId, "payment_failed", key), general: await generalVars(db, tenantId, { email: who.email, baseUrl: deps.baseUrl }) }));
        }
      } catch {
        // The plan is already marked past due; the email is a courtesy.
      }
    }
    return new Response("ok");
  } catch {
    return new Response("Bad request", { status: 400 });
  }
}
