import { LegalDocument } from "@/components/page-parts";
import { SiteShell } from "@/components/site-shell";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { getGeneralSettings } from "@/core/settings/platform-settings";
import { getLegalPage, LEGAL_TITLES, type LegalKind } from "@/core/site/legal-pages";

async function Body({ kind }: { kind: LegalKind }) {
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const g = await getGeneralSettings(db, tenant.id);
  const page = await getLegalPage(db, tenant.id, kind, { name: g.businessName || tenant.name, email: g.contactEmail });
  // The text is plain text, so nothing the Master types can run as HTML.
  return <LegalDocument text={page.text} fallbackTitle={LEGAL_TITLES[kind]} starterNote={!page.custom} />;
}

/** A public legal page: Privacy policy, Terms or Cookie policy. A published builder page with the same address replaces it (see core/pages). */
export function LegalPage({ kind }: { kind: LegalKind }) {
  return (
    <SiteShell>
      <Body kind={kind} />
    </SiteShell>
  );
}
