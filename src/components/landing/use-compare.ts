"use client";
import { type RefObject, useEffect } from "react";
import { CYCLE, frameAt, SWAP_AT, WIPE, HOLD } from "./hero-timeline";

export type HeroPair = { before: string; after: string; beforeAlt: string; afterAlt: string };

const reducedMotion = () => typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Drag the round handle (mouse, touch, pen) or use the arrow keys to move the before/after line. */
export const useCompareDrag = (box: RefObject<HTMLElement | null>) => {
  useEffect(() => {
    const el = box.current;
    const handle = el?.querySelector<HTMLElement>(".wl-handle");
    if (!el || !handle) return;
    // The Meet slider sits inside a slanted phone screen: keep the whole handle and line inside it.
    const meet = el.classList.contains("wl-c-meet");
    const set = (p: number) => {
      if (meet) {
        const v = Math.max(6, Math.min(90, p - 2.5));
        el.style.setProperty("--p0", `${v}%`);
        el.style.setProperty("--p1", `${v + 6.2}%`);
        el.style.setProperty("--ph", `${v + 2.5}%`);
        handle.setAttribute("aria-valuenow", String(Math.round(v)));
        return;
      }
      const v = Math.max(4, Math.min(96, p));
      el.style.setProperty("--pos", `${v}%`);
      handle.setAttribute("aria-valuenow", String(Math.round(v)));
    };
    const fromX = (x: number) => {
      const r = el.getBoundingClientRect();
      set(((x - r.left) / r.width) * 100);
    };
    const onDown = (e: PointerEvent) => {
      handle.setPointerCapture(e.pointerId);
      const move = (ev: PointerEvent) => fromX(ev.clientX);
      const up = () => {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", up);
      };
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", up);
      e.preventDefault();
    };
    const onKey = (e: KeyboardEvent) => {
      const now = meet ? (parseFloat(getComputedStyle(el).getPropertyValue("--ph")) || 63.7) : (parseFloat(getComputedStyle(el).getPropertyValue("--pos")) || 50);
      if (e.key === "ArrowLeft") set(now - 5);
      else if (e.key === "ArrowRight") set(now + 5);
      else return;
      e.preventDefault();
    };
    handle.addEventListener("pointerdown", onDown);
    handle.addEventListener("keydown", onKey);
    return () => {
      handle.removeEventListener("pointerdown", onDown);
      handle.removeEventListener("keydown", onKey);
    };
  }, [box]);
};

type WipeArgs = {
  box: RefObject<HTMLElement | null>;
  ring: RefObject<SVGCircleElement | null>;
  group: RefObject<HTMLElement | null>;
  before: RefObject<HTMLImageElement | null>;
  after: RefObject<HTMLImageElement | null>;
  pairs: HeroPair[];
  enabled: boolean;
};

/** The hero: an auto-playing before/after wipe with a stopwatch ring that fills over the same time. Pauses while touched, when off screen, and for reduced motion. */
export const useHeroWipe = ({ box, ring, group, before, after, pairs, enabled }: WipeArgs) => {
  const pairsKey = JSON.stringify(pairs);
  useEffect(() => {
    const boxEl = box.current;
    const ringEl = ring.current;
    const grp = group.current;
    const imgBefore = before.current;
    const imgAfter = after.current;
    const list = JSON.parse(pairsKey) as HeroPair[];
    if (!enabled || !boxEl || !ringEl || !grp || !imgBefore || !imgAfter || list.length === 0 || reducedMotion()) return;

    list.forEach((p) => [p.before, p.after].forEach((u) => { new Image().src = u; }));
    let pairNo = 0;
    let start: number | null = null;
    let raf = 0;
    let visible = true;
    let paused = false;
    let resumeTimer: ReturnType<typeof setTimeout> | undefined;
    let popped = false;
    let swapped = false;
    let cycNo = 0;

    const show = (img: HTMLImageElement, src: string, alt: string) => { img.src = src; img.alt = alt; };
    const swapBefore = () => { const n = list[(pairNo + 1) % list.length]; show(imgBefore, n.before, n.beforeAlt); };
    const swapAfter = () => { pairNo = (pairNo + 1) % list.length; show(imgAfter, list[pairNo].after, list[pairNo].afterAlt); };

    const frame = (now: number) => {
      raf = 0;
      if (!visible || paused) return;
      if (start === null) start = now;
      const cyc = Math.floor((now - start) / CYCLE);
      if (cyc !== cycNo) { cycNo = cyc; swapAfter(); }
      const t = (now - start) % CYCLE;
      const f = frameAt(t);
      if (f.phase === "wipe") { popped = false; swapped = false; }
      if (f.phase === "hold") {
        if (!popped) { popped = true; grp.classList.remove("wl-pop"); void grp.offsetWidth; grp.classList.add("wl-pop"); }
        if (!swapped && t > WIPE + SWAP_AT && t < WIPE + HOLD) { swapped = true; swapBefore(); }
      }
      boxEl.style.setProperty("--pos", `${f.pos}%`);
      ringEl.setAttribute("stroke-dashoffset", f.offset.toFixed(2));
      raf = requestAnimationFrame(frame);
    };
    const stop = () => { if (raf) { cancelAnimationFrame(raf); raf = 0; } };
    const play = () => {
      if (raf || !visible || paused) return;
      start = null; swapped = false; cycNo = 0;
      show(imgBefore, list[pairNo].before, list[pairNo].beforeAlt);
      show(imgAfter, list[pairNo].after, list[pairNo].afterAlt);
      raf = requestAnimationFrame(frame);
    };
    const hold = () => { paused = true; clearTimeout(resumeTimer); stop(); };
    const release = () => {
      if (!paused) return;
      clearTimeout(resumeTimer);
      resumeTimer = setTimeout(() => { paused = false; play(); }, 4000);
    };

    boxEl.addEventListener("pointerdown", hold);
    boxEl.addEventListener("keydown", hold);
    boxEl.addEventListener("keyup", release);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    const io = typeof IntersectionObserver === "function"
      ? new IntersectionObserver((en) => { visible = en[0].isIntersecting; if (visible) play(); else stop(); })
      : null;
    io?.observe(boxEl);
    play();

    return () => {
      stop();
      clearTimeout(resumeTimer);
      io?.disconnect();
      boxEl.removeEventListener("pointerdown", hold);
      boxEl.removeEventListener("keydown", hold);
      boxEl.removeEventListener("keyup", release);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
    };
  }, [box, ring, group, before, after, pairsKey, enabled]);
};
