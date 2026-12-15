import { type PaymentGateway, UnknownGatewayError } from "./types.ts";

/** Bank transfer / cash / invoice paid outside the system. An admin marks the order paid by hand. */
export const manualGateway: PaymentGateway = {
  provider: "manual",
  capabilities: { currencies: "any", countries: "any", methods: ["bank_transfer", "cash", "invoice"], recurring: false, refunds: false },
  async createCheckout(input, config) {
    const details = typeof config.instructions === "string" ? config.instructions : "Please contact us to complete payment.";
    return { kind: "manual", instructions: `${details}\nReference: ${input.orderId}` };
  },
  async parseWebhook() {
    return [];
  },
};

const registry = new Map<string, PaymentGateway>([[manualGateway.provider, manualGateway]]);

/** Phase 4 registers the Stripe adapter (and others) here. */
export const registerGateway = (gateway: PaymentGateway) => {
  registry.set(gateway.provider, gateway);
};

export const getGateway = (provider: string): PaymentGateway => {
  const gateway = registry.get(provider);
  if (!gateway) throw new UnknownGatewayError(`No payment gateway adapter registered for "${provider}"`);
  return gateway;
};

export const listGatewayProviders = (): string[] => [...registry.keys()];

/** Gateways that can take this currency in this country. */
export const gatewaysFor = (currency: string, country: string): PaymentGateway[] =>
  [...registry.values()].filter(
    (g) =>
      (g.capabilities.currencies === "any" || g.capabilities.currencies.includes(currency)) &&
      (g.capabilities.countries === "any" || g.capabilities.countries.includes(country)),
  );
