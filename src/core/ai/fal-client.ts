import sharp from "sharp";
import { registerImageProvider, type ImageProvider } from "./image-provider.ts";
import { buildPrompt } from "./mcp-provider.ts";
import { asHttps, AiVendorError, vendorMessage, type FetchLike } from "./vendor-http.ts";

export type FalClientOptions = {
  apiKey: string;
  fetchImpl?: FetchLike;
  /** How long one job may take in total. Videos need minutes. */
  timeoutMs?: number;
  pollMs?: number;
};

const QUEUE = "https://queue.fal.run/";
const ENDPOINT = /^[a-z0-9][a-z0-9._-]*(\/[a-z0-9][a-z0-9._-]*){1,6}$/i;

export type FalResult = Record<string, unknown>;

/** The first file address a fal result holds (images, image, video or output). */
export const firstFileUrl = (r: FalResult): string | undefined => {
  const pick = (v: unknown): string | undefined => (v && typeof v === "object" && typeof (v as { url?: unknown }).url === "string" ? (v as { url: string }).url : undefined);
  const images = Array.isArray(r.images) ? r.images : [];
  return pick(images[0]) ?? pick(r.image) ?? pick(r.video) ?? pick(r.output);
};

/**
 * A small client for fal.ai's queue: submit a job, wait for it, read the result.
 * The key is sent only to queue.fal.run; any address the service sends back is checked first so the key cannot be sent elsewhere.
 */
export const createFalClient = (opts: FalClientOptions) => {
  const doFetch = opts.fetchImpl ?? fetch;
  const headers = { Authorization: `Key ${opts.apiKey}`, "Content-Type": "application/json" };
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const queueUrl = (u: string, what: string) => {
    const url = asHttps(u, what);
    if (url.hostname !== "queue.fal.run") throw new AiVendorError(`${what} points outside fal's queue.`);
    return url.toString();
  };

  return {
    async run(endpoint: string, input: Record<string, unknown>): Promise<FalResult> {
      if (!ENDPOINT.test(endpoint) || endpoint.includes("..")) throw new AiVendorError("That fal model name is not valid.");
      const deadline = Date.now() + (opts.timeoutMs ?? 120000);
      const signal = () => AbortSignal.timeout(Math.max(1000, deadline - Date.now()));
      const sub = await doFetch(`${QUEUE}${endpoint}`, { method: "POST", headers, body: JSON.stringify(input), signal: signal() });
      if (!sub.ok) throw new AiVendorError(`fal refused the request (${sub.status}): ${await vendorMessage(sub)}`);
      const job = (await sub.json()) as { status_url?: string; response_url?: string };
      if (!job.status_url || !job.response_url) throw new AiVendorError("fal did not return a job address.");
      const statusUrl = queueUrl(job.status_url, "The job status address");
      const responseUrl = queueUrl(job.response_url, "The job result address");
      for (;;) {
        const st = await doFetch(statusUrl, { headers, signal: signal() });
        if (!st.ok) throw new AiVendorError(`fal status check failed (${st.status}): ${await vendorMessage(st)}`);
        const s = (await st.json()) as { status?: string };
        if (s.status === "COMPLETED") break;
        if (Date.now() >= deadline) throw new AiVendorError("fal took too long to finish the job.");
        await sleep(opts.pollMs ?? 1500);
      }
      const out = await doFetch(responseUrl, { headers, signal: signal() });
      if (!out.ok) throw new AiVendorError(`fal could not finish the job (${out.status}): ${await vendorMessage(out)}`);
      return (await out.json()) as FalResult;
    },

    /** Downloads a result file. No key is sent. */
    async download(url: string): Promise<Buffer> {
      const res = await doFetch(asHttps(url, "The result file address").toString(), { signal: AbortSignal.timeout(120000) });
      if (!res.ok) throw new AiVendorError(`The result file could not be downloaded (${res.status}).`);
      return Buffer.from(await res.arrayBuffer());
    },
  };
};

export type FalProviderOptions = FalClientOptions & { endpoint?: string; editEndpoint?: string };

const falShape = (width: number, height: number) => (width > height * 1.15 ? "landscape_16_9" : height > width * 1.15 ? "portrait_16_9" : "square_hd");

/** fal.ai images (FLUX by default; edits use FLUX Kontext). The picture is asked for at a supported shape, then cropped to the size the caller wants. */
export const createFalProvider = (opts: FalProviderOptions): ImageProvider => {
  const client = createFalClient(opts);
  const finish = async (result: FalResult, width: number, height: number) => {
    const url = firstFileUrl(result);
    if (!url) throw new AiVendorError("fal did not return an image.");
    return sharp(await client.download(url)).resize(width, height, { fit: "cover" }).png().toBuffer();
  };
  const generate = async (prompt: string, width: number, height: number) =>
    finish(await client.run(opts.endpoint ?? "fal-ai/flux-pro/v1.1", { prompt, image_size: falShape(width, height), num_images: 1, output_format: "png" }), width, height);
  return {
    key: "fal",
    generateBackdrop: (req) => generate(buildPrompt(req), req.width, req.height),
    generateImage: ({ prompt, width, height }) => generate(prompt, width, height),
    async editImage({ prompt, image, width, height }) {
      const uri = `data:image/png;base64,${image.toString("base64")}`;
      return finish(await client.run(opts.editEndpoint ?? "fal-ai/flux-pro/kontext", { prompt, image_url: uri, output_format: "png" }), width, height);
    },
  };
};

/** Registers "fal" when FAL_KEY is set. Optional FAL_IMAGE_ENDPOINT picks the model. Returns whether it did. */
export const registerFalProviderFromEnv = (env: Record<string, string | undefined> = process.env): boolean => {
  const apiKey = env.FAL_KEY?.trim();
  if (!apiKey || apiKey === "#") return false;
  registerImageProvider(createFalProvider({ apiKey, endpoint: env.FAL_IMAGE_ENDPOINT?.trim() || undefined, editEndpoint: env.FAL_EDIT_ENDPOINT?.trim() || undefined }));
  return true;
};
