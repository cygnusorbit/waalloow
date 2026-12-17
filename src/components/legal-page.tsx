import { SiteShell } from "@/components/site-shell";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { getGeneralSettings } from "@/core/settings/platform-settings";
import { getLegalPage, LEGAL_TITLES, type LegalKind } from "@/core/site/legal-pages";
import { Icon } from "@/components/ui/icons";

type Section = { title: string; body: string[] };

const LEAD = /^([^.\n]{3,38})\.\s+([\s\S]+)$/;

/** A short line with no closing punctuation is a section title; the paragraphs after it belong to it. Nothing is hidden or dropped. */
function toSections(paragraphs: string[]): Section[] {
  const out: Section[] = [];
  for (const p of paragraphs) {
    const isTitle = p.length <= 80 && !p.includes("\n") && !/[.:;,]$/.test(p);
    const last = out[out.length - 1];
    const lead = isTitle ? null : LEAD.exec(p);
    if (isTitle) out.push({ title: p, body: [] });
    else if (lead) out.push({ title: lead[1] ?? "", body: [lead[2] ?? ""] });
    else if (last) last.body.push(p);
    else out.push({ title: "", body: [p] });
  }
  return out;
}

async function Body({ kind }: { kind: LegalKind }) {
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const g = await getGeneralSettings(db, tenant.id);
  const page = await getLegalPage(db, tenant.id, kind, { name: g.businessName || tenant.name, email: g.contactEmail });
  // The first line is the heading; the rest is plain text, so nothing the Master types can run as HTML.
  const [first = "", ...rest] = page.text.split("\n");
  const paragraphs = rest.join("\n").split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  return (
    <article>
      <header className="border-b border-line bg-primary/10 px-6 py-14 text-center">
        <h1 className="text-3xl/10 font-medium text-ink">{first.trim() || LEGAL_TITLES[kind]}</h1>
      </header>
      <div className="mx-auto max-w-3xl space-y-4 px-6 py-10">
        {toSections(paragraphs).map((s, i) => s.title ? (
          <details key={i} open className="group rounded-md bg-card shadow-card">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-6 py-4 text-[1.0625rem] font-medium text-ink [&::-webkit-details-marker]:hidden">
              {s.title}
              <Icon name="chevron" className="h-5 w-5 shrink-0 text-muted transition-transform group-open:rotate-90 motion-reduce:transition-none" />
            </summary>
            <div className="space-y-3 border-t border-line px-6 py-4 text-[0.9375rem] text-muted">
              {s.body.map((p, j) => <p key={j} className="whitespace-pre-line">{p}</p>)}
            </div>
          </details>
        ) : (
          <div key={i} className="space-y-3 rounded-md bg-card px-6 py-4 text-[0.9375rem] text-muted shadow-card">
            {s.body.map((b, j) => <p key={j} className="whitespace-pre-line">{b}</p>)}
          </div>
        ))}
        {page.custom ? null : <p className="text-xs text-muted">This is starter wording and has not been reviewed by a lawyer.</p>}
      </div>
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
