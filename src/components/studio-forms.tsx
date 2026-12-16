"use client";
import { useActionState } from "react";
import { deleteAssetAction, runToolAction, uploadAction, type StudioState } from "@/modules/creativestudio/actions";
import { buttonClass, inputClass } from "./auth-form-styles";
import { ToggleSwitch } from "./toggle-switch";
import { EXPAND_RATIOS, GENERATE_SIZE_LABELS, HEADSHOT_CLOTHING, HEADSHOT_LOOKS, LOGO_LAYOUTS, LOGO_MAX, LOGO_PALETTES, LOGO_STYLES, MAX_PROMPT_CHARS, MOCKUP_COLORS, MOCKUP_TEMPLATES, POSTER_LAYOUTS, POSTER_MAX, POSTER_SCHEMES, POSTER_SHAPES, RESTYLES } from "@/core/imaging/studio-options";

type AssetOption = { id: string; name: string };

const Msg = ({ state }: { state: StudioState }) => (state?.error ? <p role="alert" className="text-sm text-red-600">{state.error}</p> : state?.uploaded ? <p role="status" className="text-sm text-green-700">{state.uploaded}</p> : null);

export function ToolForm({ tool, verb, assets, assetId, canEdit, needsPicture = true, optionalPicture = false, termsAccepted = true }: { tool: string; verb: string; assets: AssetOption[]; assetId?: string; canEdit: boolean; needsPicture?: boolean; optionalPicture?: boolean; termsAccepted?: boolean }) {
  const [state, run, pending] = useActionState<StudioState, FormData>(runToolAction, undefined);
  return (
    <form action={run} className="max-w-xl space-y-4">
      <input type="hidden" name="tool" value={tool} />
      {needsPicture || optionalPicture ? (
        <>
          <label className="block text-sm font-medium">
            {tool === "design-poster" ? "Background picture from My Files (leave empty to have one made from your description)" : tool === "brand-mockup" ? "Logo from My Files" : "Picture from My Files"}
            <select name="assetId" defaultValue={assetId ?? ""} className={`${inputClass} mt-1`}>
              <option value="">None chosen</option>
              {assets.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">
            {tool === "brand-mockup" ? "Or upload your logo" : "Or upload a picture"} (PNG, JPG or WebP, up to 8 MB)
            <input name="file" type="file" accept="image/png,image/jpeg,image/webp" className="mt-1 block w-full text-sm" />
          </label>
        </>
      ) : null}
      {tool === "design-poster" ? (
        <>
          <label className="block text-sm font-medium">
            Headline
            <input name="headline" required maxLength={POSTER_MAX.headline} className={`${inputClass} mt-1`} />
          </label>
          <label className="block text-sm font-medium">
            Subtitle (optional)
            <input name="subtitle" maxLength={POSTER_MAX.subtitle} className={`${inputClass} mt-1`} />
          </label>
          <label className="block text-sm font-medium">
            Details such as date and place (optional)
            <input name="details" maxLength={POSTER_MAX.details} className={`${inputClass} mt-1`} />
          </label>
          <label className="block text-sm font-medium">
            Describe the background (used when no picture is chosen above)
            <textarea name="prompt" rows={2} maxLength={MAX_PROMPT_CHARS} className={`${inputClass} mt-1`} />
          </label>
          <label className="block text-sm font-medium">
            Shape
            <select name="shape" defaultValue="portrait" className={`${inputClass} mt-1`}>
              {Object.entries(POSTER_SHAPES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">
            Layout
            <select name="layout" defaultValue="centered" className={`${inputClass} mt-1`}>
              {POSTER_LAYOUTS.map((l) => <option key={l.key} value={l.key}>{l.label}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">
            Colours
            <select name="scheme" defaultValue="light-on-dark" className={`${inputClass} mt-1`}>
              {POSTER_SCHEMES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
            </select>
          </label>
        </>
      ) : null}
      {tool === "headshots" ? (
        <>
          <label className="block text-sm font-medium">
            Your photo (PNG, JPG or WebP, up to 8 MB)
            <input name="selfie" type="file" required accept="image/png,image/jpeg,image/webp" className="mt-1 block w-full text-sm" />
          </label>
          <label className="block text-sm font-medium">
            Look
            <select name="look" defaultValue="office" className={`${inputClass} mt-1`}>
              {HEADSHOT_LOOKS.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">
            Clothing
            <select name="clothing" defaultValue="suit" className={`${inputClass} mt-1`}>
              {HEADSHOT_CLOTHING.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
            </select>
          </label>
          {termsAccepted ? null : (
            <div className="space-y-2 rounded-lg border border-neutral-200 p-3 text-sm">
              <p>Your photo is sent to our image provider to make the headshot. We do not save the photo and we do not use it to train AI. The provider may keep it for a short time under its own terms. The finished headshot is saved in My Files until you delete it. <a href="/privacy" target="_blank" rel="noreferrer" className="underline">Privacy policy</a></p>
              <ToggleSwitch name="agree" label="I have read the photo notice" />
            </div>
          )}
          <ToggleSwitch name="own" label="This photo is of me, or I have the person's permission, and the person is 18 or older" />
        </>
      ) : null}
      {tool === "logo-designer" ? (
        <>
          <label className="block text-sm font-medium">
            Brand name
            <input name="brandName" required maxLength={LOGO_MAX.name} className={`${inputClass} mt-1`} />
          </label>
          <label className="block text-sm font-medium">
            Tagline (optional)
            <input name="tagline" maxLength={LOGO_MAX.tagline} className={`${inputClass} mt-1`} />
          </label>
          <label className="block text-sm font-medium">
            What does the business do?
            <textarea name="about" rows={2} maxLength={LOGO_MAX.about} className={`${inputClass} mt-1`} />
          </label>
          <label className="block text-sm font-medium">
            Style
            <select name="style" defaultValue="modern" className={`${inputClass} mt-1`}>
              {LOGO_STYLES.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">
            Colours
            <select name="palette" defaultValue="ocean" className={`${inputClass} mt-1`}>
              {LOGO_PALETTES.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">
            Layout
            <select name="layout" defaultValue="above" className={`${inputClass} mt-1`}>
              {LOGO_LAYOUTS.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
            </select>
          </label>
          {termsAccepted ? null : (
            <div className="space-y-2 rounded-lg border border-neutral-200 p-3 text-sm">
              <p>AI can make a logo that looks like one that already exists. We do not search trademarks, so check that your logo does not copy another mark before you use it. <a href="/generated-content-terms" target="_blank" rel="noreferrer" className="underline">Generated content terms</a></p>
              <ToggleSwitch name="agree" label="I have read the generated content terms" />
            </div>
          )}
        </>
      ) : null}
      {tool === "brand-mockup" ? (
        <>
          <label className="block text-sm font-medium">
            Product
            <select name="template" defaultValue="card" className={`${inputClass} mt-1`}>
              {MOCKUP_TEMPLATES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">
            Background colour
            <select name="color" defaultValue="sand" className={`${inputClass} mt-1`}>
              {MOCKUP_COLORS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
            </select>
          </label>
        </>
      ) : null}
      {tool === "generate-image" ? (
        <>
          <label className="block text-sm font-medium">
            What should the picture show?
            <textarea name="prompt" required rows={3} maxLength={MAX_PROMPT_CHARS} className={`${inputClass} mt-1`} />
          </label>
          <label className="block text-sm font-medium">
            Shape
            <select name="size" defaultValue="square" className={`${inputClass} mt-1`}>
              {Object.entries(GENERATE_SIZE_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </label>
        </>
      ) : null}
      {tool === "edit-photo" ? (
        <label className="block text-sm font-medium">
          What should change?
          <textarea name="instruction" required rows={3} maxLength={MAX_PROMPT_CHARS} className={`${inputClass} mt-1`} />
        </label>
      ) : null}
      {tool === "restyle" ? (
        <label className="block text-sm font-medium">
          Style
          <select name="style" defaultValue={RESTYLES[0].key} className={`${inputClass} mt-1`}>
            {RESTYLES.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
          </select>
        </label>
      ) : null}
      {tool === "expand-image" ? (
        <label className="block text-sm font-medium">
          New shape
          <select name="ratio" defaultValue="16:9" className={`${inputClass} mt-1`}>
            {Object.keys(EXPAND_RATIOS).map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </label>
      ) : null}
      {tool === "upscale" ? (
        <label className="block text-sm font-medium">
          Size
          <select name="factor" defaultValue="2" className={`${inputClass} mt-1`}><option value="2">2x larger</option><option value="4">4x larger</option></select>
        </label>
      ) : null}
      {tool === "crop" ? (
        <>
          <label className="block text-sm font-medium">
            Shape
            <select name="ratio" defaultValue="1:1" className={`${inputClass} mt-1`}>
              <option value="1:1">Square (1:1)</option><option value="4:3">Landscape (4:3)</option><option value="3:2">Landscape (3:2)</option>
              <option value="16:9">Wide (16:9)</option><option value="3:4">Portrait (3:4)</option><option value="9:16">Tall (9:16)</option>
            </select>
          </label>
          <label className="block text-sm font-medium">
            Keep
            <select name="focus" defaultValue="center" className={`${inputClass} mt-1`}>
              <option value="center">The middle</option><option value="top">The top</option><option value="bottom">The bottom</option><option value="left">The left side</option><option value="right">The right side</option>
            </select>
          </label>
          <label className="block text-sm font-medium">
            Width in pixels (optional)
            <input name="width" inputMode="numeric" placeholder="Keep the original size" className={`${inputClass} mt-1`} />
          </label>
        </>
      ) : null}
      <Msg state={state} />
      {canEdit ? <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>{pending ? "Working..." : verb}</button> : <p className="text-sm text-neutral-600">You can look at this workspace&apos;s files but not change them.</p>}
    </form>
  );
}

export function UploadForm({ canEdit }: { canEdit: boolean }) {
  const [state, run, pending] = useActionState<StudioState, FormData>(uploadAction, undefined);
  if (!canEdit) return null;
  return (
    <form action={run} className="max-w-xl space-y-3">
      <label className="block text-sm font-medium">
        Upload a picture (PNG, JPG or WebP, up to 8 MB)
        <input name="file" type="file" accept="image/png,image/jpeg,image/webp" required className="mt-1 block w-full text-sm" />
      </label>
      <Msg state={state} />
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Upload</button>
    </form>
  );
}

export function DeleteAssetButton({ id }: { id: string }) {
  return (
    <form action={deleteAssetAction} className="inline">
      <input type="hidden" name="id" value={id} />
      <button type="submit" className="text-sm text-red-600 underline">Delete</button>
    </form>
  );
}
