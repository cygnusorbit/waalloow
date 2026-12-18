import { BrandUploadForm, RedirectForm, SeoForm } from "@/components/site-forms";
import { requireStaffView } from "@/core/auth/require-staff";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { getBrandFlags } from "@/core/site/brand";
import { removeBrandAction, removeRedirectAction } from "@/core/site/actions";
import { listRedirects } from "@/core/site/redirects";
import { getSeo } from "@/core/site/seo";
import { buttonStyles } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { TableCard } from "@/components/ui/table-card";

const smallButton = buttonStyles("secondary", "sm");

export default async function SeoPage() {
  await requireStaffView("admin.seo");
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const [seo, brand, redirects] = await Promise.all([getSeo(db, tenant.id), getBrandFlags(db, tenant.id), listRedirects(db, tenant.id)]);
  return (
    <div className="space-y-6">
      <PageHeader title="SEO and redirects" />

      <Card>
        <CardHeader title="Search and sharing" subtitle="The sitemap is at /sitemap.xml and the crawler rules at /robots.txt. Switch the listing off while the site is still being tested." />
        <CardBody className="pt-0"><SeoForm values={seo} /></CardBody>
      </Card>

      <Card>
        <CardHeader title="Favicon and logo" subtitle="The favicon is the small picture in the browser tab (PNG, JPG, WebP or ICO, up to 100 KB). The logo replaces the business name in the site header (PNG, JPG or WebP, up to 500 KB)." />
        <CardBody className="space-y-6 pt-0">
          {(["favicon", "logo"] as const).map((kind) => (
            <div key={kind} className="space-y-2">
              {brand[kind] ? (
                <div className="flex items-center gap-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/brand/${kind}?v=${encodeURIComponent(brand[kind] ?? "")}`} alt={`Current ${kind}`} className="h-10 w-auto rounded border border-line bg-card p-1" />
                  <form action={removeBrandAction.bind(null, kind)}><button type="submit" className={smallButton}>Remove {kind}</button></form>
                </div>
              ) : null}
              <BrandUploadForm kind={kind} label={kind === "favicon" ? "Favicon" : "Logo"} accept={kind === "favicon" ? "image/png,image/jpeg,image/webp,image/x-icon,.ico" : "image/png,image/jpeg,image/webp"} />
            </div>
          ))}
        </CardBody>
      </Card>

      <TableCard
        title="Redirects"
        subtitle="Send an old address to a new one. Addresses the site already uses (such as /pricing) cannot be redirected."
        toolbar={<RedirectForm />}
      >
        {redirects.length === 0 ? <p className="px-6 py-5 text-[0.9375rem] text-muted">No redirects yet.</p> : (
          <table className="w-full text-start text-sm">
            <thead><tr><th>Old address</th><th>New address</th><th>Type</th><th /></tr></thead>
            <tbody>
              {redirects.map((r) => (
                <tr key={r.id}>
                  <td className="font-mono">{r.fromPath}</td><td className="font-mono break-all">{r.toUrl}</td><td>{r.permanent ? "Permanent" : "Temporary"}</td>
                  <td><form action={removeRedirectAction.bind(null, r.id)}><button type="submit" className={smallButton}>Remove</button></form></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </TableCard>
    </div>
  );
}
