import { Suspense } from "react";
import { StartWizard } from "@/components/start-wizard";

export const metadata = { title: "Make your Backdrop · WaallooW" };

/** The popup opens on top of an empty page, so a visitor who closes it goes back home. */
export default function StartPage() {
  return (
    <main className="min-h-screen">
      <Suspense>
        <StartWizard />
      </Suspense>
    </main>
  );
}
