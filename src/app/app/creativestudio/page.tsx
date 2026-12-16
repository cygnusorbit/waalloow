import Link from "next/link";
import { getCreditCosts } from "@/core/payments/credit-costs";
import { getPricing } from "@/core/payments/pricing";
import { buildDeps } from "@/modules/creativestudio/deps";
import { requireStudio } from "@/modules/creativestudio/guard";
import { TOOLS } from "@/modules/creativestudio/service";

export default async function StudioHome() {
  const s = await requireStudio();
  const key = buildDeps().secretsKey;
  const [costs, pricing] = await Promise.all([getCreditCosts(s.db, s.tenant.id, key), getPricing(s.db, s.tenant.id, key)]);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Studio home</h1>
      <p className="max-w-xl text-sm text-neutral-600">Pick a tool. Your pictures and the results are kept in <Link className="underline" href="/app/creativestudio/files">My Files</Link>.</p>
      <ul className="grid max-w-3xl gap-4 sm:grid-cols-2">
        {TOOLS.filter((t) => !t.creditAction || !pricing.off.includes(t.creditAction)).map((t) => (
          <li key={t.key} className="rounded-lg border border-neutral-200 bg-(--surface) p-4">
            <Link href={`/app/creativestudio/tools/${t.key}`} className="font-medium underline">{t.label}</Link>
            <p className="mt-1 text-sm text-neutral-600">{t.blurb}</p>
            <p className="mt-2 text-xs text-neutral-500">{t.creditAction ? `${costs[t.creditAction]} credits` : "Free"}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
