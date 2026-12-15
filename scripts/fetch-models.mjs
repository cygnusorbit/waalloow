// Puts the live-preview files where the browser can load them. Safe to run again.
// - copies MediaPipe's WebAssembly runtime out of node_modules
// - downloads the small person-segmentation model once (Google-hosted, Apache-2.0 tooling)
import { cp, mkdir, stat, writeFile } from "node:fs/promises";

const MODEL_URL = "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite";
const exists = (p) => stat(p).then(() => true, () => false);

await mkdir("public/mediapipe", { recursive: true });
await mkdir("public/models", { recursive: true });
if (await exists("node_modules/@mediapipe/tasks-vision/wasm")) {
  await cp("node_modules/@mediapipe/tasks-vision/wasm", "public/mediapipe/wasm", { recursive: true });
  console.log("live preview: runtime copied");
} else {
  console.log("live preview: @mediapipe/tasks-vision not installed");
}
const model = "public/models/selfie_segmenter.tflite";
if (await exists(model)) {
  console.log("live preview: model already present");
} else {
  try {
    const res = await fetch(MODEL_URL, { signal: AbortSignal.timeout(60000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    await writeFile(model, Buffer.from(await res.arrayBuffer()));
    console.log("live preview: model downloaded");
  } catch (e) {
    console.log(`live preview: could not download the model (${e.message}). Live preview will say it is unavailable.`);
  }
}
