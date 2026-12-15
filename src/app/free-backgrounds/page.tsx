import Link from "next/link";
import { SiteShell } from "@/components/site-shell";
import { STYLE_LABELS } from "@/modules/backscreen/styles";

export const metadata = { title: "Free video-call backgrounds" };

export default function FreeBackgroundsPage() {
  return (
    <SiteShell>
      <section className="mx-auto max-w-3xl px-6 py-16 text-center">
        <h1 className="text-3xl font-semibold">Free video-call backgrounds</h1>
        <p className="mx-auto mt-3 max-w-xl text-neutral-600">Plain, professional rooms in four styles, free to download as 1920×1080 JPGs. Create a free account to get them.</p>
        <ul className="mt-8 grid grid-cols-2 gap-4 text-left sm:grid-cols-4">
          {STYLE_LABELS.map((s) => (
            <li key={s.value} className="rounded-lg border border-neutral-200 bg-(--surface) p-4 text-sm font-medium">{s.label}</li>
          ))}
        </ul>
        <Link href="/signup" className="mt-8 inline-block rounded-(--radius) bg-(--accent) px-5 py-3 text-sm font-medium text-(--accent-fg) hover:bg-(--accent-hover)">Get the free backgrounds</Link>
        <p className="mx-auto mt-4 max-w-md text-xs text-neutral-500">No card needed.</p>
      </section>
    </SiteShell>
  );
}
