"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { buttonClass } from "./auth-form-styles";

type Option = { key: string; label: string; url: string };
type Segmenter = { segmentForVideo: (v: HTMLVideoElement, ts: number, cb: (r: SegResult) => void) => void; close: () => void };
type SegResult = { confidenceMasks?: { width: number; height: number; getAsFloat32Array: () => Float32Array; close: () => void }[] };

const W = 640;
const H = 360;

export function LivePreview({ options }: { options: Option[] }) {
  const [choice, setChoice] = useState(options[0]?.key ?? "");
  const [status, setStatus] = useState<"idle" | "loading" | "running" | "error">("idle");
  const [message, setMessage] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const backdrop = useRef<HTMLImageElement | null>(null);
  const segmenter = useRef<Segmenter | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const raf = useRef(0);

  useEffect(() => {
    const opt = options.find((o) => o.key === choice);
    if (!opt) return;
    const img = new Image();
    img.src = opt.url;
    img.onload = () => { backdrop.current = img; };
  }, [choice, options]);

  const stop = useCallback(() => {
    cancelAnimationFrame(raf.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    segmenter.current?.close();
    segmenter.current = null;
  }, []);
  useEffect(() => stop, [stop]);

  const start = async () => {
    setStatus("loading");
    setMessage("");
    try {
      const modelCheck = await fetch("/models/selfie_segmenter.tflite", { method: "HEAD" });
      if (!modelCheck.ok) throw new Error("model-missing");
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { width: W, height: H }, audio: false });
      const v = video.current;
      if (!v) return;
      v.srcObject = stream.current;
      await v.play();

      const { FilesetResolver, ImageSegmenter } = await import("@mediapipe/tasks-vision");
      const fileset = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
      segmenter.current = (await ImageSegmenter.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: "/models/selfie_segmenter.tflite" },
        runningMode: "VIDEO",
        outputConfidenceMasks: true,
        outputCategoryMask: false,
      })) as unknown as Segmenter;
      setStatus("running");
      loop();
    } catch (e) {
      stop();
      setStatus("error");
      const name = e instanceof Error ? e.name : "";
      setMessage(
        e instanceof Error && e.message === "model-missing"
          ? "Live preview is not set up on this server yet."
          : name === "NotAllowedError"
            ? "Camera access was blocked. Allow the camera for this site and try again."
            : name === "NotFoundError"
              ? "No camera was found."
              : "Live preview could not start in this browser.",
      );
    }
  };

  const loop = () => {
    const v = video.current;
    const c = canvas.current;
    const seg = segmenter.current;
    if (!v || !c || !seg) return;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    const tmp = document.createElement("canvas");
    tmp.width = W;
    tmp.height = H;
    const tctx = tmp.getContext("2d", { willReadFrequently: true });
    if (!ctx || !tctx) return;

    const draw = () => {
      if (v.readyState >= 2) {
        seg.segmentForVideo(v, performance.now(), (res) => {
          const mask = res.confidenceMasks?.[0];
          const bg = backdrop.current;
          if (bg) ctx.drawImage(bg, 0, 0, W, H);
          else { ctx.fillStyle = "#222"; ctx.fillRect(0, 0, W, H); }
          if (!mask) return;
          tctx.drawImage(v, 0, 0, W, H);
          const frame = tctx.getImageData(0, 0, W, H);
          const out = ctx.getImageData(0, 0, W, H);
          const conf = mask.getAsFloat32Array();
          for (let y = 0; y < H; y++) {
            const my = Math.min(mask.height - 1, Math.floor((y / H) * mask.height));
            for (let x = 0; x < W; x++) {
              const mx = Math.min(mask.width - 1, Math.floor((x / W) * mask.width));
              const a = Math.max(0, Math.min(1, (conf[my * mask.width + mx]! - 0.3) / 0.4)); // soft edge
              if (a === 0) continue;
              const i = (y * W + x) * 4;
              out.data[i] = frame.data[i]! * a + out.data[i]! * (1 - a);
              out.data[i + 1] = frame.data[i + 1]! * a + out.data[i + 1]! * (1 - a);
              out.data[i + 2] = frame.data[i + 2]! * a + out.data[i + 2]! * (1 - a);
            }
          }
          ctx.putImageData(out, 0, 0);
          mask.close();
        });
      }
      raf.current = requestAnimationFrame(draw);
    };
    draw();
  };

  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="text-sm font-medium">Backdrop</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {options.map((o) => (
            <label key={o.key} className={`cursor-pointer rounded border px-3 py-1 text-sm ${choice === o.key ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300"}`}>
              <input type="radio" name="backdrop" value={o.key} checked={choice === o.key} onChange={() => setChoice(o.key)} className="sr-only" />
              {o.label}
            </label>
          ))}
        </div>
      </fieldset>
      <video ref={video} playsInline muted className="hidden" />
      <canvas ref={canvas} width={W} height={H} className="w-full rounded-lg border border-neutral-200 bg-neutral-100" aria-label="Live preview" />
      {message ? <p role="alert" className="text-sm text-red-600">{message}</p> : null}
      {status === "running" ? (
        <button type="button" onClick={() => { stop(); setStatus("idle"); }} className={`${buttonClass} w-auto`}>Stop camera</button>
      ) : (
        <button type="button" onClick={start} disabled={status === "loading"} className={`${buttonClass} w-auto`}>{status === "loading" ? "Starting…" : "Start camera"}</button>
      )}
    </div>
  );
}
