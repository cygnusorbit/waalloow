import Link from "next/link";
import { requireCustomer } from "@/core/auth/request-context";
import { getBalance } from "@/core/payments/ledger";
import { listProjects } from "@/modules/backscreen/service";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/page-header";
import { CardBody, CardHeader } from "@/components/ui/card";
import { Donut, ListRow, ProgressBar } from "@/components/ui/charts";

const LABEL = { draft: "Draft", sample_ready: "Sample ready", awaiting_payment: "Awaiting payment", purchased: "Purchased" } as const;

const TONE = { draft: "neutral", sample_ready: "info", awaiting_payment: "warning", purchased: "success" } as const;

type Step = { done: boolean; title: string; text: string; href: string; cta: string };

export default async function CustomerAppHome() {
  const { session, tenant, db } = await requireCustomer();
  const projects = await listProjects(db, tenant.id, session.user.id);
  const credits = await getBalance(db, tenant.id, session.user.id);
  const hasSample = projects.some((p) => p.status !== "draft");
  const hasPaid = projects.some((p) => p.status === "purchased");
  const first = projects.find((p) => p.status === "sample_ready" || p.status === "awaiting_payment") ?? projects[0];

  const steps: Step[] = [
    { done: projects.length > 0, title: "Describe your brand", text: "Add your name, colour and a style.", href: "/app/backscreen/create", cta: "Create backdrop" },
    { done: hasSample, title: "See your free sample", text: "A watermarked preview, ready in seconds.", href: first ? `/app/backscreen/${first.id}` : "/app/backscreen/create", cta: "Open sample" },
    { done: hasPaid, title: "Get the full-quality file", text: "Unlock the full-size backdrop to use on your calls.", href: first ? `/app/backscreen/${first.id}` : "/app/backscreen/create", cta: "Unlock" },
  ];
  const next = steps.find((s) => !s.done);
  const name = session.user.name?.trim() || session.user.email;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${name}`}
        description={next ? `Next step: ${next.title.toLowerCase()}.` : "Everything is set up. Create another backdrop any time."}
        actions={<ButtonLink href="/app/backscreen/create">New backdrop</ButtonLink>}
      />

      <ol className="grid gap-5 sm:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.title}>
            <Card className={`h-full p-5 ${s.done ? "ring-1 ring-success/50" : s === next ? "ring-2 ring-primary" : ""}`}>
              <div className="flex items-center gap-3">
                <span className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold ${s.done ? "bg-success/15 text-success-ink" : "bg-primary/10 text-primary"}`}>
                  {s.done ? <Icon name="check" /> : i + 1}
                </span>
                <p className="text-xs font-medium uppercase tracking-wide text-muted">{s.done ? "Done" : `Step ${i + 1}`}</p>
              </div>
              <p className="mt-3 font-medium text-ink">{s.title}</p>
              <p className="mt-1 text-sm text-muted">{s.text}</p>
              {!s.done ? <ButtonLink href={s.href} size="sm" className="mt-4">{s.cta}</ButtonLink> : null}
            </Card>
          </li>
        ))}
      </ol>

      <section aria-labelledby="recent">
        <Card>
          <h2 id="recent" className="px-5 pt-5 text-lg font-semibold text-ink">Your backdrops</h2>
          {projects.length === 0 ? (
            <p className="m-5 rounded-lg border border-dashed border-line p-4 text-sm text-muted">Nothing here yet. Create your first backdrop to see it here.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {projects.slice(0, 5).map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                  <Link href={`/app/backscreen/${p.id}`} className="font-medium text-ink hover:text-primary hover:underline">{p.brandName}</Link>
                  <Badge tone={TONE[p.status]}>{LABEL[p.status]}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      {projects.length > 0 ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader title="Backdrops by status" />
            <CardBody className="pt-0">
              <Donut
                title="Your backdrops by status"
                slices={(["draft", "sample_ready", "awaiting_payment", "purchased"] as const).map((k) => ({ label: LABEL[k], value: projects.filter((p) => p.status === k).length, tone: ({ draft: "info", sample_ready: "primary", awaiting_payment: "warning", purchased: "success" } as const)[k] }))}
                centre={<span className="text-xl font-medium text-ink">{projects.length}</span>}
              />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Your progress" />
            <CardBody className="pt-0">
              <ProgressBar label="Setup steps done" value={Math.round((steps.filter((s) => s.done).length / steps.length) * 100)} note={`${steps.filter((s) => s.done).length} of ${steps.length}`} />
              <ul className="mt-3 divide-y divide-line">
                <ListRow title="Credits" figure={credits} tone="warning" />
                <ListRow title="Backdrops" figure={projects.length} tone="primary" />
                <ListRow title="Purchased" figure={projects.filter((p) => p.status === "purchased").length} tone="success" />
              </ul>
            </CardBody>
          </Card>
        </div>
      ) : null}
      {credits > 0 && projects.length === 0 ? <p className="text-sm text-muted">You have {credits} credits.</p> : null}
    </div>
  );
}
