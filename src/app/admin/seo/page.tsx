import { BrandUploadForm, RedirectForm, SeoForm } from "@/components/site-forms";
import { requireStaff } from "@/core/auth/require-staff";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { getBrandFlags } from "@/core/site/brand";
import { removeBrandAction, removeRedirectAction } from "@/core/site/actions";
import { listRedirects } from "@/core/site/redirects";
import { getSeo } from "@/core/site/seo";
import { PageHeader } from "@/components/ui/page-header";

export default async function SeoPage() {
  await requireStaff("content");
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const [seo, brand, redirects] = await Promise.all([getSeo(db, tenant.id), getBrandFlags(db, tenant.id), listRedirects(db, tenant.id)]);
  const h2 = "text-lg font-semibold";
  return (
    <div className="space-y-10">
      <PageHeader title="SEO and redirects" />

      <section className="space-y-3">
        <h2 className={h2}>Search and sharing</h2>
        <p className="max-w-xl text-sm text-neutral-600">The sitemap is at /sitemap.xml and the crawler rules at /robots.txt. Switch the listing off while the site is still being tested.</p>
        <SeoForm values={seo} />
      </section>

      <section className="space-y-3">
        <h2 className={h2}>Favicon and logo</h2>
        <p className="max-w-xl text-sm text-neutral-600">The favicon is the small picture in the browser tab (PNG, JPG, WebP or ICO, up to 100 KB). The logo replaces the business name in the site header (PNG, JPG or WebP, up to 500 KB).</p>
        <div className="space-y-6">
          {(["favicon", "logo"] as const).map((kind) => (
            <div key={kind} className="space-y-2">
              {brand[kind] ? (
                <div className="flex items-center gap-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/brand/${kind}?v=${encodeURIComponent(brand[kind] ?? "")}`} alt={`Current ${kind}`} className="h-10 w-auto rounded border border-neutral-200 bg-white p-1" />
                  <form action={removeBrandAction.bind(null, kind)}><button type="submit" className="rounded border border-neutral-300 px-2 py-1 text-sm hover:bg-neutral-100">Remove {kind}</button></form>
                </div>
              ) : null}
              <BrandUploadForm kind={kind} label={kind === "favicon" ? "Favicon" : "Logo"} accept={kind === "favicon" ? "image/png,image/jpeg,image/webp,image/x-icon,.ico" : "image/png,image/jpeg,image/webp"} />
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className={h2}>Redirects</h2>
        <p className="max-w-xl text-sm text-neutral-600">Send an old address to a new one. Addresses the site already uses (such as /pricing) cannot be redirected.</p>
        <RedirectForm />
        {redirects.length === 0 ? <p className="text-sm text-neutral-600">No redirects yet.</p> : (
          <table className="w-full text-start text-sm">
            <thead><tr className="border-b border-neutral-200 text-neutral-500"><th className="py-2 pe-4 font-medium">Old address</th><th className="py-2 pe-4 font-medium">New address</th><th className="py-2 pe-4 font-medium">Type</th><th className="py-2 font-medium" /></tr></thead>
            <tbody>
              {redirects.map((r) => (
                <tr key={r.id} className="border-b border-neutral-100">
                  <td className="py-2 pe-4 font-mono">{r.fromPath}</td><td className="py-2 pe-4 font-mono break-all">{r.toUrl}</td><td className="py-2 pe-4">{r.permanent ? "Permanent" : "Temporary"}</td>
                  <td className="py-2"><form action={removeRedirectAction.bind(null, r.id)}><button type="submit" className="rounded border border-neutral-300 px-2 py-1 hover:bg-neutral-100">Remove</button></form></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
