"use client";
import { useActionState } from "react";
import { deleteAssetAction, runToolAction, uploadAction, type StudioState } from "@/modules/creativestudio/actions";
import { buttonClass, inputClass } from "./auth-form-styles";

type AssetOption = { id: string; name: string };

const Msg = ({ state }: { state: StudioState }) => (state?.error ? <p role="alert" className="text-sm text-red-600">{state.error}</p> : state?.uploaded ? <p role="status" className="text-sm text-green-700">{state.uploaded}</p> : null);

export function ToolForm({ tool, verb, assets, assetId, canEdit }: { tool: string; verb: string; assets: AssetOption[]; assetId?: string; canEdit: boolean }) {
  const [state, run, pending] = useActionState<StudioState, FormData>(runToolAction, undefined);
  return (
    <form action={run} className="max-w-xl space-y-4">
      <input type="hidden" name="tool" value={tool} />
      <label className="block text-sm font-medium">
        Picture from My Files
        <select name="assetId" defaultValue={assetId ?? ""} className={`${inputClass} mt-1`}>
          <option value="">None chosen</option>
          {assets.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </label>
      <label className="block text-sm font-medium">
        Or upload a picture (PNG, JPG or WebP, up to 8 MB)
        <input name="file" type="file" accept="image/png,image/jpeg,image/webp" className="mt-1 block w-full text-sm" />
      </label>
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
