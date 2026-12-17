import Link from "next/link";
import { and, desc, eq, inArray } from "drizzle-orm";
import { requireCustomer } from "@/core/auth/request-context";
import { openPaymentMethodAction } from "@/core/billing/actions";
import { userSubscriptions } from "@/core/db/schema";
import { formatDate, getLocale } from "@/core/settings/locale";
import { buildDeps } from "@/modules/backscreen/deps";
import { Banner } from "@/components/ui/banner";
import { buttonStyles } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";

export default async function PaymentMethodPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const q = await searchParams;
  const { session, tenant, origin, db } = await requireCustomer();
  const [sub] = await db
    .select()
    .from(userSubscriptions)
    .where(and(eq(userSubscriptions.tenantId, tenant.id), eq(userSubscriptions.userId, session.user.id), inArray(userSubscriptions.status, ["active", "past_due"])))
    .orderBy(desc(userSubscriptions.createdAt))
    .limit(1);
  const online = await buildDeps(origin).onlineGateway?.(tenant.id);
  const canOpen = Boolean(sub?.source === "stripe" && sub.customerRef && online?.gateway.createPortalSession);
  const locale = await getLocale(db, tenant.id);
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Payment method" />
      {q.error ? <Banner tone="danger" role="alert">We could not open the card page. Please try again, or contact us.</Banner> : null}
      {sub?.status === "past_due" ? (
        <Banner tone="danger" role="alert">
          Your last payment did not go through. Your plan keeps working{sub.graceUntil ? ` until ${formatDate(sub.graceUntil, locale)}` : " for a short time"}. Please update your card.
        </Banner>
      ) : null}
      <Card>
        <CardBody>
          {canOpen ? (
            <>
              <p className="text-[0.9375rem] text-muted">Your card is kept by our payment provider. We never see the card number. You can change the card or see your payments there.</p>
              <form action={openPaymentMethodAction} className="mt-4"><button type="submit" className={buttonStyles("primary", "md")}>Manage payment method</button></form>
            </>
          ) : (
            <p className="text-[0.9375rem] text-muted">
              {sub ? "Your plan is paid by hand (for example bank transfer), so there is no card on file. Contact us if you want to change how you pay." : "You have no paid plan, so there is no payment method on file. A card is asked for when you choose a paid plan."}
            </p>
          )}
        </CardBody>
      </Card>
      <p className="text-[0.9375rem]"><Link href="/app/plan" className="text-primary hover:underline">Back to My plan</Link></p>
    </div>
  );
}
