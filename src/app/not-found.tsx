import Link from "next/link";
import { SiteShell } from "@/components/site-shell";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <SiteShell>
      <section className="mx-auto max-w-xl px-6 py-24 text-center">
        <p className="text-8xl font-bold leading-none text-(--accent)">404</p>
        <h1 className="mt-2 text-3xl font-semibold">We could not find that page</h1>
        <p className="mt-3 text-neutral-600">The address may have changed, or the page may have been removed.</p>
        <p className="mt-6"><Link href="/" className="underline">Go to the home page</Link></p>
      </section>
    </SiteShell>
  );
}
