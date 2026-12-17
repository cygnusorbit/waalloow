"use client";
import { type CSSProperties, useEffect, useRef } from "react";

const STEP_MS = 100; // one letter
const CARET_EVERY = 5; // steps: the caret blinks about every half second
const HOLD_FULL = 16; // steps to hold the finished text
const HOLD_EMPTY = 6; // steps to rest after it is erased
const HOLD_AFTER_BLUR = 4;

const reducedMotion = () => typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The email box. Its placeholder types itself in and out with a blinking caret.
 * It stops while the visitor is in the box or has typed (the box then shows the hint), pauses when scrolled out of view,
 * and stays still for visitors who ask for reduced motion.
 */
export function LandingSiteField({ id, style, typed, hint }: { id: string; style: CSSProperties; typed: string; hint: string }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const field = ref.current;
    if (!field || !typed || reducedMotion()) return;
    let n = 0;
    let dir = 1;
    let wait = 0;
    let caret = true;
    let tick = 0;
    let focused = false;
    let visible = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    const paint = () => { field.placeholder = typed.slice(0, n) + (caret ? "|" : "\u00a0"); };
    const step = () => {
      tick++;
      if (tick % CARET_EVERY === 0) caret = !caret;
      if (wait > 0) { wait--; paint(); return; }
      if (dir === 1) {
        if (n < typed.length) n++;
        else { dir = -1; wait = HOLD_FULL; }
      } else if (n > 0) n--;
      else { dir = 1; wait = HOLD_EMPTY; }
      paint();
    };
    const stop = () => { clearInterval(timer); timer = undefined; };
    const run = () => { if (!timer && !focused && visible && !field.value) timer = setInterval(step, STEP_MS); };
    const onFocus = () => { focused = true; stop(); field.placeholder = hint; };
    const onBlur = () => {
      focused = false;
      if (!field.value) { n = 0; dir = 1; wait = HOLD_AFTER_BLUR; }
      run();
    };
    const onInput = () => { stop(); if (!field.value) field.placeholder = hint; };
    field.addEventListener("focus", onFocus);
    field.addEventListener("blur", onBlur);
    field.addEventListener("input", onInput);
    const seen = new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? false;
      if (visible) run(); else stop();
    });
    seen.observe(field);
    return () => {
      stop();
      seen.disconnect();
      field.removeEventListener("focus", onFocus);
      field.removeEventListener("blur", onBlur);
      field.removeEventListener("input", onInput);
      field.placeholder = typed;
    };
  }, [typed, hint]);
  return <input ref={ref} id={id} name="email" className="wl-a wl-field" style={style} type="email" inputMode="email" autoComplete="email" placeholder={typed} />;
}
