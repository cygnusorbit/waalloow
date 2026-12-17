export type Option = { value: string; label: string };

const byLabel = (a: Option, b: Option) => a.label.localeCompare(b.label, "en");

/** Every two-letter region code the runtime knows a name for, as "Thailand (TH)". */
export const countryOptions = (): Option[] => {
  const names = new Intl.DisplayNames(["en"], { type: "region" });
  const out: Option[] = [];
  for (let a = 65; a <= 90; a++) {
    for (let b = 65; b <= 90; b++) {
      const code = String.fromCharCode(a, b);
      let name: string | undefined;
      try { name = names.of(code); } catch { name = undefined; }
      if (name && name !== code) out.push({ value: code, label: `${name} (${code})` });
    }
  }
  return out.sort(byLabel);
};

/** Currencies the runtime supports, as "Thai Baht (THB)". */
export const currencyOptions = (): Option[] => {
  const names = new Intl.DisplayNames(["en"], { type: "currency" });
  const codes = (Intl as unknown as { supportedValuesOf: (k: string) => string[] }).supportedValuesOf("currency");
  return codes.map((code) => ({ value: code, label: `${names.of(code) ?? code} (${code})` })).sort(byLabel);
};

/** IANA time zone names plus UTC. */
export const timezoneOptions = (): Option[] => {
  const zones = (Intl as unknown as { supportedValuesOf: (k: string) => string[] }).supportedValuesOf("timeZone");
  return ["UTC", ...zones.filter((z) => z !== "UTC")].map((z) => ({ value: z, label: z.replace(/_/g, " ") }));
};

const LANGUAGE_CODES = ["en", "th", "zh", "ja", "ko", "es", "fr", "de", "pt", "it", "nl", "ru", "ar", "hi", "id", "ms", "vi", "tr", "pl", "sv"];

/** A short list of common languages, as "Thai (th)". */
export const languageOptions = (): Option[] => {
  const names = new Intl.DisplayNames(["en"], { type: "language" });
  return LANGUAGE_CODES.map((code) => ({ value: code, label: `${names.of(code) ?? code} (${code})` })).sort(byLabel);
};

/** Keeps a saved value selectable even when it is not in the list (for example an older free-text entry). */
export const withCurrent = (options: Option[], current: string): Option[] =>
  current && !options.some((o) => o.value === current) ? [{ value: current, label: current }, ...options] : options;
