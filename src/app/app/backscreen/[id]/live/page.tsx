import Link from "next/link";
import { notFound } from "next/navigation";
import { LivePreview } from "@/components/live-preview";
import { requireCustomer } from "@/core/auth/request-context";
import { BackscreenError, getOwnedProject, STYLES } from "@/modules/backscreen/service";

export default async function LivePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { session, tenant, db } = await requireCustomer();
  let project;
  try {
    project = await getOwnedProject(db, tenant.id, session.user.id, id);
  } catch (e) {
    if (e instanceof BackscreenError) notFound();
    throw e;
  }
  const mine = project.status === "purchased" ? "final" : "sample";
  const options = [
    { key: "mine", label: `My backdrop (${project.brandName})`, url: `/app/backscreen/${project.id}/file?kind=${mine}` },
    ...STYLES.map((s) => ({ key: s, label: `Demo: ${s.replace("-", " ")}`, url: `/app/backscreen/demo?style=${s}` })),
  ];
  return (
    <div className="max-w-3xl space-y-4">
      <Link href={`/app/backscreen/${project.id}`} className="text-sm underline">← Back to {project.brandName}</Link>
      <h1 className="text-2xl font-semibold">Live preview</h1>
      <p className="text-sm text-neutral-600">See yourself in front of your backdrop. Your camera stays in your browser; nothing is uploaded.</p>
      <LivePreview options={options} />
    </div>
  );
}
