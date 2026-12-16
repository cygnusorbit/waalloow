"use client";

import { useEffect, useRef } from "react";
import { Icon } from "@/components/ui/icons";
import { ToggleSwitch } from "@/components/toggle-switch";
import { PRESET_COLOURS, type ShellPrefs } from "@/core/shell/prefs";
import type { UiLabels } from "@/core/site/ui-labels";

type Props = {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  prefs: ShellPrefs;
  /** What "Semi dark" shows while the person has not touched it (the theme's own side menu). */
  semiDarkDefault: boolean;
  labels: UiLabels;
  onChange: (patch: Partial<ShellPrefs>) => void;
  onReset: () => void;
};

const SECTION = "flex items-center gap-3 text-[0.8125rem] uppercase tracking-[0.2px] text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line";
const LEGEND = "mb-2 text-[0.9375rem] font-medium text-ink";

function Choice<T extends string>({ legend, name, value, options, onPick }: { legend: string; name: string; value: T; options: { value: T; label: string }[]; onPick: (v: T) => void }) {
  return (
    <fieldset>
      <legend className={LEGEND}>{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.value} className="cursor-pointer">
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onPick(o.value)} className="peer sr-only" />
            <span className="block rounded-md border border-line px-3.5 py-1.5 text-[0.9375rem] text-muted peer-checked:border-primary peer-checked:bg-primary/10 peer-checked:text-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary">
              {o.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** The round settings button at the page edge and the side panel it opens. Every change shows at once and is kept in a cookie. */
export function ShellCustomizer({ open, onOpen, onClose, prefs, semiDarkDefault, labels, onChange, onReset }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const openRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (open) closeRef.current?.focus();
    else if (wasOpen.current) openRef.current?.focus();
    wasOpen.current = open;
  }, [open]);

  const dark = prefs.mode === "dark";
  const semi = dark ? true : (prefs.semiDark ?? semiDarkDefault);

  return (
    <>
      <button
        ref={openRef}
        type="button"
        aria-label={labels.customizerOpen}
        aria-expanded={open}
        onClick={onOpen}
        className="fixed end-0 top-[40%] z-30 rounded-s-md bg-primary p-2.5 text-primary-fg shadow-float focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <Icon name="settings" className="h-5.5 w-5.5" />
      </button>

      <aside
        role="dialog"
        aria-label={labels.customizerTitle}
        className={`fixed inset-y-0 end-0 z-50 flex w-full max-w-[25rem] flex-col bg-card text-muted shadow-float transition-[transform,visibility] duration-200 motion-reduce:transition-none ${
          open ? "visible translate-x-0" : "invisible ltr:translate-x-full rtl:-translate-x-full"
        }`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-6 py-4">
          <div className="min-w-0">
            <h2 className="text-lg/7 font-medium text-ink">{labels.customizerTitle}</h2>
            <p className="text-[0.9375rem]">{labels.customizerSubtitle}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button type="button" onClick={onReset} className="rounded-md px-2.5 py-1.5 text-[0.8125rem] font-medium text-primary hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-primary">
              {labels.customizerReset}
            </button>
            <button ref={closeRef} type="button" aria-label={labels.customizerClose} onClick={onClose} className="rounded-md p-1.5 text-ink hover:bg-shell focus-visible:outline-2 focus-visible:outline-primary">
              <Icon name="close" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          <h3 className={SECTION}>{labels.sectionTheming}</h3>

          <fieldset>
            <legend className={LEGEND}>{labels.primaryColour}</legend>
            <div className="flex flex-wrap items-center gap-2">
              {PRESET_COLOURS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={c}
                  aria-pressed={prefs.primary === c}
                  onClick={() => onChange({ primary: c })}
                  style={{ backgroundColor: c }}
                  className="h-9.5 w-9.5 rounded-md ring-offset-2 ring-offset-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary aria-pressed:ring-2 aria-pressed:ring-ink"
                />
              ))}
              <label className="flex items-center gap-2 text-[0.8125rem]">
                <span className="sr-only">{labels.customColour}</span>
                <input
                  type="color"
                  aria-label={labels.customColour}
                  value={prefs.primary ?? "#7367f0"}
                  onChange={(e) => onChange({ primary: e.target.value })}
                  className="h-9.5 w-14 cursor-pointer rounded-md border border-line bg-transparent p-1"
                />
              </label>
            </div>
          </fieldset>

          <Choice
            legend={labels.themeMode}
            name="cz-mode"
            value={prefs.mode}
            onPick={(v) => onChange({ mode: v })}
            options={[
              { value: "light", label: labels.modeLight },
              { value: "dark", label: labels.modeDark },
              { value: "system", label: labels.modeSystem },
            ]}
          />
          <Choice
            legend={labels.skins}
            name="cz-skin"
            value={prefs.skin}
            onPick={(v) => onChange({ skin: v })}
            options={[
              { value: "default", label: labels.skinDefault },
              { value: "bordered", label: labels.skinBordered },
            ]}
          />
          <ToggleSwitch label={labels.semiDark} checked={semi} disabled={dark} onChange={(e) => onChange({ semiDark: e.target.checked })} />

          <h3 className={SECTION}>{labels.sectionLayout}</h3>

          <Choice
            legend={labels.menuSetting}
            name="cz-menu"
            value={prefs.menu}
            onPick={(v) => onChange({ menu: v })}
            options={[
              { value: "expanded", label: labels.menuExpanded },
              { value: "collapsed", label: labels.menuCollapsed },
            ]}
          />
          <Choice
            legend={labels.navbarType}
            name="cz-navbar"
            value={prefs.navbar}
            onPick={(v) => onChange({ navbar: v })}
            options={[
              { value: "sticky", label: labels.navbarSticky },
              { value: "static", label: labels.navbarStatic },
              { value: "hidden", label: labels.navbarHidden },
            ]}
          />
          <Choice
            legend={labels.contentSetting}
            name="cz-content"
            value={prefs.content}
            onPick={(v) => onChange({ content: v })}
            options={[
              { value: "compact", label: labels.contentCompact },
              { value: "wide", label: labels.contentWide },
            ]}
          />
          <Choice
            legend={labels.direction}
            name="cz-dir"
            value={prefs.dir}
            onPick={(v) => onChange({ dir: v })}
            options={[
              { value: "ltr", label: labels.dirLtr },
              { value: "rtl", label: labels.dirRtl },
            ]}
          />
        </div>
      </aside>
    </>
  );
}
