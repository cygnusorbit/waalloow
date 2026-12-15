"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authClient } from "@/core/auth/client";
import { buttonClass, inputClass } from "./auth-form-styles";
import { ToggleSwitch } from "./toggle-switch";

export function LoginForm({ notice }: { notice?: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const form = new FormData(e.currentTarget);
    const { data, error: err } = await authClient.signIn.email({
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
      rememberMe: form.get("rememberMe") === "on",
    });
    setBusy(false);
    if (err) return setError("Email or password is not right.");
    if (data && "twoFactorRedirect" in data && data.twoFactorRedirect) return router.push("/login/2fa");
    router.push("/app");
    router.refresh();
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {notice ? <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">{notice}</p> : null}
      <label className="block text-sm font-medium text-neutral-800">
        Email
        <input name="email" type="email" required autoComplete="email" className={`${inputClass} mt-1`} />
      </label>
      <label className="block text-sm font-medium text-neutral-800">
        Password
        <input name="password" type="password" required autoComplete="current-password" className={`${inputClass} mt-1`} />
      </label>
      <ToggleSwitch name="rememberMe" label="Remember me" defaultChecked />
      {error ? <p role="alert" className="text-sm text-red-600">{error}</p> : null}
      <button type="submit" disabled={busy} className={buttonClass}>
        {busy ? "Signing in…" : "Sign in"}
      </button>
      <p className="text-sm text-neutral-600">New here? <Link href="/signup" className="underline">Create an account</Link></p>
    </form>
  );
}
