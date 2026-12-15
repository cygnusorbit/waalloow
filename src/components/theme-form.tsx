"use client";
import { useActionState } from "react";
import { saveThemeAction, type ThemeState } from "@/core/themes/actions";
import { THEMES, type ThemeChoice } from "@/core/themes/themes";
import { buttonClass } from "./auth-form-styles";

export function ThemeForm({ current }: { current: ThemeChoice }) {
  const [state, action, pending] = useActionState<ThemeState, FormData>(saveThemeAction, undefined);
  return (
    <form action={action} className="max-w-3xl space-y-5">
      <fieldset className="grid gap-3 sm:grid-cols-3">
        <legend className="mb-2 text-sm font-medium">Theme</legend>
        {THEMES.map((t) => (
          <label key={t.key} className="cursor-pointer rounded-lg border border-neutral-200 p-3 has-[:checked]:border-neutral-900 has-[:checked]:ring-1 has-[:checked]:ring-neutral-900">
            <input type="radio" name="theme" value={t.key} defaultChecked={t.key === current.key} className="sr-only" />
            <div className="h-16 overflow-hidden border border-neutral-200" style={{ background: t.surface, borderRadius: t.radius }}>
              <div className="m-2 h-5 w-16" style={{ background: t.accent, borderRadius: t.radius }} />
            </div>
            <p className="mt-2 text-sm font-medium">{t.name}</p>
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" name="useCustom" defaultChecked={Boolean(current.accent)} /> Use my own accent colour</label>
        <input type="color" name="accent" defaultValue={current.accent ?? "#336699"} aria-label="Accent colour" className="h-9 w-14" />
      </div>
      {state?.error ? <p role="alert" className="text-sm text-red-600">{state.error}</p> : null}
      {state?.saved ? <p className="text-sm text-green-700">Saved. Customers see it on their next page load.</p> : null}
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Save theme</button>
    </form>
  );
}
