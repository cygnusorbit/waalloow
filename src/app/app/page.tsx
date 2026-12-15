import Link from "next/link";
import { requireCustomer } from "@/core/auth/request-context";
import { getBalance } from "@/core/payments/ledger";
import { listProjects } from "@/modules/backscreen/service";

const LABEL = { draft: "Draft", sample_ready: "Sample ready", awaiting_payment: "Awaiting payment", purchased: "Purchased" } as const;

type Step = { done: boolean; title: string; text: string; href: string; cta: string };

export default async function CustomerAppHome() {
  const { session, tenant, db } = await requireCustomer();
  const projects = await listProjects(db, tenant.id, session.user.id);
  const credits = await getBalance(db, tenant.id, session.user.id);
  const hasSample = projects.some((p) => p.status !== "draft");
  const hasPaid = projects.some((p) => p.status === "purchased");
  const first = projects.find((p) => p.status === "sample_ready" || p.status === "awaiting_payment") ?? projects[0];

  const steps: Step[] = [
    { done: projects.length > 0, title: "Describe your brand", text: "Add your name, colour and a style.", href: "/app/backscreen/create", cta: "Create backdrop" },
    { done: hasSample, title: "See your free sample", text: "A watermarked preview, ready in seconds.", href: first ? `/app/backscreen/${first.id}` : "/app/backscreen/create", cta: "Open sample" },
    { done: hasPaid, title: "Get the full-quality file", text: "Unlock the full-size backdrop to use on your calls.", href: first ? `/app/backscreen/${first.id}` : "/app/backscreen/create", cta: "Unlock" },
  ];
  const next = steps.find((s) => !s.done);
  const name = session.user.name?.trim() || session.user.email;

  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Welcome, {name}</h1>
        <p className="mt-1 text-sm text-neutral-600">
          {next ? `Next step: ${next.title.toLowerCase()}.` : "Everything is set up. Create another backdrop any time."}
        </p>
      </div>

      <ol className="grid gap-3 sm:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.title} className={`rounded-lg border p-4 ${s.done ? "border-green-300 bg-green-50" : s === next ? "border-neutral-900 bg-white" : "border-neutral-200 bg-white"}`}>
            <p className="text-xs font-medium uppercase tracking-wide text-neutral-500">{s.done ? "Done" : `Step ${i + 1}`}</p>
            <p className="mt-1 font-medium">{s.title}</p>
            <p className="mt-1 text-sm text-neutral-600">{s.text}</p>
            {!s.done ? <Link href={s.href} className="mt-3 inline-block text-sm font-medium underline">{s.cta}</Link> : null}
          </li>
        ))}
      </ol>

      <section aria-labelledby="recent" className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 id="recent" className="text-lg font-semibold">Your backdrops</h2>
          <Link href="/app/backscreen/create" className="text-sm underline">New backdrop</Link>
        </div>
        {projects.length === 0 ? (
          <p className="rounded-lg border border-dashed border-neutral-300 p-4 text-sm text-neutral-600">Nothing here yet. Create your first backdrop to see it here.</p>
        ) : (
          <ul className="divide-y divide-neutral-200 rounded-lg border border-neutral-200">
            {projects.slice(0, 5).map((p) => (
              <li key={p.id} className="flex items-center justify-between p-3 text-sm">
                <Link href={`/app/backscreen/${p.id}`} className="font-medium underline">{p.brandName}</Link>
                <span className="text-neutral-500">{LABEL[p.status]}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {credits > 0 ? <p className="text-sm text-neutral-600">You have {credits} credits.</p> : null}
    </div>
  );
}
