import type { MySql2Database } from "drizzle-orm/mysql2";
import { decimalsFor } from "../plans/price.ts";
import { getGeneralSettings, type GeneralSettings } from "./platform-settings.ts";

type Db = MySql2Database<Record<string, unknown>>;

/** How dates and prices are shown, from General settings. Empty settings fall back to English and UTC. */
export type Locale = { language: string; timezone: string };
export const DEFAULT_LOCALE: Locale = { language: "en", timezone: "UTC" };

const supported = (language: string): boolean => {
  try {
    return Intl.NumberFormat.supportedLocalesOf([language]).length > 0;
  } catch {
    return false;
  }
};

export const localeFrom = (g: Pick<GeneralSettings, "language" | "timezone">): Locale => ({
  language: g.language && supported(g.language) ? g.language : DEFAULT_LOCALE.language,
  timezone: g.timezone || DEFAULT_LOCALE.timezone,
});

export const getLocale = async (db: Db, tenantId: string): Promise<Locale> => localeFrom(await getGeneralSettings(db, tenantId));

/** 1999 in USD with language en is "$19.99". */
export const formatMoney = (amountMinor: number, currency: string, locale: Locale = DEFAULT_LOCALE): string => {
  try {
    return new Intl.NumberFormat(locale.language, { style: "currency", currency }).format(amountMinor / 10 ** decimalsFor(currency));
  } catch {
    return `${(amountMinor / 10 ** decimalsFor(currency)).toFixed(decimalsFor(currency))} ${currency}`;
  }
};

export const formatDate = (date: Date, locale: Locale = DEFAULT_LOCALE, withTime = false): string => {
  try {
    return new Intl.DateTimeFormat(locale.language, { dateStyle: "medium", ...(withTime ? { timeStyle: "short" } : {}), timeZone: locale.timezone }).format(date);
  } catch {
    return date.toISOString().slice(0, withTime ? 16 : 10).replace("T", " ");
  }
};
