"use client";
import { useRef } from "react";
import { safeHref } from "@/core/pages/safe";
import { ASSETS, at, LandingStage } from "./layer";
import { useCompareDrag } from "./use-compare";

export type LandingMeetProps = {
  heading: string;
  before: string;
  beforeAlt: string;
  after: string;
  afterAlt: string;
};

/** Landing meet: the creature holds a tilted phone; the visitor drags the slider on its screen. */
export function LandingMeet(p: LandingMeetProps) {
  const box = useRef<HTMLDivElement>(null);
  useCompareDrag(box);
  /* eslint-disable @next/next/no-img-element -- absolutely placed design layers at exact sizes */
  return (
    <LandingStage height={1052} background="var(--landing-white)" className="wl-meet">
      <div className="wl-a wl-t wl-anton" style={at({ y: 153.97, fs: 95.17, lh: 95.17, x: 158 })}>{p.heading}</div>
      <div className="wl-a wl-phonecrop" style={at({ x: 0, y: 308, w: 1280, h: 716 })}>
        <img src={`${ASSETS}creature-phone.webp`} alt="" loading="lazy" decoding="async" />
      </div>
      <div ref={box} className="wl-a wl-compare wl-c-meet" style={at({ x: 166, y: 454, w: 650, h: 509 }, { "--p0": "61.2%", "--p1": "67.4%" } as never)}>
        <img className="wl-ca" src={safeHref(p.before)} alt={p.beforeAlt} loading="lazy" decoding="async" />
        <div className="wl-cb"><img src={safeHref(p.after)} alt={p.afterAlt} loading="lazy" decoding="async" /></div>
        <span className="wl-cline" />
        <span className="wl-handle" role="slider" tabIndex={0} aria-label="Before and after" aria-valuemin={0} aria-valuemax={100} aria-valuenow={61}>
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <circle cx="20" cy="20" r="18" fill="var(--landing-white)" stroke="var(--landing-pink)" strokeWidth="3" />
            <path d="M17 13 8.5 20l8.5 7zM23 13l8.5 7-8.5 7z" fill="var(--landing-handle-arrow)" />
          </svg>
        </span>
        <div className="wl-a wl-ctrl" style={at({ x: 229, y: 313, w: 188, h: 45 }, { transform: "rotate(-4.54deg)" })}>
          <img className="wl-controls" src={`${ASSETS}call-controls.webp`} alt="" loading="lazy" decoding="async" />
        </div>
      </div>
      <img className="wl-a wl-z3 wl-logo-meet" src={`${ASSETS}logo-meet.webp`} alt="WaallooW" style={at({ x: 370, y: 94, w: 771 })} loading="lazy" decoding="async" />
    </LandingStage>
  );
}
