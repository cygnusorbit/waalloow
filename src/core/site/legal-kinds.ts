export const LEGAL_KINDS = ["privacy", "terms", "cookies", "generated"] as const;
export type LegalKind = (typeof LEGAL_KINDS)[number];
export const LEGAL_TITLES: Record<LegalKind, string> = { privacy: "Privacy policy", terms: "Terms", cookies: "Cookie policy", generated: "Generated content terms" };
