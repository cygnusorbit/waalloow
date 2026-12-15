import { MagicLinkForm } from "@/components/magic-link-form";
import { OPTIN_TEXT } from "@/modules/backscreen/optin";

export const metadata = { title: "Create account · WaallooW" };

export default function SignUpPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 p-6">
      <h1 className="text-2xl font-semibold">Create your account</h1>
      <p className="text-sm text-neutral-600">Make a free sample of your branded video-call backdrop.</p>
      <MagicLinkForm mode="signup" optinText={OPTIN_TEXT} />
    </main>
  );
}
