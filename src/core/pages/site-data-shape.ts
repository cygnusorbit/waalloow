import type { LegalKind } from "../site/legal-kinds.ts";
import { pricingFaq, type FaqItem } from "../site/pricing-faq.ts";

/** What the live-data blocks need, already formatted as text. It goes to the blocks through Puck's metadata, on the public page and in the editor. */
export type SiteData = {
  siteName: string;
  logoSrc: string;
  consentText: string;
  privacyUrl: string;
  termsUrl: string;
  freeTries: number;
  retentionDays: number;
  contactEmail: string;
  backdropPrice: string;
  freePrice: string;
  plans: { id: string; name: string; price: string; per: string }[];
  credits: { id: string; name: string; credits: number; price: string }[];
  legal: Record<LegalKind, string>;
  /** The mailing lists to pick from in the page editor. Empty on public pages (only the editor loads them). */
  mailingLists: { id: string; name: string }[];
};

/** The block's view of the metadata; null when a block is shown without it (a preview, a test). */
export const readSiteData = (metadata: unknown): SiteData | null => {
  const site = (metadata as { site?: unknown } | null | undefined)?.site;
  return site && typeof site === "object" ? (site as SiteData) : null;
};

/** What the header and footer bars need from the site: its name, the logo address (empty when there is none) and the contact email. */
export type ShellData = { siteName: string; logoSrc: string; contactEmail: string };

/** The bars' view of the metadata; a placeholder name when a block is shown without it (a preview, a test). */
export const shellOf = (d: SiteData | null): ShellData => (d ? { siteName: d.siteName, logoSrc: d.logoSrc, contactEmail: d.contactEmail } : { siteName: "Your site name", logoSrc: "", contactEmail: "" });

export const standardFaq = (d: SiteData): FaqItem[] =>
  pricingFaq({ price: d.backdropPrice, freeTries: d.freeTries, retentionDays: d.retentionDays, contactEmail: d.contactEmail });

/** Whether a page shows the site header and footer. Pages made before this option have none, so they look as they did. */
export const wantsSiteShell = (root: unknown): boolean => {
  const r = (root ?? {}) as { props?: { siteShell?: unknown }; siteShell?: unknown };
  return (r.props?.siteShell ?? r.siteShell) === "yes";
};
