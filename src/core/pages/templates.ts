import { landingDefaults } from "../../components/landing/defaults.ts";
import type { PageData } from "./service.ts";
import { defaultFooter, defaultHeader } from "./shell-pages.ts";
import { FREE_BACKGROUNDS_TEXT, PRICING_TEXT } from "./starter-text.ts";

export type PageTemplate = { key: string; name: string; description: string; data: PageData };

const block = (type: string, props: Record<string, unknown>, n: number) => ({ type, props: { id: `${type}-${n}`, ...props } });

/** Ready-made starting points for the page builder. Every block is editable after the page is created. */
export const PAGE_TEMPLATES: PageTemplate[] = [
  { key: "blank", name: "Blank page", description: "Start from nothing.", data: { content: [], root: {} } },
  {
    key: "landing",
    name: "Landing page",
    description: "Headline, benefits and a call to action.",
    data: {
      root: {},
      content: [
        block("Hero", { title: "Look professional on every call", subtitle: "A branded backdrop with your logo, made for you in minutes.", ctaLabel: "Get your free sample", ctaHref: "/signup" }, 1),
        block("Features", { heading: "Why teams choose us", items: [
          { title: "Your brand, everywhere", text: "Your logo and colours on every video call." },
          { title: "Ready in minutes", text: "Describe your brand and get a sample straight away." },
          { title: "Works with Zoom, Teams and Meet", text: "Upload once and use it on any call." },
        ] }, 2),
        block("Cta", { heading: "Try it free", ctaLabel: "Create my sample", ctaHref: "/signup" }, 3),
      ],
    },
  },
  {
    key: "landing-full",
    name: "Landing page (full)",
    description: "The full WaallooW landing design: hero, impression, meet, engine, why, how it works, gallery, free backdrops and footer.",
    data: {
      root: {},
      content: (Object.keys(landingDefaults) as (keyof typeof landingDefaults)[]).map((type, i) => block(type, structuredClone(landingDefaults[type]), i + 1)),
    },
  },
  {
    key: "pricing",
    name: "Pricing page",
    description: "Prices, questions and answers. Give the page the address pricing to replace the built-in /pricing page.",
    data: {
      root: { props: { siteShell: "yes" } },
      content: [
        block("PageHeading", { title: PRICING_TEXT.title, subtitle: PRICING_TEXT.subtitle }, 1),
        block("PricingCards", { freeButton: PRICING_TEXT.freeButton, paidButton: PRICING_TEXT.paidButton, showContact: "yes", showPlans: "yes", showCredits: "yes" }, 2),
        block("Faq", { heading: PRICING_TEXT.faqHeading, source: "standard", items: [] }, 3),
        block("Cta", { heading: PRICING_TEXT.closingHeading, ctaLabel: PRICING_TEXT.closingButton, ctaHref: "/start" }, 4),
      ],
    },
  },
  {
    key: "free-backgrounds",
    name: "Free backgrounds page",
    description: "The free backgrounds. Give the page the address free-backgrounds to replace the built-in page.",
    data: {
      root: { props: { siteShell: "yes" } },
      content: [
        block("PageHeading", { title: FREE_BACKGROUNDS_TEXT.title, subtitle: FREE_BACKGROUNDS_TEXT.subtitle }, 1),
        block("BackdropStyles", { buttonLabel: FREE_BACKGROUNDS_TEXT.button, buttonHref: "/start", note: FREE_BACKGROUNDS_TEXT.note }, 2),
      ],
    },
  },
  {
    key: "legal",
    name: "Legal page",
    description: "Privacy policy, Terms, Cookie policy or Generated content terms, using the Legal pages text. Give the page the address privacy, terms, cookies or generated-content-terms to replace the built-in page.",
    data: {
      root: { props: { siteShell: "yes" } },
      content: [block("LegalText", { kind: "privacy", ownText: "" }, 1)],
    },
  },
  {
    key: "signup-page",
    name: "Sign-up page",
    description: "The sign-up form with your own words around it. Give the page the address signup to replace the built-in /signup page.",
    data: { root: { props: { siteShell: "yes" } }, content: [block("SignUpForm", { title: "Create your account", description: "Make a free sample of your branded video-call backdrop." }, 1)] },
  },
  {
    key: "start-page",
    name: "Start page",
    description: "The 3-step wizard that makes a free sample, with your own title. Give the page the address start to replace the built-in /start page.",
    data: { root: { props: { siteShell: "yes" } }, content: [block("StartWizard", { title: "Make your free sample" }, 1)] },
  },
  {
    key: "site-header",
    name: "Site header",
    description: "The bar at the top of every public page. Give the page the address site-header and publish it to replace the built-in header. It is never shown as a page of its own.",
    data: { root: {}, content: [block("SiteHeaderBar", defaultHeader(), 1)] },
  },
  {
    key: "site-footer",
    name: "Site footer",
    description: "The bar at the bottom of every public page. Give the page the address site-footer and publish it to replace the built-in footer. It is never shown as a page of its own.",
    data: { root: {}, content: [block("SiteFooterBar", defaultFooter(), 1)] },
  },
  {
    key: "about",
    name: "About us",
    description: "A simple story page.",
    data: {
      root: {},
      content: [
        block("Hero", { title: "About us", subtitle: "Who we are and why we built this.", ctaLabel: "", ctaHref: "/" }, 1),
        block("Section", { heading: "Our story", body: "Tell visitors how you started and who you help." }, 2),
        block("Cta", { heading: "Want to work with us?", ctaLabel: "Get started", ctaHref: "/signup" }, 3),
      ],
    },
  },
];

export const getTemplate = (key: string): PageTemplate => PAGE_TEMPLATES.find((t) => t.key === key) ?? PAGE_TEMPLATES[0];
