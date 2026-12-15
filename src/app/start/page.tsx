import { Suspense } from "react";
import { StartWizard } from "@/components/start-wizard";

export const metadata = { title: "Make your backdrop · WaallooW" };

export default function StartPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 p-6">
      <h1 className="text-2xl font-semibold">Make your free sample</h1>
      <Suspense>
        <StartWizard />
      </Suspense>
    </main>
  );
}
