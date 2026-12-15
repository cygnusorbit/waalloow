import Link from "next/link";
import { STYLE_LABELS } from "@/modules/backscreen/styles";

export default function FreeBackgroundsPage() {
  return (
    <div className="max-w-4xl space-y-5">
      <h1 className="text-2xl font-semibold">Free backgrounds</h1>
      <p className="max-w-xl text-sm text-neutral-600">Plain rooms without a logo, free for you to use in Zoom, Teams or Meet. Want your own logo on the wall? <Link className="underline" href="/app/backscreen/create">Create a backdrop</Link>.</p>
      <ul className="grid gap-5 sm:grid-cols-2">
        {STYLE_LABELS.map((s) => (
          <li key={s.value} className="space-y-2 rounded-lg border border-neutral-200 bg-(--surface) p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/app/backscreen/demo?style=${s.value}`} alt={`${s.label} background`} className="w-full rounded border border-neutral-200" />
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">{s.label}</span>
              <a className="underline" href={`/app/backscreen/demo?style=${s.value}&download=1`}>Download JPG (1920×1080)</a>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
