import { Suspense } from "react";
import { UnsubscribeForm } from "@/components/unsubscribe-form";

async function Body({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  return <UnsubscribeForm token={t ?? ""} />;
}

export const metadata = { title: "Unsubscribe" };

export default function UnsubscribePage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 p-6">
      <Suspense fallback={null}>
        <Body searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
