import type { Config } from "@puckeditor/core";
import { CustomCodeView } from "@/components/custom-code-view";
import { LandingHero, type LandingHeroProps } from "@/components/landing/landing-hero";
import { landingDefaults } from "@/components/landing/defaults";
import { ctaFields } from "@/components/landing/landing-cta";
import { LandingEngine, type LandingEngineProps } from "@/components/landing/landing-engine";
import { LandingFooter, type LandingFooterProps } from "@/components/landing/landing-footer";
import { LandingFree, type LandingFreeProps } from "@/components/landing/landing-free";
import { LandingGallery, type LandingGalleryProps } from "@/components/landing/landing-gallery";
import { LandingHow, type LandingHowProps } from "@/components/landing/landing-how";
import { LandingImpression, type LandingImpressionProps } from "@/components/landing/landing-impression";
import { LandingMeet, type LandingMeetProps } from "@/components/landing/landing-meet";
import { LandingWhy, type LandingWhyProps } from "@/components/landing/landing-why";
import { CUSTOM_CODE } from "./custom-code.ts";
import { safeHref } from "./safe.ts";

type Props = {
  Hero: { title: string; subtitle: string; ctaLabel: string; ctaHref: string };
  Section: { heading: string; body: string };
  Features: { heading: string; items: { title: string; text: string }[] };
  Cta: { heading: string; ctaLabel: string; ctaHref: string };
  CustomCode: { html: string; css: string; js: string };
  LandingHero: LandingHeroProps;
  LandingImpression: LandingImpressionProps;
  LandingMeet: LandingMeetProps;
  LandingEngine: LandingEngineProps;
  LandingWhy: LandingWhyProps;
  LandingHow: LandingHowProps;
  LandingGallery: LandingGalleryProps;
  LandingFree: LandingFreeProps;
  LandingFooter: LandingFooterProps;
};

/** Puck adds `id`, `editMode` and a `puck` object (it holds functions) to every block's props. The public page renders blocks on the server,
 *  and a server component may not pass functions to a client component, so a Landing block gets only its own fields. */
const ownProps = <T extends object>(props: T): T => {
  const rest = { ...props } as Record<string, unknown>;
  delete rest.id;
  delete rest.editMode;
  delete rest.puck;
  return rest as T;
};

const btn = "inline-block rounded-(--radius) bg-(--accent) px-5 py-3 text-sm font-medium text-(--accent-fg) hover:bg-(--accent-hover)";

/** The building blocks. Every block renders plain text (React escapes it) and links go through safeHref. */
export const pageConfig: Config<Props> = {
  components: {
    Hero: {
      label: "Hero",
      fields: { title: { type: "text" }, subtitle: { type: "textarea" }, ctaLabel: { type: "text" }, ctaHref: { type: "text" } },
      defaultProps: { title: "Look professional on every call", subtitle: "Branded video-call backdrops, made for you.", ctaLabel: "Get your free sample", ctaHref: "/signup" },
      render: ({ title, subtitle, ctaLabel, ctaHref }) => (
        <section className="px-6 py-20 text-center">
          <h1 className="mx-auto max-w-3xl text-4xl font-bold tracking-tight">{title}</h1>
          <p className="mx-auto mt-4 max-w-xl text-lg text-neutral-600">{subtitle}</p>
          {ctaLabel ? <a href={safeHref(ctaHref)} className={`${btn} mt-8`}>{ctaLabel}</a> : null}
        </section>
      ),
    },
    Section: {
      label: "Text section",
      fields: { heading: { type: "text" }, body: { type: "textarea" } },
      defaultProps: { heading: "Heading", body: "Write something here." },
      render: ({ heading, body }) => (
        <section className="mx-auto max-w-2xl px-6 py-12">
          <h2 className="text-2xl font-semibold">{heading}</h2>
          <p className="mt-3 whitespace-pre-line text-neutral-700">{body}</p>
        </section>
      ),
    },
    Features: {
      label: "Feature list",
      fields: {
        heading: { type: "text" },
        items: { type: "array", arrayFields: { title: { type: "text" }, text: { type: "textarea" } }, getItemSummary: (i) => i.title || "Feature" },
      },
      defaultProps: { heading: "Why us", items: [{ title: "Fast", text: "Ready in minutes." }, { title: "On brand", text: "Your colours and logo." }, { title: "Works everywhere", text: "Zoom, Teams and Meet." }] },
      render: ({ heading, items }) => (
        <section className="mx-auto max-w-5xl px-6 py-12">
          <h2 className="text-center text-2xl font-semibold">{heading}</h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-3">
            {items.map((i, n) => (
              <div key={n} className="rounded-lg border border-neutral-200 p-5">
                <h3 className="font-medium">{i.title}</h3>
                <p className="mt-2 text-sm text-neutral-600">{i.text}</p>
              </div>
            ))}
          </div>
        </section>
      ),
    },
    Cta: {
      label: "Call to action",
      fields: { heading: { type: "text" }, ctaLabel: { type: "text" }, ctaHref: { type: "text" } },
      defaultProps: { heading: "Ready to start?", ctaLabel: "Create free sample", ctaHref: "/signup" },
      render: ({ heading, ctaLabel, ctaHref }) => (
        <section className="bg-neutral-100 px-6 py-16 text-center">
          <h2 className="text-2xl font-semibold">{heading}</h2>
          {ctaLabel ? <a href={safeHref(ctaHref)} className={`${btn} mt-6`}>{ctaLabel}</a> : null}
        </section>
      ),
    },
    // The one block that is not plain text. Master only: savePageAction refuses saves from anyone else that add or change it.
    CustomCode: {
      label: "Custom code",
      fields: { html: { type: "textarea" }, css: { type: "textarea" }, js: { type: "textarea" } },
      defaultProps: { html: "", css: "", js: "" },
      render: ({ html, css, js }) => <CustomCodeView html={html} css={css} js={js} />,
    },
    LandingHero: {
      label: "Landing hero",
      fields: {
        pillLabel: { type: "text" }, pillHref: { type: "text" },
        headlineTop: { type: "text" }, headlineBottom: { type: "text" }, subtitle: { type: "textarea" },
        siteLabel: { type: "text" }, sitePlaceholder: { type: "text" }, siteHint: { type: "text" }, buttonLabel: { type: "text" },
        uploadLabel: { type: "text" }, uploadHref: { type: "text" }, perfectForLabel: { type: "text" },
        playEffect: { type: "radio", options: [{ label: "Play", value: "yes" }, { label: "Off", value: "no" }] },
        pairs: {
          type: "array",
          arrayFields: { before: { type: "text" }, after: { type: "text" }, beforeAlt: { type: "text" }, afterAlt: { type: "text" } },
          getItemSummary: (i) => i.beforeAlt || "Before and after",
        },
      },
      defaultProps: landingDefaults.LandingHero,
      render: (props) => <LandingHero {...ownProps(props)} />,
    },
    LandingImpression: {
      label: "Landing impression",
      fields: {
        heading: { type: "text" },
        windowA: { type: "object", objectFields: { title: { type: "text" }, mark: { type: "text" }, caption: { type: "text" }, image: { type: "text" } } },
        windowB: { type: "object", objectFields: { title: { type: "text" }, mark: { type: "text" }, caption: { type: "text" }, image: { type: "text" } } },
        windowC: { type: "object", objectFields: { title: { type: "text" }, mark: { type: "text" }, caption: { type: "text" }, image: { type: "text" } } },
        ledeName: { type: "text" }, ledeFirst: { type: "textarea" }, ledeSecond: { type: "textarea" }, ledeKora: { type: "text" },
      },
      defaultProps: landingDefaults.LandingImpression,
      render: (props) => <LandingImpression {...ownProps(props)} />,
    },
    LandingMeet: {
      label: "Landing meet",
      fields: { heading: { type: "text" }, before: { type: "text" }, beforeAlt: { type: "text" }, after: { type: "text" }, afterAlt: { type: "text" } },
      defaultProps: landingDefaults.LandingMeet,
      render: (props) => <LandingMeet {...ownProps(props)} />,
    },
    LandingEngine: {
      label: "Landing engine",
      fields: {
        headTop: { type: "text" }, headBottom: { type: "text" },
        paragraphTop: { type: "textarea" }, paragraphBottom: { type: "textarea" },
        schematicOne: { type: "text" }, schematicTwo: { type: "text" },
        bubbleOne: { type: "text" }, bubbleTwo: { type: "text" },
        thoughts: { type: "array", arrayFields: { text: { type: "textarea" } }, getItemSummary: (i) => i.text.replace(/\n/g, " ") || "Thought", max: 4 },
        ...ctaFields,
      },
      defaultProps: landingDefaults.LandingEngine,
      render: (props) => <LandingEngine {...ownProps(props)} />,
    },
    LandingWhy: {
      label: "Landing why",
      fields: { heading: { type: "text" }, script: { type: "text" }, paragraph: { type: "textarea" }, ...ctaFields },
      defaultProps: landingDefaults.LandingWhy,
      render: (props) => <LandingWhy {...ownProps(props)} />,
    },
    LandingHow: {
      label: "Landing how it works",
      fields: {
        heading: { type: "text" }, script: { type: "text" }, subtitle: { type: "text" },
        steps: { type: "array", arrayFields: { title: { type: "text" }, text: { type: "textarea" } }, getItemSummary: (i) => i.title || "Step", max: 3 },
      },
      defaultProps: landingDefaults.LandingHow,
      render: (props) => <LandingHow {...ownProps(props)} />,
    },
    LandingGallery: {
      label: "Landing gallery",
      fields: {
        headTop: { type: "text" }, headBottom: { type: "text" }, subtitle: { type: "textarea" },
        moreLabel: { type: "text" }, moreHref: { type: "text" },
        items: { type: "array", arrayFields: { image: { type: "text" }, alt: { type: "text" } }, getItemSummary: (i) => i.alt || "Photo", max: 8 },
      },
      defaultProps: landingDefaults.LandingGallery,
      render: (props) => <LandingGallery {...ownProps(props)} />,
    },
    LandingFree: {
      label: "Landing free backdrops",
      fields: { heading: { type: "text" }, subtitle: { type: "textarea" }, ...ctaFields },
      defaultProps: landingDefaults.LandingFree,
      render: (props) => <LandingFree {...ownProps(props)} />,
    },
    LandingFooter: {
      label: "Landing footer",
      fields: { perfectForLabel: { type: "text" }, text: { type: "textarea" }, copyright: { type: "text" } },
      defaultProps: landingDefaults.LandingFooter,
      render: (props) => <LandingFooter {...ownProps(props)} />,
    },
  },
};

/** The editor config for one person. Staff roles do not see the Custom code block in the block list. */
export const configFor = (master: boolean): Config<Props> =>
  master
    ? pageConfig
    : { ...pageConfig, categories: { blocks: { title: "Blocks", components: (Object.keys(pageConfig.components) as (keyof Props)[]).filter((k) => k !== CUSTOM_CODE) }, other: { visible: false } } };
