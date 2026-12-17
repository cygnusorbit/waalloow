import assert from "node:assert/strict";
import { test } from "node:test";
import { currencySymbol, DEFAULT_MONEY_FORMAT, formatPrice } from "../plans/price.ts";
import { SettingsError } from "./platform-settings.ts";
import { validateMoneyFormat } from "./money-format.ts";

test("money format: the two dropdowns are checked", () => {
  assert.deepEqual(validateMoneyFormat({ symbol: "code", decimals: "0" }), { symbol: "code", decimals: "0" });
  assert.deepEqual(validateMoneyFormat({ symbol: "symbol", decimals: "auto" }), DEFAULT_MONEY_FORMAT);
  assert.throws(() => validateMoneyFormat({ symbol: "emoji", decimals: "auto" }), SettingsError);
  assert.throws(() => validateMoneyFormat({ symbol: "symbol", decimals: "4" }), /decimal places/);
});

test("prices follow the symbol and decimal choices", () => {
  assert.equal(formatPrice(499, "USD"), "$4.99");
  assert.match(formatPrice(499, "USD", { symbol: "code", decimals: "auto" }), /^USD.4\.99$/);
  assert.equal(formatPrice(499, "USD", { symbol: "symbol", decimals: "0" }), "$5");
  assert.equal(formatPrice(1234, "JPY", { symbol: "symbol", decimals: "auto" }), "¥1,234");
  assert.equal(formatPrice(1234, "JPY", { symbol: "symbol", decimals: "2" }), "¥1,234.00");
  assert.equal(currencySymbol("USD"), "$");
  assert.equal(currencySymbol("USD", { symbol: "code", decimals: "auto" }), "USD");
});
