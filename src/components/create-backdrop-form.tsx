"use client";
import { useActionState, useState, useTransition } from "react";
import { createBackdropAction, scanSiteAction, type FormState, type ScanState } from "@/modules/backscreen/actions";
import { STYLE_LABELS as STYLES } from "@/modules/backscreen/styles";
import { buttonClass, inputClass } from "./auth-form-styles";


export type KitHints = { brandName: string; brandColor: string; hasLogo: boolean; lockColor: boolean; allowedStyles: string[] };

/** `kit` comes from the workspace brand kit (Team plan); without one the form works as before. */
export function CreateBackdropForm({ kit }: { kit?: KitHints }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createBackdropAction, undefined);
  const [name, setName] = useState(kit?.brandName ?? "");
  const [color, setColor] = useState(kit?.brandColor || "#336699");
  const [site, setSite] = useState("");
  const [scan, setScan] = useState<ScanState>();
  const [scanning, startScan] = useTransition();

  const runScan = () =>
    startScan(async () => {
      const fd = new FormData();
      fd.set("siteUrl", site);
      const r = await scanSiteAction(undefined, fd);
      setScan(r);
      if (r?.brandName && !name) setName(r.brandName);
      if (r?.brandColor) setColor(r.brandColor);
    });

  return (
    <form action={action} className="max-w-md space-y-5">
      <div>
        <label className="block text-sm font-medium" htmlFor="siteUrl">Your website (optional)</label>
        <div className="mt-1 flex gap-2">
          <input id="siteUrl" name="siteUrl" value={site} onChange={(e) => setSite(e.target.value)} placeholder="yourcompany.com" className={inputClass} />
          <button type="button" onClick={runScan} disabled={scanning || !site.trim()} className="shrink-0 rounded border border-neutral-300 px-3 text-sm disabled:opacity-50">{scanning ? "Scanning…" : "Scan"}</button>
        </div>
        {scan?.error ? <p role="alert" className="mt-1 text-sm text-red-600">{scan.error}</p> : null}
        {scan && !scan.error ? <p className="mt-1 text-sm text-neutral-600">{scan.logoFound ? "We found your logo and will use it." : "We could not find a logo, so we will use your name as a wordmark. You can upload one below."}</p> : null}
      </div>
      <label className="block text-sm font-medium">
        Brand or company name
        <input name="brandName" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className={`${inputClass} mt-1`} />
      </label>
      <label className="block text-sm font-medium">
        Logo (optional, PNG, JPG or WebP, up to 2 MB){kit?.hasLogo ? ". Your brand kit logo is used when you add none." : ""}
        <input name="logo" type="file" accept="image/png,image/jpeg,image/webp" className="mt-1 block w-full text-sm" />
      </label>
      <label className="block text-sm font-medium">
        Brand colour
        <input name="brandColor" type="color" value={color} onChange={(e) => setColor(e.target.value)} className="mt-1 h-10 w-20 rounded border border-neutral-300" />
        {kit?.lockColor ? <span className="mt-1 block text-xs font-normal text-neutral-600">Your workspace brand kit sets this color for every backdrop.</span> : null}
      </label>
      <fieldset>
        <legend className="text-sm font-medium">Room style</legend>
        <div className="mt-2 space-y-1">
          {STYLES.filter((s) => !kit?.allowedStyles.length || kit.allowedStyles.includes(s.value)).map((s, i) => (
            <label key={s.value} className="flex items-center gap-2 text-sm">
              <input type="radio" name="style" value={s.value} defaultChecked={i === 0} /> {s.label}
            </label>
          ))}
        </div>
      </fieldset>
      {state?.error ? <p role="alert" className="text-sm text-red-600">{state.error}</p> : null}
      <button type="submit" disabled={pending} className={buttonClass}>{pending ? "Creating your sample…" : "Create free sample"}</button>
    </form>
  );
}
