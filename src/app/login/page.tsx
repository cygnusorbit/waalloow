import { Suspense } from "react";
import { LoginForm } from "@/components/login-form";
import { MagicLinkForm } from "@/components/magic-link-form";
import { AuthCover } from "@/components/auth-cover";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = { title: "Sign in · WaallooW" };

// searchParams is runtime data, so it is read inside Suspense and the rest of the page stays static.
async function LoginBody({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const notice = error === "not-allowed" ? "This account is not allowed in the admin area." : undefined;
  return <LoginForm notice={notice} />;
}

export default function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return (
    <AuthCover>
      <PageHeader title="Sign in" />
      <section aria-labelledby="link" className="space-y-3">
        <h2 id="link" className="text-sm font-medium">Customers: get a sign-in link by email</h2>
        <MagicLinkForm mode="login" />
      </section>
      <p className="text-center text-xs uppercase tracking-wide text-neutral-400">or use a password</p>
      <Suspense fallback={<LoginForm />}>
        <LoginBody searchParams={searchParams} />
      </Suspense>
    </AuthCover>
  );
}
