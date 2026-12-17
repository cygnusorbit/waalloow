import Link from "next/link";
import { STYLE_LABELS } from "@/modules/backscreen/styles";
import { Card, CardBody } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";

export default function FreeBackgroundsPage() {
  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title="Free backgrounds" description={<>Plain rooms without a logo, free for you to use in Zoom, Teams or Meet. Want your own logo on the wall? <Link className="text-primary hover:underline" href="/app/backscreen/create">Create a backdrop</Link>.</>} />
      <ul className="grid gap-5 sm:grid-cols-2">
        {STYLE_LABELS.map((s) => (
          <li key={s.value}>
            <Card>
              <CardBody className="space-y-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/app/backscreen/demo?style=${s.value}`} alt={`${s.label} background`} className="w-full rounded-md border border-line" />
                <div className="flex items-center justify-between text-[0.9375rem]">
                  <span className="font-medium text-ink">{s.label}</span>
                  <a className="text-primary hover:underline" href={`/app/backscreen/demo?style=${s.value}&download=1`}>Download JPG (1920×1080)</a>
                </div>
              </CardBody>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
