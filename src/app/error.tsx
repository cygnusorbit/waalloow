"use client";
import Link from "next/link";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="mx-auto max-w-xl px-6 py-24 text-center">
      <h1 className="text-3xl font-semibold">Something went wrong</h1>
      <p className="mt-3 text-neutral-600">It is on our side, and it has been noted. Please try again in a moment.</p>
      <p className="mt-6 flex justify-center gap-6">
        <button type="button" onClick={() => reset()} className="underline">Try again</button>
        <Link href="/" className="underline">Go to the home page</Link>
      </p>
    </section>
  );
}
