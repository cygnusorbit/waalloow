import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonClass } from "@/components/auth-form-styles";
import { requireCustomer } from "@/core/auth/request-context";
import { buyBackdropAction, createLoopAction } from "@/modules/backscreen/actions";
import { buildDeps } from "@/modules/backscreen/deps";
import { hasLoop, LOOP_ACTION } from "@/modules/backscreen/loop";
import { getCreditCost } from "@/core/payments/credit-costs";
import { getBalance } from "@/core/payments/ledger";
import { BackscreenError, getOwnedProject, getSettings } from "@/modules/backscreen/service";
import { orders } from "@/core/db/schema";
import { scoped } from "@/core/db/scoped";
import { eq } from "drizzle-orm";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody } from "@/components/ui/card";
import { formatPrice } from "@/core/plans/price";
import { getMoneyFormat } from "@/core/settings/money-format";
import { ShareLinksPanel } from "@/components/share-links-panel";
import { listShareLinks } from "@/modules/backscreen/share";

export default async function ProjectPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ loop?: string; welcome?: string }> }) {
  const { id } = await params;
  const { loop: loopMessage, welcome } = await searchParams;
  const { session, tenant, origin, db } = await requireCustomer();
  let project;
  try {
    project = await getOwnedProject(db, tenant.id, session.user.id, id);
  } catch (e) {
    if (e instanceof BackscreenError) notFound();
    throw e;
  }
  const deps = buildDeps(origin);
  const settings = await getSettings(deps, tenant.id);
  const [order] = project.orderId ? await scoped(db, { tenantId: tenant.id }).select(orders, eq(orders.id, project.orderId)).limit(1) : [];
  const price = formatPrice(settings.price.amount, settings.price.currency, await getMoneyFormat(db, tenant.id));
  const loopMade = project.status === "purchased" ? await hasLoop(deps, tenant.id, project.id) : false;
  const credits = project.status === "purchased" ? await getBalance(db, tenant.id, session.user.id) : 0;
  const loopCost = await getCreditCost(db, tenant.id, deps.secretsKey, LOOP_ACTION);
  const makeLoop = createLoopAction.bind(null, project.id);
  const day = (d: Date) => d.toISOString().slice(0, 10);
  const shareLinks = (await listShareLinks(db, tenant.id, session.user.id, project.id)).map((l) => ({ id: l.id, created: day(l.createdAt), expires: l.expiresAt ? `${l.state === "expired" ? "ended" : "ends"} ${day(l.expiresAt)}` : "no end date", state: l.state }));
  const buy = buyBackdropAction.bind(null, project.id);

  return (
    <div className="space-y-6">
      {welcome === "1" && project.style === "library" ? (
        <div role="status" className="rounded-lg border border-green-300 bg-green-50 p-4 text-sm text-green-900">
          <p className="font-medium">Welcome, {session.user.name.trim().split(/\s+/)[0] || "there"}! Your email is confirmed.</p>
          <p className="mt-1">Your Backdrop for {project.brandName} is ready. Download the free sample below, or buy the full-quality file whenever you like.</p>
          <a href={`/app/backscreen/${project.id}/file?kind=sample&download=1`} className={`${buttonClass} mt-3 inline-block w-auto text-center`}>Download free sample</a>
        </div>
      ) : null}
      <PageHeader title={<>{project.brandName}</>} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
      <Card className="overflow-hidden">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/app/backscreen/${project.id}/file?kind=sample`} alt={`Sample backdrop for ${project.brandName}`} className="w-full" />
      </Card>
      <div className="space-y-6">
      <Card><CardBody className="space-y-4">
      <a href={`/app/backscreen/${project.id}/live`} className="inline-block text-sm underline">Try it live with your camera</a>

      {project.status === "purchased" ? (
        <div className="space-y-2">
          <a href={`/app/backscreen/${project.id}/file?kind=final`} className={`${buttonClass} inline-block w-auto text-center`}>Download full-quality backdrop (1920×1080 JPG)</a>
          <p className="text-sm text-neutral-600">Zoom shows your own video mirrored, so wall text looks backwards to you. Leave &ldquo;Mirror my video&rdquo; on and use this normal file. If you turn mirroring off, use the <a className="underline" href={`/app/backscreen/${project.id}/file?kind=final&mirror=1`}>mirror-corrected version</a>.</p>
        </div>
      ) : project.status === "awaiting_payment" ? (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm">
          <p className="font-medium">Waiting for your payment</p>
          <p className="mt-1 whitespace-pre-line">{settings.manualInstructions}</p>
          <p className="mt-1">Reference: <code>{order?.id ?? project.orderId}</code></p>
          <p className="mt-1 text-neutral-600">We will email you when it is confirmed.</p>
        </div>
      ) : (
        <form action={buy}>
          <button type="submit" className={`${buttonClass} w-auto`}>Buy full-quality backdrop · {price}</button>
        </form>
      )}
      </CardBody></Card>

      <ShareLinksPanel projectId={project.id} links={shareLinks} />

      {project.status === "purchased" ? (
        <section aria-labelledby="loop" className="space-y-2 rounded-lg border border-neutral-200 p-4">
          <h2 id="loop" className="font-semibold">Loop video</h2>
          {loopMade ? (
            <a href={`/app/backscreen/${project.id}/loop`} className="text-sm font-medium underline">Download loop video (MP4)</a>
          ) : deps.loop ? (
            <form action={makeLoop} className="space-y-2">
              <p className="text-sm text-neutral-600">A short looping version for apps that accept video backgrounds. Costs {loopCost} credits. You have {credits}.</p>
              <button type="submit" className={`${buttonClass} w-auto`}>Make my loop video</button>
            </form>
          ) : (
            <p className="text-sm text-neutral-600">Loop videos are coming soon.</p>
          )}
          {loopMessage ? <p role="alert" className="text-sm text-red-600">{loopMessage.slice(0, 200)}</p> : null}
        </section>
      ) : null}

      <Link href={`/app/backscreen/${project.id}/help`} className="inline-block text-sm underline">Help setting it up in Zoom, Teams or Meet</Link>
      </div>
      </div>
    </div>
  );
}
