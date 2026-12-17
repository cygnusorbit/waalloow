import { landingDefaults } from "../../components/landing/defaults.ts";
import type { PageData } from "./service.ts";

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
