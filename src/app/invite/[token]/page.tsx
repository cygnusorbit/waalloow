import Link from "next/link";
import { Suspense } from "react";
import { headers } from "next/headers";
import { acceptInviteAction } from "@/core/workspaces/actions";
import { getAuth } from "@/core/auth";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { lookupInvite } from "@/core/workspaces/invites";

export const metadata = { title: "Invite · WaallooW", robots: { index: false } };

async function Body({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ error?: string }> }) {
  const { token } = await params;
  const { error } = await searchParams;
  const { tenant } = await getRequestTenant();
  const inv = await lookupInvite(getDb(), tenant.id, token);
  const session = await getAuth().api.getSession({ headers: await headers() });
  const box = "mx-auto mt-16 max-w-md space-y-4 rounded-lg border border-neutral-200 p-6";
  if (!inv || inv.state !== "ok") {
    return (
      <main className={box}>
        <h1 className="text-xl font-semibold">Invite</h1>
        <p className="text-sm text-neutral-700">{!inv ? "This invite link is not valid." : inv.state === "used" ? "This invite was already used." : "This invite has expired. Ask for a new one."}</p>
        <Link href="/login" className="text-sm underline">Go to sign in</Link>
      </main>
    );
  }
  return (
    <main className={box}>
      <h1 className="text-xl font-semibold">Join {inv.workspaceName}</h1>
      <p className="text-sm text-neutral-700">You were invited as {inv.role}, for {inv.email}.</p>
      {error ? <p role="alert" className="text-sm text-red-600">{error}</p> : null}
      {session ? (
        <form action={acceptInviteAction.bind(null, token)}><button type="submit" className="rounded bg-(--accent) px-4 py-2 text-sm font-medium text-white">Accept invite</button></form>
      ) : (
        <p className="text-sm text-neutral-700"><Link href="/login" className="underline">Sign in</Link> with {inv.email}, then open this link again.</p>
      )}
    </main>
  );
}

export default function InvitePage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ error?: string }> }) {
  return (
    <Suspense fallback={null}>
      <Body params={params} searchParams={searchParams} />
    </Suspense>
  );
}
