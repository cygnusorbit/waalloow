import { Render } from "@puckeditor/core/rsc";
import Link from "next/link";
import { Suspense } from "react";
import { inputClass } from "@/components/auth-form-styles";
import { SiteShell } from "@/components/site-shell";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { pageConfig } from "@/core/pages/config";
import { getPublishedBySlug } from "@/core/pages/service";
import { getThemeChoice } from "@/core/themes/service";
import { themeVars } from "@/core/themes/themes";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { formatPrice } from "@/core/plans/price";
import { DEFAULT_SETTINGS } from "@/modules/backscreen/service";
import { getTenantConfig } from "@/core/config/tenant-config";

const cta = "inline-block rounded-(--radius) bg-(--accent) px-5 py-3 text-sm font-medium text-(--accent-fg) hover:bg-(--accent-hover)";

const FAQ = [
  { q: "Will my logo look exactly right?", a: "Yes. Your logo is placed on the wall as its own layer, so it is never redrawn or misspelt." },
  { q: "What do I get for free?", a: "A watermarked sample, a live camera preview and a set of plain backgrounds. You create up to 5 samples a day." },
  { q: "Does it work with Zoom, Teams and Meet?", a: "Yes. You download a 1920×1080 JPG for any of them, and a looping MP4 where the app accepts video backgrounds." },
  { q: "Why does my logo look backwards to me?", a: "Zoom mirrors your own video. Everyone else sees it the right way round. We also give you a mirror-corrected file if you turn mirroring off." },
];

async function Home() {
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const custom = await getPublishedBySlug(db, tenant.id, "home");
  if (custom) {
    const style = themeVars(await getThemeChoice(db, tenant.id)) as React.CSSProperties;
    return <div style={style} className="min-h-screen bg-(--page-bg)"><Render config={pageConfig} data={custom.data as never} /></div>;
  }
  const stored = await getTenantConfig<{ price?: { amount: number; currency: string } }>(db, tenant.id, "backscreen", parseSecretsKey(process.env.SECRETS_KEY));
  const price = { ...DEFAULT_SETTINGS.price, ...stored?.price };
  return (
    <SiteShell>
      <section className="mx-auto max-w-5xl px-6 py-20 text-center">
        <h1 className="mx-auto max-w-3xl text-4xl font-semibold tracking-tight sm:text-5xl">Look professional on every video call</h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-neutral-600">Add your logo and pick a room. We make a branded backdrop for Zoom, Teams and Meet in minutes.</p>
        <form action="/start" method="get" className="mx-auto mt-8 flex max-w-xl flex-col items-stretch gap-3 sm:flex-row">
          <label htmlFor="hero-site" className="sr-only">Your website</label>
          <input id="hero-site" name="site" type="text" inputMode="url" autoComplete="url" placeholder="yourcompany.com" className={inputClass} />
          <button type="submit" className={`${cta} shrink-0`}>Get your free sample</button>
        </form>
        <p className="mt-4 text-sm"><Link href="/pricing" className="underline">See pricing</Link></p>
      </section>

      <section className="border-y border-neutral-200 bg-(--surface)">
        <div className="mx-auto max-w-5xl px-6 py-16">
          <h2 className="text-center text-2xl font-semibold">How it works</h2>
          <ol className="mt-10 grid gap-8 sm:grid-cols-3">
            {[
              ["1", "Add your brand", "Type your website, or upload your logo. We pick up your name and colour."],
              ["2", "Choose a room", "Pick a style. See a free sample straight away, and try it live with your camera."],
              ["3", "Download and use it", "Get a 1920×1080 JPG, or a loop video, and follow our short guide for your app."],
            ].map(([n, t, d]) => (
              <li key={n} className="space-y-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-(--accent) text-sm font-semibold text-(--accent-fg)">{n}</span>
                <h3 className="font-semibold">{t}</h3>
                <p className="text-sm text-neutral-600">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 py-16">
        <h2 className="text-center text-2xl font-semibold">Made for real meetings</h2>
        <ul className="mt-10 grid gap-6 sm:grid-cols-2">
          {[
            ["Your logo, exactly as it is", "It sits on the wall as a separate layer. Never redrawn, never misspelt."],
            ["Try it live", "Open your camera and see yourself in front of the new backdrop before you pay."],
            ["Loop videos", "A gentle looping video background for apps that support it."],
            ["Setup help", "Step-by-step guides for Zoom, Teams and Meet, and an assistant for the tricky bits."],
          ].map(([t, d]) => (
            <li key={t} className="rounded-lg border border-neutral-200 bg-(--surface) p-5">
              <h3 className="font-semibold">{t}</h3>
              <p className="mt-1 text-sm text-neutral-600">{d}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-y border-neutral-200 bg-(--surface)">
        <div className="mx-auto max-w-3xl px-6 py-14 text-center">
          <h2 className="text-2xl font-semibold">Simple pricing</h2>
          <p className="mt-3 text-neutral-600">The sample is free. A clean full-quality backdrop is {formatPrice(price.amount, price.currency)}, once.</p>
          <Link href="/pricing" className={`${cta} mt-6`}>See all options</Link>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-6 py-16">
        <h2 className="text-center text-2xl font-semibold">Questions</h2>
        <dl className="mt-8 space-y-5">
          {FAQ.map((f) => (
            <div key={f.q}><dt className="font-medium">{f.q}</dt><dd className="mt-1 text-sm text-neutral-600">{f.a}</dd></div>
          ))}
        </dl>
      </section>
    </SiteShell>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={null}>
      <Home />
    </Suspense>
  );
}
