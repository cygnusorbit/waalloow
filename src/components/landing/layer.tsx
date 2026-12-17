import type { CSSProperties, ReactNode, Ref } from "react";
import { anton, itim, poiret, sourceSans } from "./fonts";
import "./landing.css";

/** Where a layer sits on the 1280 px design. Every number is in design pixels; the CSS scales them with --u. */
type Box = { x?: number; y?: number; w?: number; h?: number; fs?: number; lh?: number };

export const at = (box: Box, extra?: CSSProperties): CSSProperties => {
  const vars: Record<string, number> = {};
  for (const [k, v] of Object.entries(box)) if (typeof v === "number") vars[`--${k}`] = v;
  return { ...vars, ...extra } as CSSProperties;
};

export const ASSETS = "/landing/assets/";

/** One full-width section of the landing page: a 1280 px design stage that scales down on narrow screens. */
export function LandingStage({ height, background, className = "", sectionRef, behind, children }: { height: number; background: string; className?: string; sectionRef?: Ref<HTMLElement>; behind?: ReactNode; children: ReactNode }) {
  return (
    <section ref={sectionRef} className={`wl-sec ${anton.variable} ${sourceSans.variable} ${itim.variable} ${poiret.variable} ${className}`} style={{ "--bg": background } as CSSProperties}>
      {behind}
      <div className="wl-stage" style={{ "--sh": height } as CSSProperties}>
        {children}
      </div>
    </section>
  );
}
