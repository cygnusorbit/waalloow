import sharp from "sharp";
import { HEADSHOT_CLOTHING, HEADSHOT_LOOKS, HEADSHOT_SIZE } from "./studio-options.ts";
import { ImageToolError } from "./tools.ts";

export { HEADSHOT_CLOTHING, HEADSHOT_LOOKS, HEADSHOT_SIZE };

/** The two fixed choices, checked against the lists. Nothing typed by the customer reaches the prompt. */
export const headshotChoices = (o: { look?: string; clothing?: string }) => {
  const look = HEADSHOT_LOOKS.find((x) => x.key === o.look);
  const clothing = HEADSHOT_CLOTHING.find((x) => x.key === o.clothing);
  if (!look) throw new ImageToolError("Choose one of the looks.");
  if (!clothing) throw new ImageToolError("Choose one of the clothing options.");
  return { look, clothing };
};

/** Asks the AI to restyle the photo and keep the person the same. */
export const headshotPrompt = (look: { words: string }, clothing: { words: string }): string =>
  `A professional headshot of the same person in this photo, ${clothing.words}, against ${look.words}. Keep the face, hair, skin tone, age and expression exactly the same as in the photo. Head and shoulders, centred, looking at the camera. No text, no logos.`;

/** The AI's picture cropped to 4:5 around the face area (1200 x 1500) with the light levelled gently, as a PNG. */
export const finishHeadshot = async (data: Buffer): Promise<{ data: Buffer; width: number; height: number; mime: string }> => {
  try {
    const out = await sharp(data, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(HEADSHOT_SIZE.width, HEADSHOT_SIZE.height, { fit: "cover", position: "attention" })
      .normalise({ lower: 1, upper: 99 })
      .png()
      .toBuffer();
    return { data: out, width: HEADSHOT_SIZE.width, height: HEADSHOT_SIZE.height, mime: "image/png" };
  } catch {
    throw new ImageToolError("The AI service sent back something that is not a picture. Please try again.");
  }
};
