"use client";
import { useState, type FormEvent } from "react";
import { authClient } from "@/core/auth/client";
import { buttonClass, inputClass } from "./auth-form-styles";

type Setup = { totpURI: string; backupCodes: string[] };

export function EnableTwoFactor({ enabled }: { enabled: boolean }) {
  const [setup, setSetup] = useState<Setup | null>(null);
  const [done, setDone] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const start = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const password = String(new FormData(e.currentTarget).get("password") ?? "");
    const { data, error: err } = await authClient.twoFactor.enable({ password });
    setBusy(false);
    if (err || !data || data.method !== "totp") return setError("Password is not right.");
    setSetup({ totpURI: data.totpURI, backupCodes: data.backupCodes });
  };

  const confirm = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const code = String(new FormData(e.currentTarget).get("code") ?? "").trim();
    const { error: err } = await authClient.twoFactor.verifyTotp({ code });
    setBusy(false);
    if (err) return setError("That code is not right.");
    setDone(true);
    setSetup(null);
  };

  if (done) return <p className="rounded-md bg-green-50 p-3 text-sm text-green-900">Two-factor sign-in is on for this account.</p>;

  if (!setup) {
    return (
      <form onSubmit={start} className="max-w-sm space-y-3">
        <label className="block text-sm font-medium">
          Confirm your password to begin
          <input name="password" type="password" required autoComplete="current-password" className={`${inputClass} mt-1`} />
        </label>
        {error ? <p role="alert" className="text-sm text-red-600">{error}</p> : null}
        <button type="submit" disabled={busy} className={buttonClass}>Set up two-factor</button>
      </form>
    );
  }

  return (
    <div className="max-w-xl space-y-4">
      <p className="text-sm">Add this account to your authenticator app by pasting this setup link (or key) into it:</p>
      <textarea readOnly value={setup.totpURI} rows={3} className={`${inputClass} font-mono text-xs`} />
      <div>
        <p className="text-sm font-medium">Backup codes (store them somewhere safe; each works once)</p>
        <ul className="mt-1 grid grid-cols-2 gap-1 font-mono text-xs">
          {setup.backupCodes.map((c) => <li key={c}>{c}</li>)}
        </ul>
      </div>
      <form onSubmit={confirm} className="max-w-sm space-y-3">
        <label className="block text-sm font-medium">
          Enter the 6-digit code to finish
          <input name="code" inputMode="numeric" required className={`${inputClass} mt-1`} />
        </label>
        {error ? <p role="alert" className="text-sm text-red-600">{error}</p> : null}
        <button type="submit" disabled={busy} className={buttonClass}>Turn on</button>
      </form>
    </div>
  );
}
