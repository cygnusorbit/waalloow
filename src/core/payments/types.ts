/**
 * Gateway adapter contract (master plan section 7a).
 * The rest of the system only talks to this interface; Stripe, Omise, manual bank transfer and others
 * are adapters behind it. Money is always an integer in the currency's minor unit.
 */
export type CheckoutInput = {
  tenantId: string;
  orderId: string;
  amount: number;
  currency: string;
  customerEmail: string;
  description: string;
  successUrl: string;
  cancelUrl: string;
  method?: string;
};

export type CheckoutResult =
  | { kind: "redirect"; url: string; providerRef?: string }
  | { kind: "manual"; instructions: string; providerRef?: string };

/** What a provider webhook means to us, after the adapter verified the signature. */
export type PaymentEvent = {
  eventId: string;
  type: "payment.succeeded" | "payment.failed" | "payment.refunded" | "subscription.started" | "subscription.renewed" | "subscription.payment_failed" | "subscription.canceled" | "ignored";
  orderId?: string;
  providerRef?: string;
  amount?: number;
  currency?: string;
  /** Subscription events: who and which plan (from our own metadata), and when the paid period ends (ms). */
  userId?: string;
  planId?: string;
  periodEnd?: number;
  /** The provider's reference for the money (needed to refund) and for the customer (needed for the card page). */
  paymentRef?: string;
  customerRef?: string;
};

export type SubscriptionCheckoutInput = {
  tenantId: string;
  userId: string;
  planId: string;
  planName: string;
  amount: number;
  currency: string;
  interval: "month" | "year" | "one_time";
  customerEmail: string;
  successUrl: string;
  cancelUrl: string;
};

export type GatewayCapabilities = {
  currencies: string[] | "any";
  /** ISO country codes the gateway can serve, or "any". */
  countries: string[] | "any";
  methods: string[];
  recurring: boolean;
  refunds: boolean;
};

export type PaymentGateway = {
  provider: string;
  capabilities: GatewayCapabilities;
  createCheckout(input: CheckoutInput, config: Record<string, unknown>): Promise<CheckoutResult>;
  /** Must throw on an invalid signature. Must not trust the body before verifying. */
  parseWebhook(rawBody: string, headers: Record<string, string>, config: Record<string, unknown>): Promise<PaymentEvent[]>;
  /** Only gateways with recurring billing offer this. */
  createSubscriptionCheckout?(input: SubscriptionCheckoutInput, config: Record<string, unknown>): Promise<CheckoutResult>;
  refund?(providerRef: string, amount: number, config: Record<string, unknown>): Promise<{ providerRef: string }>;
  /** A page where the customer manages their own card. Only gateways that keep cards offer this. */
  createPortalSession?(customerRef: string, returnUrl: string, config: Record<string, unknown>): Promise<{ url: string }>;
};

export class UnknownGatewayError extends Error {}
