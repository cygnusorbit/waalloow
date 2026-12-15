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

/** OpenAI image generation. The picture is asked for at a supported 3:2 size, then cropped to the size the module wants. */
export const createOpenAiProvider = (opts: OpenAiProviderOptions): ImageProvider => ({
  key: "openai",
  async generateBackdrop(req) {
    const doFetch = opts.fetchImpl ?? fetch;
    const res = await doFetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { Authorization: `Bearer ${opts.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: opts.model ?? "gpt-image-2", prompt: buildPrompt(req), size: "1536x1024", quality: opts.quality ?? "medium", n: 1 }),
      signal: AbortSignal.timeout(opts.timeoutMs ?? 120000),
    });
    if (!res.ok) throw new AiVendorError(`OpenAI refused the request (${res.status}): ${await vendorMessage(res)}`);
    const body = (await res.json()) as { data?: { b64_json?: string }[] };
    const b64 = body.data?.[0]?.b64_json;
    if (!b64) throw new AiVendorError("OpenAI did not return an image.");
    return sharp(Buffer.from(b64, "base64")).resize(req.width, req.height, { fit: "cover" }).png().toBuffer();
  },
});

/** Registers "openai" when OPENAI_API_KEY is set. Optional OPENAI_IMAGE_MODEL and OPENAI_IMAGE_QUALITY. Returns whether it did. */
export const registerOpenAiProviderFromEnv = (env: Record<string, string | undefined> = process.env): boolean => {
  const apiKey = env.OPENAI_API_KEY?.trim();
  if (!apiKey || apiKey === "#") return false;
  const q = env.OPENAI_IMAGE_QUALITY?.trim() as (typeof QUALITIES)[number] | undefined;
  registerImageProvider(createOpenAiProvider({ apiKey, model: env.OPENAI_IMAGE_MODEL?.trim() || undefined, quality: q && QUALITIES.includes(q) ? q : undefined }));
  return true;
};
