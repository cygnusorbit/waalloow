export type TaxMode = "inclusive" | "exclusive";

/** Tax in basis points (700 = 7%). Rounds half up, integer maths only. */
export const computeTotals = (amount: number, rateBp: number, mode: TaxMode): { subtotal: number; tax: number; total: number } => {
  if (!Number.isInteger(amount) || amount < 0) throw new Error("amount must be a non-negative integer (minor units)");
  if (!Number.isInteger(rateBp) || rateBp < 0) throw new Error("rateBp must be a non-negative integer");

  if (mode === "exclusive") {
    const tax = Math.floor((amount * rateBp + 5000) / 10000);
    return { subtotal: amount, tax, total: amount + tax };
  }
  const subtotal = Math.floor((amount * 10000 + (10000 + rateBp) / 2) / (10000 + rateBp));
  return { subtotal, tax: amount - subtotal, total: amount };
};
