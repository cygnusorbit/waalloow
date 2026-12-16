"use client";
import { useActionState } from "react";
import { saveThemeAction, type ThemeState } from "@/core/themes/actions";
import { THEMES, type ThemeChoice } from "@/core/themes/themes";
import { buttonClass } from "./auth-form-styles";
import { ToggleSwitch } from "./toggle-switch";

export function ThemeForm({ current }: { current: ThemeChoice }) {
  const [state, action, pending] = useActionState<ThemeState, FormData>(saveThemeAction, undefined);
  return (
    <form action={action} className="max-w-3xl space-y-5">
      <fieldset className="grid gap-3 sm:grid-cols-3">
        <legend className="mb-2 text-sm font-medium">Theme</legend>
        {THEMES.map((t) => (
          <label key={t.key} className="cursor-pointer rounded-lg border border-neutral-200 p-3 has-[:checked]:border-neutral-900 has-[:checked]:ring-1 has-[:checked]:ring-neutral-900">
            <input type="radio" name="theme" value={t.key} defaultChecked={t.key === current.key} className="sr-only" />
            <div className="flex h-20 overflow-hidden border border-neutral-200" style={{ background: t.shellBg, borderRadius: t.radius }}>
              <div className="w-1/4 p-1.5" style={{ background: t.sidebar }}>
                <div className="h-2" style={{ background: t.accent, borderRadius: t.radius }} />
              </div>
              <div className="flex-1 p-1.5">
                <div className="h-full bg-card" style={{ borderRadius: t.radius }} />
              </div>
            </div>
            <p className="mt-2 text-sm font-medium">{t.name}</p>
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <ToggleSwitch name="useCustom" defaultChecked={Boolean(current.accent)} label="Use my own accent colour" />
        <input type="color" name="accent" defaultValue={current.accent ?? "#336699"} aria-label="Accent colour" className="h-9 w-14" />
      </div>
      {state?.error ? <p role="alert" className="text-sm text-red-600">{state.error}</p> : null}
      {state?.saved ? <p className="text-sm text-green-700">Saved. Customers see it on their next page load.</p> : null}
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Save theme</button>
    </form>
  );
}
