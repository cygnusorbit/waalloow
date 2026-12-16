import { LegalPagesForm } from "@/components/site-forms";
import { requireStaff } from "@/core/auth/require-staff";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { getGeneralSettings } from "@/core/settings/platform-settings";
import { getLegalPage, LEGAL_KINDS, LEGAL_TITLES } from "@/core/site/legal-pages";

export default async function LegalPagesAdmin() {
  await requireStaff("content");
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const g = await getGeneralSettings(db, tenant.id);
  const who = { name: g.businessName || tenant.name, email: g.contactEmail };
  const pages = await Promise.all(LEGAL_KINDS.map(async (kind) => ({ kind, title: LEGAL_TITLES[kind], ...(await getLegalPage(db, tenant.id, kind, who)) })));
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Legal pages</h1>
      <p className="max-w-xl text-sm text-neutral-600">These pages are public at /privacy, /terms, /cookies and /generated-content-terms and are linked in the site footer. Until you write your own, the starter wording is shown.</p>
      <LegalPagesForm pages={pages} />
    </div>
  );
}
