import Link from "next/link";
import { requireMaster } from "@/core/auth/require-master";
import { modules } from "@/registry";
import { PageHeader } from "@/components/ui/page-header";

export default async function ModuleSettingsPage() {
  await requireMaster();
  return (
    <div className="space-y-8">
      <PageHeader title="Module settings" description="Each module lists where its settings live. Turning a module on or off is on the Module registry page." />
      {modules.filter((m) => m.settingsTab).map((m) => (
        <section key={m.key} className="max-w-2xl space-y-2">
          <h2 className="text-lg font-semibold">{m.name}</h2>
          {m.settingsLinks?.length ? (
            <ul className="divide-y divide-neutral-100 text-sm">
              {m.settingsLinks.map((l) => <li key={l.href + l.label} className="py-2"><Link href={l.href} className="font-medium underline">{l.label}</Link><span className="block text-neutral-600">{l.note}</span></li>)}
            </ul>
          ) : <p className="text-sm text-neutral-600">No settings yet.</p>}
        </section>
      ))}
    </div>
  );
}
