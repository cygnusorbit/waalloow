"use client";
import { useActionState, useState } from "react";
import { saveThemeAction, type ThemeState } from "@/core/themes/actions";
import { THEMES, themeVars, type ThemeChoice } from "@/core/themes/themes";
import { Badge } from "./ui/badge";
import { FormCard, FormMessage } from "./ui/form-card";
import { ToggleSwitch } from "./toggle-switch";

/** A small copy of the shell (side menu, top bar, card, button, switch) dressed with the chosen look, so the choice can be seen before it is applied. */
function Preview({ choice }: { choice: ThemeChoice }) {
  return (
    <div aria-label="Preview" className="flex h-56 overflow-hidden border border-line" style={{ ...themeVars(choice), background: "var(--shell-bg)", borderRadius: "var(--radius)" }}>
      <div className="w-1/4 space-y-2 p-3" style={{ background: "var(--sidebar-bg)" }}>
        <div className="h-3 w-2/3" style={{ background: "var(--sidebar-strong)", borderRadius: "var(--radius)" }} />
        <div className="h-6" style={{ background: "var(--sidebar-active)", borderRadius: "var(--radius)" }} />
        <div className="h-3 w-3/4" style={{ background: "var(--sidebar-muted)", borderRadius: "var(--radius)" }} />
        <div className="h-3 w-1/2" style={{ background: "var(--sidebar-muted)", borderRadius: "var(--radius)" }} />
      </div>
      <div className="flex-1 space-y-3 p-3">
        <div className="h-6 bg-card" style={{ borderRadius: "var(--radius)" }} />
        <div className="space-y-3 bg-card p-3" style={{ borderRadius: "var(--radius)" }}>
          <div className="h-3 w-1/3" style={{ background: "var(--line-strong)", borderRadius: "var(--radius)" }} />
          <div className="h-3 w-2/3" style={{ background: "var(--line)", borderRadius: "var(--radius)" }} />
          <div className="flex items-center gap-3">
            <span className="inline-flex h-8 items-center px-4 text-[0.8125rem] font-medium" style={{ background: "var(--accent)", color: "var(--accent-fg)", borderRadius: "var(--radius)" }}>Button</span>
            <span className="relative inline-flex h-5 w-9 rounded-full" style={{ background: "var(--accent)" }}>
              <span className="absolute end-0.5 top-0.5 h-4 w-4 rounded-full bg-card" />
            </span>
            <span className="text-[0.8125rem] font-medium" style={{ color: "var(--accent)" }}>Link</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ThemeForm({ current }: { current: ThemeChoice }) {
  const [state, action, pending] = useActionState<ThemeState, FormData>(saveThemeAction, undefined);
  const [key, setKey] = useState(current.key);
  const [useCustom, setUseCustom] = useState(Boolean(current.accent));
  const [accent, setAccent] = useState(current.accent ?? "#336699");
  const messages = (
    <>
      {state?.error ? <FormMessage kind="error">{state.error}</FormMessage> : null}
      {state?.saved ? <FormMessage kind="saved">Applied. The admin and the customer app use it on the next page load.</FormMessage> : null}
    </>
  );
  return (
    <form action={action}>
      <FormCard title="Choose a theme" subtitle="The preview below shows your choice before you apply it." button="Apply theme" pending={pending} messages={messages}>
        <fieldset className="grid gap-3 sm:grid-cols-3 md:col-span-2">
          <legend className="mb-2 text-[0.8125rem] text-ink">Theme</legend>
          {THEMES.map((t) => (
            <label key={t.key} className="cursor-pointer rounded-md border border-line p-3 has-[:checked]:border-primary has-[:checked]:ring-1 has-[:checked]:ring-primary">
              <input type="radio" name="theme" value={t.key} checked={t.key === key} onChange={() => setKey(t.key)} className="sr-only" />
              <div className="flex h-20 overflow-hidden border border-line" style={{ background: t.shellBg, borderRadius: t.radius }}>
                <div className="w-1/4 p-1.5" style={{ background: t.sidebar }}>
                  <div className="h-2" style={{ background: t.accent, borderRadius: t.radius }} />
                </div>
                <div className="flex-1 p-1.5">
                  <div className="h-full bg-card" style={{ borderRadius: t.radius }} />
                </div>
              </div>
              <p className="mt-2 flex items-center justify-between gap-2 text-[0.9375rem] text-ink">
                {t.name}
                {t.key === current.key ? <Badge tone="success">Active</Badge> : null}
              </p>
            </label>
          ))}
        </fieldset>
        <div className="flex flex-wrap items-center gap-3 md:col-span-2">
          <ToggleSwitch name="useCustom" checked={useCustom} onChange={(e) => setUseCustom(e.target.checked)} label="Use my own accent colour" />
          <input type="color" name="accent" value={accent} onChange={(e) => { setAccent(e.target.value); setUseCustom(true); }} aria-label="Accent colour" className="h-9 w-14" />
        </div>
        <div className="md:col-span-2">
          <p className="mb-2 text-[0.8125rem] text-ink">Preview</p>
          <Preview choice={{ key, accent: useCustom ? accent : undefined }} />
        </div>
      </FormCard>
    </form>
  );
}
