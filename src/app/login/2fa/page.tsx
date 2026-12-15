import { TwoFactorForm } from "@/components/two-factor-form";

export const metadata = { title: "Two-factor · WaallooW" };

export default function TwoFactorPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 p-6">
      <h1 className="text-2xl font-semibold">Two-factor check</h1>
      <TwoFactorForm />
    </main>
  );
}
