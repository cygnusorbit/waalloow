import Link from "next/link";
import { requireCustomer } from "@/core/auth/request-context";
import { listProjects } from "@/modules/backscreen/service";

const LABEL = { draft: "Draft", sample_ready: "Sample ready", awaiting_payment: "Awaiting payment", purchased: "Purchased" } as const;

export default async function MyBackdrops() {
  const { session, tenant, db } = await requireCustomer();
  const projects = await listProjects(db, tenant.id, session.user.id);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">My backdrops</h1>
      {projects.length === 0 ? (
        <p className="text-sm text-neutral-600">
          You have none yet. <Link className="underline" href="/app/backscreen/create">Create your first sample</Link>.
        </p>
      ) : (
        <ul className="divide-y divide-neutral-200 rounded-lg border border-neutral-200">
          {projects.map((p) => (
            <li key={p.id} className="flex items-center justify-between p-3 text-sm">
              <Link href={`/app/backscreen/${p.id}`} className="font-medium underline">{p.brandName}</Link>
              <span className="text-neutral-500">{LABEL[p.status]}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
