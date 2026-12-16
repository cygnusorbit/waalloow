import Link from "next/link";
import { notFound } from "next/navigation";
import { ToolForm } from "@/components/studio-forms";
import { getCreditCosts } from "@/core/payments/credit-costs";
import { getPricing } from "@/core/payments/pricing";
import { hasAcceptedTerms, hasHeadshotConsent } from "@/core/moderation/moderation";
import { getBalance } from "@/core/payments/ledger";
import { buildDeps } from "@/modules/creativestudio/deps";
import { requireStudio } from "@/modules/creativestudio/guard";
import { findTool, getAsset, listAssets, StudioError, TOOLS } from "@/modules/creativestudio/service";

export default async function ToolPage({ params, searchParams }: { params: Promise<{ tool: string }>; searchParams: Promise<{ result?: string; asset?: string }> }) {
  const { tool: key } = await params;
  const q = await searchParams;
  const tool = findTool(key);
  if (!tool) notFound();
  const s = await requireStudio();
  const deps = buildDeps();
  const [costs, pricing] = await Promise.all([getCreditCosts(s.db, s.tenant.id, deps.secretsKey), getPricing(s.db, s.tenant.id, deps.secretsKey)]);
  if (tool.creditAction && pricing.off.includes(tool.creditAction)) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">{tool.label}</h1>
        <p className="max-w-xl text-sm text-neutral-600">{tool.label} is switched off for now. <Link className="underline" href="/app/creativestudio">Back to Studio home</Link></p>
      </div>
    );
  }
  const assets = (await listAssets(s.db, s.tenant.id, s.workspace.workspaceId)).filter((a) => a.mime !== "image/svg+xml");
  const result = q.result ? await getAsset(s.db, s.tenant.id, s.workspaceIds, q.result).catch((e) => (e instanceof StudioError ? null : Promise.reject(e))) : null;
  const balance = await getBalance(s.db, s.tenant.id, s.session.user.id);
  const cost = tool.creditAction ? costs[tool.creditAction] : 0;
  const verb = tool.label;
  const termsAccepted = tool.key === "logo-designer" ? await hasAcceptedTerms(s.db, s.tenant.id, s.session.user.id) : tool.key === "headshots" ? await hasHeadshotConsent(s.db, s.tenant.id, s.session.user.id) : true;
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">{tool.label}</h1>
      <p className="max-w-xl text-sm text-neutral-600">{tool.blurb} {cost > 0 ? `It costs ${cost} credits and you have ${balance}.` : ""}</p>
      {result ? (
        <section className="max-w-xl space-y-3" aria-label="Result">
          <h2 className="font-medium">Result</h2>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/app/creativestudio/file/${result.id}`} alt={result.name} className="max-h-96 rounded-lg border border-neutral-200 bg-neutral-100" />
          <p className="text-sm text-neutral-600">{result.name}{result.width && result.height ? `, ${result.width} x ${result.height} pixels` : ""}. Saved in My Files.</p>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <a className="underline" href={`/app/creativestudio/file/${result.id}?download=1`}>Download</a>
            {result.mime !== "image/svg+xml" ? TOOLS.filter((t) => t.key !== tool.key && t.needsPicture && !(t.creditAction && pricing.off.includes(t.creditAction))).map((t) => <Link key={t.key} className="underline" href={`/app/creativestudio/tools/${t.key}?asset=${result.id}`}>Next: {t.label}</Link>) : null}
          </div>
        </section>
      ) : null}
      <ToolForm tool={tool.key} verb={verb} assets={assets.map((a) => ({ id: a.id, name: a.name }))} assetId={tool.key === "design-poster" ? q.asset : (q.asset ?? result?.id)} canEdit={s.canEdit} needsPicture={tool.needsPicture} optionalPicture={Boolean(tool.optionalPicture)} termsAccepted={termsAccepted} />
    </div>
  );
}
