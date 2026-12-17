/**
 * The emailed link of the free backdrop flow. It is a normal sign-in link with a few extra words in its callback address, so the sender can use
 * the "Free backdrop link" email and give the link a longer life than a plain sign-in link.
 */
export const FREE_FLOW_HOURS = 24;

export type FreeFlow = { brandName: string; name: string };

const clip = (s: string, n: number) => s.replace(/[\r\n]+/g, " ").trim().slice(0, n);

/** The callback path the person lands on after the link is opened. `next` is only used when the flow cannot finish. */
export const freeFlowCallback = (next: string, f: FreeFlow): string =>
  `/welcome?next=${encodeURIComponent(next)}&flow=free&b=${encodeURIComponent(clip(f.brandName, 80))}&n=${encodeURIComponent(clip(f.name, 100))}`;

/** Reads the extra words back out of the sign-in link. Null for an ordinary sign-in link. */
export const readFreeFlow = (url: string): FreeFlow | null => {
  try {
    const callback = new URL(url).searchParams.get("callbackURL");
    if (!callback) return null;
    const q = new URL(callback, "http://local.invalid").searchParams;
    if (q.get("flow") !== "free") return null;
    return { brandName: clip(q.get("b") ?? "", 80), name: clip(q.get("n") ?? "", 100) };
  } catch {
    return null;
  }
};
