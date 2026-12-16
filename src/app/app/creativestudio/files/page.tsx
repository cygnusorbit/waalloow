import Link from "next/link";
import { DeleteAssetButton, UploadForm } from "@/components/studio-forms";
import { formatDate, getLocale } from "@/core/settings/locale";
import { requireStudio } from "@/modules/creativestudio/guard";
import { listAssets } from "@/modules/creativestudio/service";
import { PageHeader } from "@/components/ui/page-header";

const FILTERS = [{ key: "all", label: "All" }, { key: "uploads", label: "Uploads" }, { key: "generated", label: "Generated" }] as const;

export default async function MyFiles({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { show } = await searchParams;
  const filter = FILTERS.find((f) => f.key === show)?.key ?? "all";
  const s = await requireStudio();
  const locale = await getLocale(s.db, s.tenant.id);
  const files = await listAssets(s.db, s.tenant.id, s.workspace.workspaceId, filter);
  return (
    <div className="space-y-6">
      <PageHeader title="My Files" />
      <nav aria-label="Filter" className="flex gap-4 text-sm">
        {FILTERS.map((f) => (
          <Link key={f.key} href={f.key === "all" ? "/app/creativestudio/files" : `/app/creativestudio/files?show=${f.key}`} aria-current={f.key === filter ? "page" : undefined} className={f.key === filter ? "font-semibold underline" : "underline"}>{f.label}</Link>
        ))}
      </nav>
      <UploadForm canEdit={s.canEdit} />
      {files.length === 0 ? (
        <p className="text-sm text-neutral-600">Nothing here yet. Upload a picture or use a tool from <Link className="underline" href="/app/creativestudio">Studio home</Link>.</p>
      ) : (
        <ul className="grid max-w-4xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {files.map((f) => (
            <li key={f.id} className="space-y-2 rounded-lg border border-neutral-200 bg-(--surface) p-3 text-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/app/creativestudio/file/${f.id}`} alt={f.name} className="h-32 w-full rounded bg-neutral-100 object-contain" />
              <p className="truncate font-medium" title={f.name}>{f.name}</p>
              <p className="text-xs text-neutral-500">{f.kind === "upload" ? "Upload" : "Generated"} · {formatDate(f.createdAt, locale)}</p>
              <div className="flex flex-wrap items-center gap-3">
                <a className="underline" href={`/app/creativestudio/file/${f.id}?download=1`}>Download</a>
                {f.mime !== "image/svg+xml" ? <Link className="underline" href={`/app/creativestudio/tools/upscale?asset=${f.id}`}>Use in a tool</Link> : null}
                {f.userId === s.session.user.id && s.canEdit ? <DeleteAssetButton id={f.id} /> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
