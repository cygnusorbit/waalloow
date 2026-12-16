import sharp from "sharp";
import { registerImageProvider, type ImageProvider } from "./image-provider.ts";
import { buildPrompt } from "./mcp-provider.ts";
import { AiVendorError, vendorMessage, type FetchLike } from "./vendor-http.ts";

export type OpenAiProviderOptions = {
  apiKey: string;
  model?: string;
  quality?: "low" | "medium" | "high" | "auto";
  timeoutMs?: number;
  fetchImpl?: FetchLike;
};

const QUALITIES = ["low", "medium", "high", "auto"] as const;

/** The supported size closest to the shape asked for. The result is cropped to the exact size afterwards. */
const sizeFor = (width: number, height: number) => (width > height * 1.15 ? "1536x1024" : height > width * 1.15 ? "1024x1536" : "1024x1024");

/** OpenAI images: generation and edits. The picture is asked for at a supported size, then cropped to the size the caller wants. */
export const createOpenAiProvider = (opts: OpenAiProviderOptions): ImageProvider => {
  const doFetch = opts.fetchImpl ?? fetch;
  const model = opts.model ?? "gpt-image-2";
  const quality = opts.quality ?? "medium";
  const finish = async (res: Response, width: number, height: number) => {
    if (!res.ok) throw new AiVendorError(`OpenAI refused the request (${res.status}): ${await vendorMessage(res)}`);
    const body = (await res.json()) as { data?: { b64_json?: string }[] };
    const b64 = body.data?.[0]?.b64_json;
    if (!b64) throw new AiVendorError("OpenAI did not return an image.");
    return sharp(Buffer.from(b64, "base64")).resize(width, height, { fit: "cover" }).png().toBuffer();
  };
  const generate = async (prompt: string, width: number, height: number) =>
    finish(
      await doFetch("https://api.openai.com/v1/images/generations", {
        method: "POST",
        headers: { Authorization: `Bearer ${opts.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model, prompt, size: sizeFor(width, height), quality, n: 1 }),
        signal: AbortSignal.timeout(opts.timeoutMs ?? 120000),
      }),
      width,
      height,
    );
  return {
    key: "openai",
    generateBackdrop: (req) => generate(buildPrompt(req), req.width, req.height),
    generateImage: ({ prompt, width, height }) => generate(prompt, width, height),
    async editImage({ prompt, image, width, height }) {
      const form = new FormData();
      form.set("model", model);
      form.set("prompt", prompt);
      form.set("quality", quality);
      form.set("size", sizeFor(width, height));
      form.set("image", new Blob([new Uint8Array(image)], { type: "image/png" }), "picture.png");
      // The key is only in the header; fetch sets the multipart boundary itself.
      return finish(await doFetch("https://api.openai.com/v1/images/edits", { method: "POST", headers: { Authorization: `Bearer ${opts.apiKey}` }, body: form, signal: AbortSignal.timeout(opts.timeoutMs ?? 120000) }), width, height);
    },
  };
};

/** Registers "openai" when OPENAI_API_KEY is set. Optional OPENAI_IMAGE_MODEL and OPENAI_IMAGE_QUALITY. Returns whether it did. */
export const registerOpenAiProviderFromEnv = (env: Record<string, string | undefined> = process.env): boolean => {
  const apiKey = env.OPENAI_API_KEY?.trim();
  if (!apiKey || apiKey === "#") return false;
  const q = env.OPENAI_IMAGE_QUALITY?.trim() as (typeof QUALITIES)[number] | undefined;
  registerImageProvider(createOpenAiProvider({ apiKey, model: env.OPENAI_IMAGE_MODEL?.trim() || undefined, quality: q && QUALITIES.includes(q) ? q : undefined }));
  return true;
};
