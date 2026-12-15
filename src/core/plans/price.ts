/** Digits after the decimal point for a currency (2 for USD, 0 for JPY, 3 for KWD). */
export const decimalsFor = (currency: string): number => {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
};

/** "49.90" in USD becomes 4990. Throws on anything that is not a plain non-negative amount. */
export const toMinorUnits = (text: string, currency: string): number => {
  const t = text.trim();
  const d = decimalsFor(currency);
  if (!/^\d{1,9}(\.\d+)?$/.test(t)) throw new Error("Price must be a number such as 49 or 49.90.");
  const [whole, frac = ""] = t.split(".");
  if (frac.length > d) throw new Error(`${currency.toUpperCase()} prices have at most ${d} decimal places.`);
  return Number(whole) * 10 ** d + Number(frac.padEnd(d, "0") || 0);
};

export const fromMinorUnits = (amount: number, currency: string): string => (amount / 10 ** decimalsFor(currency)).toFixed(decimalsFor(currency));

export const formatPrice = (amount: number, currency: string): string => {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).format(amount / 10 ** decimalsFor(currency));
  } catch {
    return `${fromMinorUnits(amount, currency)} ${currency}`;
  }
};
