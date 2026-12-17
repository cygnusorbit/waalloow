import type { MySql2Database } from "drizzle-orm/mysql2";
import { tenantSettings } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";
import { DEFAULT_MONEY_FORMAT, FALLBACK_CURRENCY, type MoneyFormat } from "../plans/price.ts";
import { getGeneralSettings, SettingsError } from "./platform-settings.ts";

type Db = MySql2Database<Record<string, unknown>>;

const SYMBOLS: readonly string[] = ["symbol", "code"];
const DECIMALS: readonly string[] = ["auto", "0", "1", "2", "3"];

const isSymbol = (v: unknown): v is MoneyFormat["symbol"] => typeof v === "string" && SYMBOLS.includes(v);
const isDecimals = (v: unknown): v is MoneyFormat["decimals"] => typeof v === "string" && DECIMALS.includes(v);

/** Checks the two General dropdowns. */
export const validateMoneyFormat = (raw: { symbol: string; decimals: string }): MoneyFormat => {
  const symbol = String(raw.symbol ?? "").trim();
  const decimals = String(raw.decimals ?? "").trim();
  if (!isSymbol(symbol)) throw new SettingsError("Choose how the currency is shown: symbol or code.");
  if (!isDecimals(decimals)) throw new SettingsError("Choose the decimal places: Automatic, 0, 1, 2 or 3.");
  return { symbol, decimals };
};

/** How prices are shown. Settings that were never saved, or hold an unknown value, fall back to the defaults. */
export const getMoneyFormat = async (db: Db, tenantId: string): Promise<MoneyFormat> => {
  const [r] = await scoped(db, { tenantId }).select(tenantSettings).limit(1);
  const stored = ((r?.extra ?? {}) as { money?: { symbol?: unknown; decimals?: unknown } }).money ?? {};
  return {
    symbol: isSymbol(stored.symbol) ? stored.symbol : DEFAULT_MONEY_FORMAT.symbol,
    decimals: isDecimals(stored.decimals) ? stored.decimals : DEFAULT_MONEY_FORMAT.decimals,
  };
};

/** Saves the format inside `extra` and keeps whatever else is stored there. */
export const saveMoneyFormat = async (db: Db, tenantId: string, f: MoneyFormat): Promise<void> => {
  const [r] = await scoped(db, { tenantId }).select(tenantSettings).limit(1);
  const extra = { ...((r?.extra ?? {}) as Record<string, unknown>), money: f };
  await scoped(db, { tenantId }).insert(tenantSettings, { extra }).onDuplicateKeyUpdate({ set: { extra } });
};

/** The one currency for the whole site, plus how to show it. Until a currency is chosen, prices use the fallback. */
export const getMoney = async (db: Db, tenantId: string): Promise<{ currency: string; currencyIsSet: boolean; format: MoneyFormat }> => {
  const general = await getGeneralSettings(db, tenantId);
  return { currency: general.currency || FALLBACK_CURRENCY, currencyIsSet: general.currency !== "", format: await getMoneyFormat(db, tenantId) };
};
