/** The plan that sets the price of one backdrop: the first Active Single Payment plan with a price (in the order shown on Plans and pricing). */
export const pickBackdropPlan = <P extends { billingInterval: string; status: string; priceAmount: number; sortOrder: number }>(plans: P[]): P | null =>
  plans.filter((p) => p.billingInterval === "one_time" && p.status === "active" && p.priceAmount > 0).sort((a, b) => a.sortOrder - b.sortOrder)[0] ?? null;
