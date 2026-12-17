"use client";
import { type RefObject, useEffect } from "react";

/** Slow drift of a background while the section scrolls through the viewport: sets --par (0 to 1) on the section. */
export const useParallax = (section: RefObject<HTMLElement | null>) => {
  useEffect(() => {
    const el = section.current;
    if (!el || (typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
    let ticking = false;
    let raf = 0;
    const update = () => {
      ticking = false;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      el.style.setProperty("--par", Math.max(0, Math.min(1, (vh - r.top) / (vh + r.height))).toFixed(4));
    };
    const request = () => {
      if (ticking) return;
      ticking = true;
      raf = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    update();
    return () => {
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
      cancelAnimationFrame(raf);
    };
  }, [section]);
};
