import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";

const run = promisify(execFile);

/**
 * Turns a still into a seamless looping MP4 with ffmpeg: a slow back-and-forth pan across a slightly
 * zoomed frame, so the last frame matches the first. Output is 1280x720 H.264, the size Zoom accepts reliably. No AI model is involved, so it costs nothing per call.
 */
export const makeLoopMp4 = async (image: Buffer, seconds: number): Promise<Buffer> => {
  const png = await sharp(image).png().toBuffer(); // accepts JPG or PNG
  const dir = await mkdtemp(path.join(tmpdir(), "loop-"));
  try {
    await writeFile(path.join(dir, "in.png"), png);
    const vf = `scale=ceil(iw*1.1/2)*2:ceil(ih*1.1/2)*2,crop=trunc(iw/1.1/2)*2:trunc(ih/1.1/2)*2:x='(iw-ow)/2*(1+sin(2*PI*t/${seconds}))':y='(ih-oh)/2',scale=1280:720`;
    await run("ffmpeg", ["-y", "-loglevel", "error", "-loop", "1", "-i", "in.png", "-t", String(seconds), "-r", "24", "-vf", vf, "-pix_fmt", "yuv420p", "-movflags", "+faststart", "out.mp4"], { cwd: dir, timeout: 120000 });
    return await readFile(path.join(dir, "out.mp4"));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
};
