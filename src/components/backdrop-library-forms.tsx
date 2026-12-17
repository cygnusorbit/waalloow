"use client";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { addBackdropAction, deleteBackdropAction, updateBackdropAction, type BackdropFormState } from "@/modules/backscreen/library-actions";
import { DEFAULT_WALL_AREA, moveWall, resizeWall, toPermille, type WallPermille } from "@/core/imaging/wall-area";
import { TextField } from "./platform-settings-forms";
import { FILE_INPUT } from "./site-forms";
import { ToggleSwitch } from "./toggle-switch";
import { buttonStyles } from "./ui/button";
import { ConfirmDelete } from "./ui/confirm-delete";
import { Field as FormRow } from "./ui/field";
import { FormMessage } from "./ui/form-card";
import { ModalButton } from "./ui/modal";

export type BackdropView = { id: string; name: string; enabled: boolean; wall: WallPermille };

const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] };

/**
 * The picture with a box on it: drag the box to where the logo goes, drag its corner to change the size.
 * Keyboard: arrow keys move it, Shift with arrow keys resizes it. The four numbers travel in hidden fields.
 */
export function LogoSpotPicker({ src, initial }: { src: string | null; initial: WallPermille }) {
  const [spot, setSpot] = useState(initial);
  const area = useRef<HTMLDivElement>(null);
  const drag = useRef<{ mode: "move" | "size"; px: number; py: number; start: WallPermille } | null>(null);
  const begin = (mode: "move" | "size", e: React.PointerEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { mode, px: e.clientX, py: e.clientY, start: spot };
  };
  const move = (e: React.PointerEvent<HTMLElement>) => {
    const d = drag.current;
    const r = area.current?.getBoundingClientRect();
    if (!d || !r || r.width === 0 || r.height === 0) return;
    const dx = ((e.clientX - d.px) / r.width) * 1000;
    const dy = ((e.clientY - d.py) / r.height) * 1000;
    setSpot(d.mode === "move" ? moveWall(d.start, dx, dy) : resizeWall(d.start, dx, dy));
  };
  const end = () => { drag.current = null; };
  const key = (e: React.KeyboardEvent<HTMLElement>) => {
    const step = ARROWS[e.key];
    if (!step) return;
    e.preventDefault();
    setSpot(e.shiftKey ? resizeWall(spot, step[0], step[1]) : moveWall(spot, step[0], step[1]));
  };
  const pct = (n: number) => `${n / 10}%`;
  return (
    <div>
      <div ref={area} className="relative aspect-video w-full touch-none select-none overflow-hidden rounded-md bg-neutral-200">
        {/* eslint-disable-next-line @next/next/no-img-element -- a local preview of the chosen file */}
        {src ? <img src={src} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover" /> : <p className="absolute inset-0 grid place-items-center text-[0.8125rem] text-muted">Choose a picture first</p>}
        <div
          role="group"
          tabIndex={0}
          aria-label="Logo spot. Arrow keys move it, Shift and arrow keys change its size."
          onPointerDown={(e) => begin("move", e)}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          onKeyDown={key}
          style={{ left: pct(spot.x), top: pct(spot.y), width: pct(spot.w), height: pct(spot.h) }}
          className="absolute cursor-move rounded-sm border-2 border-primary bg-primary/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span className="pointer-events-none absolute inset-0 grid place-items-center text-[0.75rem] font-medium text-primary">Logo</span>
          <span aria-hidden="true" onPointerDown={(e) => begin("size", e)} onPointerMove={move} onPointerUp={end} onPointerCancel={end} className="absolute -bottom-1.5 -end-1.5 h-4 w-4 cursor-nwse-resize rounded-sm border-2 border-primary bg-card" />
        </div>
      </div>
      <input type="hidden" name="wallX" value={spot.x} />
      <input type="hidden" name="wallY" value={spot.y} />
      <input type="hidden" name="wallW" value={spot.w} />
      <input type="hidden" name="wallH" value={spot.h} />
      <p className="mt-2 text-[0.8125rem] text-muted">Drag the box to where the logo goes. Drag its corner to change the size.</p>
    </div>
  );
}

/** The inside of the Add backdrop popup: a name, the picture, the logo spot and an on switch. */
export function AddBackdropForm() {
  const form = useRef<HTMLFormElement>(null);
  const fileId = useId();
  const [preview, setPreview] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  // The reset happens in the action's callback, not in an effect, so the next backdrop starts from a clean form.
  const submit = async (prev: BackdropFormState, data: FormData): Promise<BackdropFormState> => {
    const result = await addBackdropAction(prev, data);
    if (result?.saved) {
      form.current?.reset();
      setPreview(null);
      setRound((n) => n + 1);
      form.current?.closest("dialog")?.close();
    }
    return result;
  };
  const [state, action, pending] = useActionState<BackdropFormState, FormData>(submit, undefined);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  return (
    <form ref={form} action={action} className="space-y-4">
      <TextField label="Name" name="name" required maxLength={80} defaultValue="" />
      <FormRow label="Picture" htmlFor={fileId} hint="PNG, JPG or WebP, at least 960 x 540 pixels, under 3.5 MB. It is cropped to 16:9 from the middle.">
        <input id={fileId} name="file" type="file" accept="image/png,image/jpeg,image/webp" required className={FILE_INPUT} onChange={(e) => { const f = e.target.files?.[0]; setPreview(f ? URL.createObjectURL(f) : null); }} />
      </FormRow>
      <LogoSpotPicker key={round} src={preview} initial={toPermille(DEFAULT_WALL_AREA)} />
      <ToggleSwitch name="enabled" defaultChecked label="On (visitors can pick it)" />
      {state?.error ? <FormMessage kind="error">{state.error}</FormMessage> : null}
      <div className="flex justify-end">
        <button type="submit" disabled={pending} className={buttonStyles("primary", "md")}>Save</button>
      </div>
    </form>
  );
}

/** The inside of the Edit popup: the same name, logo spot and switch, filled in. */
export function EditBackdropForm({ b }: { b: BackdropView }) {
  const [state, action, pending] = useActionState<BackdropFormState, FormData>(updateBackdropAction.bind(null, b.id), undefined);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.saved) form.current?.closest("dialog")?.close();
  }, [state]);
  return (
    <form ref={form} action={action} className="space-y-4">
      <TextField label="Name" name="name" required maxLength={80} defaultValue={b.name} />
      <LogoSpotPicker src={`/api/backdrops/${b.id}/thumb`} initial={b.wall} />
      <ToggleSwitch name="enabled" defaultChecked={b.enabled} label="On (visitors can pick it)" />
      {state?.error ? <FormMessage kind="error">{state.error}</FormMessage> : null}
      <div className="flex justify-end">
        <button type="submit" disabled={pending} className={buttonStyles("primary", "md")}>Save</button>
      </div>
    </form>
  );
}

/** The pencil and the bin at the end of a backdrop row. */
export function BackdropRowActions({ b }: { b: BackdropView }) {
  return (
    <div className="flex items-center gap-1">
      <ModalButton icon="pencil" label={`Edit ${b.name}`} title="Edit backdrop"><EditBackdropForm b={b} /></ModalButton>
      <ConfirmDelete name={b.name} label="Delete backdrop" icon warning="Its pictures are deleted too. Backdrops people already made stay as they are." onDelete={deleteBackdropAction.bind(null, b.id)} />
    </div>
  );
}
