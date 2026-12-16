import Link from "next/link";
import { notFound } from "next/navigation";
import { AssistantForm } from "@/components/assistant-form";
import { requireCustomer } from "@/core/auth/request-context";
import { CALL_APPS } from "@/modules/backscreen/guide";
import { BackscreenError, getOwnedProject } from "@/modules/backscreen/service";
import { PageHeader } from "@/components/ui/page-header";

export default async function HelpPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { session, tenant, db } = await requireCustomer();
  let project;
  try {
    project = await getOwnedProject(db, tenant.id, session.user.id, id);
  } catch (e) {
    if (e instanceof BackscreenError) notFound();
    throw e;
  }
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <PageHeader title={<>Set up {project.brandName}</>} />
        <Link href={`/app/backscreen/${project.id}`} className="text-sm underline">Back to your backdrop</Link>
      </div>
      {CALL_APPS.map((a) => (
        <section key={a.key} aria-labelledby={`h-${a.key}`} className="space-y-2">
          <h2 id={`h-${a.key}`} className="text-lg font-semibold">{a.name}</h2>
          <ol className="list-decimal space-y-1 ps-5 text-sm text-neutral-800">{a.steps.map((s) => <li key={s}>{s}</li>)}</ol>
          <p className="text-sm text-neutral-600">{a.loopNote}</p>
        </section>
      ))}
      <section aria-labelledby="ask" className="space-y-2">
        <h2 id="ask" className="text-lg font-semibold">Still stuck? Ask</h2>
        <AssistantForm projectId={project.id} apps={CALL_APPS.map((a) => ({ key: a.key, name: a.name }))} />
      </section>
    </div>
  );
}
