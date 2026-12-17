/** The hero before/after wipe and stopwatch, as pure maths so it can be tested. Times are milliseconds. */
export const WIPE = 6200;
export const HOLD = 3000;
export const BACK = 3200;
export const CYCLE = WIPE + HOLD + BACK;
/** Length of the stopwatch ring (circle radius 51). */
export const CIRC = 320.44;
export const SWAP_AT = 500;

const ease = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/** Slide-back path with a bounce: sweep to about 65%, rebound toward the left, then on to the far right. */
const BOUNCE = [
  { to: 0.38, from: 0, val: 65, fn: easeOut },
  { to: 0.64, from: 65, val: 54, fn: ease },
  { to: 1.0, from: 54, val: 100, fn: ease },
];

const backPos = (b: number): number => {
  let prev = 0;
  for (const s of BOUNCE) {
    if (b <= s.to) return s.from + (s.val - s.from) * s.fn((b - prev) / (s.to - prev));
    prev = s.to;
  }
  return 100;
};

export type HeroFrame = { pos: number; offset: number; phase: "wipe" | "hold" | "back" };

/** Slider position (percent from the left) and ring offset at time t inside one cycle. */
export const frameAt = (t: number): HeroFrame => {
  if (t < WIPE) {
    const k = t / WIPE;
    return { pos: 100 * (1 - ease(k)), offset: CIRC * (1 - k), phase: "wipe" };
  }
  if (t < WIPE + HOLD) return { pos: 0, offset: 0, phase: "hold" };
  const b = (t - WIPE - HOLD) / BACK;
  return { pos: backPos(b), offset: CIRC * b, phase: "back" };
};
