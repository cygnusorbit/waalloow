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
  // The first line is the heading; the rest is plain text, so nothing the Master types can run as HTML.
  const [first = "", ...rest] = page.text.split("\n");
  const paragraphs = rest.join("\n").split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  return (
    <article className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-3xl font-semibold">{first.trim() || LEGAL_TITLES[kind]}</h1>
      <div className="mt-6 space-y-4 text-neutral-800">
        {paragraphs.map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}
      </div>
      {page.custom ? null : <p className="mt-10 text-xs text-neutral-500">This is starter wording and has not been reviewed by a lawyer.</p>}
    </article>
  );
}

/** A public legal page: Privacy policy, Terms or Cookie policy. */
export function LegalPage({ kind }: { kind: LegalKind }) {
  return (
    <SiteShell>
      <Body kind={kind} />
    </SiteShell>
  );
}
