"use client";
import { useEffect } from "react";

/** Runs the Master's script once after mount and undoes what it can on unmount: listeners, animation frames, nodes added to <body>. */
const runScript = (js: string): (() => void) => {
  const w = window;
  const d = document;
  let alive = true;
  const listeners: [EventTarget, string, EventListenerOrEventListenerObject, boolean | AddEventListenerOptions | undefined][] = [];
  const frames = new Set<number>();
  const rawFrame = w.requestAnimationFrame;
  const rawAddW = w.addEventListener;
  const rawAddD = d.addEventListener;
  const before = new Set(Array.from(d.body.children));

  const frame = (cb: FrameRequestCallback): number => {
    const id = rawFrame.call(w, (t) => {
      frames.delete(id);
      if (!alive) return;
      w.requestAnimationFrame = frame; // a loop that asks for its next frame stays tracked
      try { cb(t); } finally { w.requestAnimationFrame = rawFrame; }
    });
    frames.add(id);
    return id;
  };
  const track = (target: EventTarget, raw: typeof rawAddW) => function (this: EventTarget, type: string, fn: EventListenerOrEventListenerObject, opts?: boolean | AddEventListenerOptions) {
    listeners.push([target, type, fn, opts]);
    return raw.call(target, type, fn, opts);
  } as typeof rawAddW;

  w.requestAnimationFrame = frame;
  w.addEventListener = track(w, rawAddW);
  d.addEventListener = track(d, rawAddD) as typeof d.addEventListener;
  try {
    new Function(js)();
  } catch (e) {
    console.error("Custom code failed:", e);
  } finally {
    w.requestAnimationFrame = rawFrame;
    w.addEventListener = rawAddW;
    d.addEventListener = rawAddD;
  }
  return () => {
    alive = false;
    frames.forEach((id) => w.cancelAnimationFrame(id));
    listeners.forEach(([t, type, fn, opts]) => t.removeEventListener(type, fn, opts));
    Array.from(d.body.children).filter((n) => !before.has(n)).forEach((n) => n.remove());
  };
};

/** Renders the Master's HTML and CSS, then runs the JavaScript. Only the Master can save this block (see savePageAction). */
export function CustomCodeView({ html, css, js }: { html: string; css: string; js: string }) {
  useEffect(() => (js.trim() ? runScript(js) : undefined), [js, html]);
  return (
    <>
      {css ? <style dangerouslySetInnerHTML={{ __html: css }} /> : null}
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </>
  );
}
