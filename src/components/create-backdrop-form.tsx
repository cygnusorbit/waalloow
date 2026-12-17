"use client";
import { useActionState, useId, useState, useTransition } from "react";
import { createBackdropAction, scanSiteAction, type FormState, type ScanState } from "@/modules/backscreen/actions";
import { STYLE_LABELS as STYLES } from "@/modules/backscreen/styles";
import { inputClass } from "./auth-form-styles";
import { buttonStyles } from "./ui/button";
import { Field } from "./ui/field";
import { FormCard, FormMessage } from "./ui/form-card";

export type KitHints = { brandName: string; brandColor: string; hasLogo: boolean; lockColor: boolean; allowedStyles: string[] };

const FILE_INPUT = "block w-full text-[0.9375rem] text-ink file:me-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-primary/10 file:px-4 file:py-2 file:text-[0.9375rem] file:font-medium file:text-primary hover:file:bg-primary/20";

/** `kit` comes from the workspace brand kit (Team plan); without one the form works as before. */
export function CreateBackdropForm({ kit }: { kit?: KitHints }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createBackdropAction, undefined);
  const [name, setName] = useState(kit?.brandName ?? "");
  const [color, setColor] = useState(kit?.brandColor || "#336699");
  const [site, setSite] = useState("");
  const [scan, setScan] = useState<ScanState>();
  const [scanning, startScan] = useTransition();
  const uid = useId();

  const runScan = () =>
    startScan(async () => {
      const fd = new FormData();
      fd.set("siteUrl", site);
      const r = await scanSiteAction(undefined, fd);
      setScan(r);
      if (r?.brandName && !name) setName(r.brandName);
      if (r?.brandColor) setColor(r.brandColor);
    });

  const scanNote = scan?.error
    ? <span role="alert" className="text-danger-ink">{scan.error}</span>
    : scan ? (scan.logoFound ? "We found your logo and will use it." : "We could not find a logo, so we will use your name as a wordmark. You can upload one below.") : undefined;

  return (
    <form action={action}>
      <FormCard button={pending ? "Creating your sample…" : "Create free sample"} pending={pending} messages={state?.error ? <FormMessage kind="error">{state.error}</FormMessage> : null}>
        <Field wide label="Your website (optional)" htmlFor={`${uid}-site`} hint={scanNote}>
          <div className="flex gap-3">
            <input id={`${uid}-site`} name="siteUrl" value={site} onChange={(e) => setSite(e.target.value)} placeholder="yourcompany.com" className={inputClass} />
            <button type="button" onClick={runScan} disabled={scanning || !site.trim()} className={buttonStyles("secondary", "md", "shrink-0")}>{scanning ? "Scanning…" : "Scan"}</button>
          </div>
        </Field>
        <Field label="Brand or company name" htmlFor={`${uid}-name`}>
          <input id={`${uid}-name`} name="brandName" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Brand colour" htmlFor={`${uid}-color`} hint={kit?.lockColor ? "Your workspace brand kit sets this color for every backdrop." : undefined}>
          <input id={`${uid}-color`} name="brandColor" type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-9.5 w-20 rounded-md border border-line bg-card" />
        </Field>
        <Field wide label="Logo (optional, PNG, JPG or WebP, up to 2 MB)" htmlFor={`${uid}-logo`} hint={kit?.hasLogo ? "Your brand kit logo is used when you add none." : undefined}>
          <input id={`${uid}-logo`} name="logo" type="file" accept="image/png,image/jpeg,image/webp" className={FILE_INPUT} />
        </Field>
        <fieldset className="md:col-span-2">
          <legend className="mb-2 text-[0.8125rem] text-ink">Room style</legend>
          <div className="space-y-2">
            {STYLES.filter((s) => !kit?.allowedStyles.length || kit.allowedStyles.includes(s.value)).map((s, i) => (
              <label key={s.value} className="flex items-center gap-2 text-[0.9375rem] text-ink">
                <input type="radio" name="style" value={s.value} defaultChecked={i === 0} className="accent-primary" /> {s.label}
              </label>
            ))}
          </div>
        </fieldset>
      </FormCard>
    </form>
  );
}
