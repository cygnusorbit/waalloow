/** Master-only "Custom code" block: raw HTML, CSS and JavaScript. It breaks the plain-text rule of the other blocks, so only the Master may add or change it. */
export const CUSTOM_CODE = "CustomCode";

type Block = { type?: unknown };

/** A stable text form of every CustomCode block in page data, used to tell whether a save changes any of them. */
export const customCodeOf = (data: unknown): string => {
  const d = data as { content?: unknown; zones?: Record<string, unknown> } | null;
  const lists = [d?.content, ...Object.values(d?.zones ?? {})];
  const blocks = lists.flatMap((l) => (Array.isArray(l) ? (l as Block[]) : [])).filter((b) => b?.type === CUSTOM_CODE);
  return JSON.stringify(blocks);
};
