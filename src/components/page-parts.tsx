import Link from "next/link";
import { Icon } from "@/components/ui/icons";
import type { SiteData } from "@/core/pages/site-data-shape";
import { parseLegalText } from "@/core/site/legal-sections";
import type { FaqItem } from "@/core/site/pricing-faq";
import { STYLE_LABELS } from "@/modules/backscreen/styles";

/**
 * Page parts shared by the built-in public pages and the page-builder blocks, so a page built in the builder looks the same as the built-in one.
 * They only show what they are given (text and already formatted prices); nothing here reads the database.
 */
export const buttonClass = "inline-block rounded-(--radius) bg-(--accent) px-4 py-2 text-sm font-medium text-(--accent-fg) hover:bg-(--accent-hover)";

export function PageHeading({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="border-b border-line bg-primary/10 px-6 py-14 text-center">
      <h1 className="text-3xl/10 font-medium text-ink">{title}</h1>
      {subtitle ? <p className="mx-auto mt-3 max-w-xl text-muted">{subtitle}</p> : null}
    </header>
  );
}

export function FaqList({ heading, items }: { heading?: string; items: FaqItem[] }) {
  return (
    <section className="mx-auto max-w-3xl px-6 py-12">
      {heading ? <h2 className="text-center text-xl font-medium text-ink">{heading}</h2> : null}
      <div className={`${heading ? "mt-6 " : ""}space-y-4`}>
        {items.map((item) => (
          <details key={item.question} className="group rounded-md bg-card shadow-card">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-6 py-4 text-[1.0625rem] font-medium text-ink [&::-webkit-details-marker]:hidden">
              {item.question}
              <Icon name="chevron" className="h-5 w-5 shrink-0 text-muted transition-transform group-open:rotate-90 motion-reduce:transition-none" />
            </summary>
            <p className="whitespace-pre-line border-t border-line px-6 py-4 text-[0.9375rem] text-muted">{item.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function PricingCards({ data, freeButton, paidButton, showContact, showPlans, showCredits }: { data: SiteData | null; freeButton: string; paidButton: string; showContact: boolean; showPlans: boolean; showCredits: boolean }) {
  if (!data) return <p className="px-6 py-12 text-center text-sm text-muted">Prices show here once the page is live.</p>;
  return (
    <section className="mx-auto max-w-5xl px-6 pt-12">
      <div className="grid gap-5 sm:grid-cols-2">
        <article className="rounded-md bg-card p-6 shadow-card">
          <h2 className="text-lg font-semibold">Free</h2>
          <p className="mt-1 text-3xl font-semibold">{data.freePrice}</p>
          <ul className="mt-4 space-y-2 text-sm text-neutral-700">
            <li>Up to {data.freeTries} watermarked samples a day</li>
            <li>Live camera preview</li>
            <li>Free plain backgrounds</li>
          </ul>
          <Link href="/start" className={`${buttonClass} mt-6`}>{freeButton}</Link>
        </article>
        <article className="rounded-md bg-card p-6 shadow-card ring-2 ring-(--accent)">
          <h2 className="text-lg font-semibold">One backdrop</h2>
          <p className="mt-1 text-3xl font-semibold">{data.backdropPrice}<span className="ml-1 text-sm font-normal text-neutral-500">once</span></p>
          <ul className="mt-4 space-y-2 text-sm text-neutral-700">
            <li>Clean 1920&times;1080 JPG, no watermark</li>
            <li>Normal and mirror-corrected files</li>
            <li>Setup guides for Zoom, Teams and Meet</li>
          </ul>
          <Link href="/start" className={`${buttonClass} mt-6`}>{paidButton}</Link>
        </article>
      </div>
      {showContact && data.contactEmail ? (
        <p className="mt-6 text-center text-sm text-muted">Buying for a team? <a href={`mailto:${data.contactEmail}`} className="font-medium text-ink underline">Contact us</a>.</p>
      ) : null}
      {showPlans && data.plans.length > 0 ? (
        <div className="mt-12">
          <h2 className="text-xl font-semibold">Plans</h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.plans.map((p) => (
              <li key={p.id} className="rounded-md bg-card p-5 shadow-card">
                <p className="font-medium">{p.name}</p>
                <p className="text-2xl font-semibold">{p.price}<span className="ml-1 text-sm font-normal text-neutral-500">{p.per}</span></p>
                <Link href="/signup" className={`${buttonClass} mt-4`}>Choose {p.name}</Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {showCredits && data.credits.length > 0 ? (
        <div className="mt-12">
          <h2 className="text-xl font-semibold">Credits for loop videos</h2>
          <p className="mt-1 text-sm text-neutral-600">Buy credits when you need them. They do not expire.</p>
          <ul className="mt-4 grid gap-4 sm:grid-cols-3">
            {data.credits.map((b) => (
              <li key={b.id} className="rounded-md bg-card p-5 shadow-card">
                <p className="font-medium">{b.name}</p>
                <p className="text-2xl font-semibold">{b.credits}<span className="ml-1 text-sm font-normal text-neutral-500">credits</span></p>
                <p className="text-sm text-neutral-600">{b.price}</p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

/** A legal text: the first line is the heading band, the rest are sections that open and close. */
export function LegalDocument({ text, fallbackTitle, starterNote }: { text: string; fallbackTitle: string; starterNote?: boolean }) {
  const { heading, sections } = parseLegalText(text, fallbackTitle);
  return (
    <article>
      <PageHeading title={heading} />
      <div className="mx-auto max-w-3xl space-y-4 px-6 py-10">
        {sections.map((s, i) => s.title ? (
          <details key={i} open className="group rounded-md bg-card shadow-card">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-6 py-4 text-[1.0625rem] font-medium text-ink [&::-webkit-details-marker]:hidden">
              {s.title}
              <Icon name="chevron" className="h-5 w-5 shrink-0 text-muted transition-transform group-open:rotate-90 motion-reduce:transition-none" />
            </summary>
            <div className="space-y-3 border-t border-line px-6 py-4 text-[0.9375rem] text-muted">
              {s.body.map((p, j) => <p key={j} className="whitespace-pre-line">{p}</p>)}
            </div>
          </details>
        ) : (
          <div key={i} className="space-y-3 rounded-md bg-card px-6 py-4 text-[0.9375rem] text-muted shadow-card">
            {s.body.map((b, j) => <p key={j} className="whitespace-pre-line">{b}</p>)}
          </div>
        ))}
        {starterNote ? <p className="text-xs text-muted">This is starter wording and has not been reviewed by a lawyer.</p> : null}
      </div>
    </article>
  );
}

export function StyleTiles({ buttonLabel, buttonHref, note }: { buttonLabel: string; buttonHref: string; note: string }) {
  return (
    <section className="mx-auto max-w-3xl px-6 py-12 text-center">
      <ul className="grid grid-cols-2 gap-4 text-left sm:grid-cols-4">
        {STYLE_LABELS.map((s) => (
          <li key={s.value} className="rounded-lg border border-neutral-200 bg-(--surface) p-4 text-sm font-medium">{s.label}</li>
        ))}
      </ul>
      {buttonLabel ? <Link href={buttonHref} className={`${buttonClass} mt-8 px-5 py-3`}>{buttonLabel}</Link> : null}
      {note ? <p className="mx-auto mt-4 max-w-md text-xs text-neutral-500">{note}</p> : null}
    </section>
  );
}
