import Link from "next/link";
import { Suspense } from "react";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { openShareLink } from "@/modules/backscreen/share";

export const metadata = { title: "Shared backdrop · WaallooW", robots: { index: false, follow: false } };
async function Body({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { tenant } = await getRequestTenant();
  const link = await openShareLink(getDb(), tenant.id, token);
  const box = "mx-auto mt-16 max-w-3xl space-y-4 px-4";
  if (!link) {
    return (
      <main className={box}>
        <h1 className="text-xl font-semibold">Shared backdrop</h1>
        <p className="text-sm text-neutral-700">This link is not valid. It may have expired or been turned off. Ask the person who sent it for a new one.</p>
        <Link href="/" className="text-sm underline">Go to the home page</Link>
      </main>
    );
  }
  return (
    <main className={box}>
      <h1 className="text-xl font-semibold">{link.brandName}</h1>
      <div className="overflow-hidden rounded-lg border border-neutral-200">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/share/${token}/file`} alt={`Sample backdrop for ${link.brandName}`} className="w-full" />
      </div>
      <p className="text-sm text-neutral-700">This is a free sample with a watermark.</p>
      <Link href="/start" className="text-sm underline">Make your own backdrop</Link>
    </main>
  );
}

export default function SharePage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={null}>
      <Body params={params} />
    </Suspense>
  );
}
