import type { Config } from "@puckeditor/core";
import { safeHref } from "./safe.ts";

type Props = {
  Hero: { title: string; subtitle: string; ctaLabel: string; ctaHref: string };
  Section: { heading: string; body: string };
  Features: { heading: string; items: { title: string; text: string }[] };
  Cta: { heading: string; ctaLabel: string; ctaHref: string };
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
  },
};
