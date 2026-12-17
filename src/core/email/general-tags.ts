/** Tags every email template can use, whatever the email. Filled in when the email is sent (see general-vars.ts). */
export type GeneralTag = { key: string; group: "Customer" | "Site" | "Date"; help: string; sample: string };

export const GENERAL_TAGS: readonly GeneralTag[] = [
  { key: "userName", group: "Customer", help: "the customer's name (their email name when none is saved)", sample: "Alex Morgan" },
  { key: "userFirstName", group: "Customer", help: "the customer's first name", sample: "Alex" },
  { key: "userEmail", group: "Customer", help: "the customer's email address", sample: "customer@example.com" },
  { key: "siteName", group: "Site", help: "your business name", sample: "Acme" },
  { key: "siteUrl", group: "Site", help: "the address of your site", sample: "https://example.com" },
  { key: "supportEmail", group: "Site", help: "your contact email (General settings)", sample: "support@example.com" },
  { key: "today", group: "Date", help: "today's date", sample: "2026-12-17" },
  { key: "year", group: "Date", help: "the current year", sample: "2026" },
];

export const GENERAL_KEYS: readonly string[] = GENERAL_TAGS.map((t) => t.key);
export const GENERAL_SAMPLE: Record<string, string> = Object.fromEntries(GENERAL_TAGS.map((t) => [t.key, t.sample]));
