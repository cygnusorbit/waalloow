/** How prices are shown. Display only: amounts are always stored in the currency's own minor unit. */
export type MoneyFormat = { symbol: "symbol" | "code"; decimals: "auto" | "0" | "1" | "2" | "3" };
export const DEFAULT_MONEY_FORMAT: MoneyFormat = { symbol: "symbol", decimals: "auto" };

/** Used until the Master chooses a currency in Platform settings > General. */
export const FALLBACK_CURRENCY = "USD";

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

const display = (fmt: MoneyFormat): "code" | "narrowSymbol" => (fmt.symbol === "code" ? "code" : "narrowSymbol");

/** "$" for USD, or "USD" when the code is chosen. Shown inside price fields. */
export const currencySymbol = (currency: string, fmt: MoneyFormat = DEFAULT_MONEY_FORMAT): string => {
  try {
    const parts = new Intl.NumberFormat("en", { style: "currency", currency, currencyDisplay: display(fmt) }).formatToParts(0);
    return parts.find((p) => p.type === "currency")?.value ?? currency;
  } catch {
    return currency;
  }
};

export const formatPrice = (amount: number, currency: string, fmt: MoneyFormat = DEFAULT_MONEY_FORMAT): string => {
  const shown = fmt.decimals === "auto" ? decimalsFor(currency) : Number(fmt.decimals);
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency, currencyDisplay: display(fmt), minimumFractionDigits: shown, maximumFractionDigits: shown }).format(amount / 10 ** decimalsFor(currency));
  } catch {
    return `${(amount / 10 ** decimalsFor(currency)).toFixed(shown)} ${currency}`;
  }
};
