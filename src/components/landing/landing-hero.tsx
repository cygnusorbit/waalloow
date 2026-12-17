"use client";
import { useId, useRef } from "react";
import { safeHref } from "@/core/pages/safe";
import { LandingCta } from "./landing-cta";
import { ASSETS, at, LandingStage } from "./layer";
import { Lines } from "./lines";
import { type HeroPair, useCompareDrag, useHeroWipe } from "./use-compare";

export type LandingHeroProps = {
  pillLabel: string;
  pillHref: string;
  headlineTop: string;
  headlineBottom: string;
  subtitle: string;
  siteLabel: string;
  sitePlaceholder: string;
  siteHint?: string;
  mailingListId?: string;
  buttonLabel: string;
  uploadLabel: string;
  uploadHref: string;
  perfectForLabel: string;
  playEffect: "yes" | "no";
  pairs: HeroPair[];
};

const img = (name: string) => `${ASSETS}${name}`;
const src = (v: string) => safeHref(v);

/** Landing hero: logo, headline, website box, and the before/after wipe with the stopwatch. Layout follows the 1280 px landing design. */
export function LandingHero(p: LandingHeroProps) {
  const svgId = useId();
  const box = useRef<HTMLDivElement>(null);
  const group = useRef<HTMLDivElement>(null);
  const ring = useRef<SVGCircleElement>(null);
  const before = useRef<HTMLImageElement>(null);
  const after = useRef<HTMLImageElement>(null);
  const first = p.pairs[0];
  useCompareDrag(box);
  useHeroWipe({ box, ring, group, before, after, pairs: p.pairs, enabled: p.playEffect === "yes" });

  /* eslint-disable @next/next/no-img-element -- absolutely placed design layers at exact sizes */
  return (
    <LandingStage height={1024} background="var(--landing-white)" className="wl-hero">
      <svg className="wl-a wl-smoke" style={at({ x: 0, y: 120, w: 1280, h: 330 })} viewBox="0 0 1280 330" aria-hidden="true">
        <defs>
          <filter id={`${svgId}bl`}><feGaussianBlur stdDeviation="9" /></filter>
          <linearGradient id={`${svgId}g1`} x1="0" x2="1">
            <stop offset="0" style={{ stopColor: "var(--landing-smoke-1)", stopOpacity: 0 }} />
            <stop offset=".25" style={{ stopColor: "var(--landing-smoke-2)", stopOpacity: 0.55 }} />
            <stop offset=".6" style={{ stopColor: "var(--landing-smoke-3)", stopOpacity: 0.5 }} />
            <stop offset="1" style={{ stopColor: "var(--landing-smoke-4)", stopOpacity: 0 }} />
          </linearGradient>
          <linearGradient id={`${svgId}g2`} x1="0" x2="1">
            <stop offset="0" style={{ stopColor: "var(--landing-smoke-5)", stopOpacity: 0 }} />
            <stop offset=".4" style={{ stopColor: "var(--landing-smoke-6)", stopOpacity: 0.5 }} />
            <stop offset="1" style={{ stopColor: "var(--landing-smoke-7)", stopOpacity: 0 }} />
          </linearGradient>
        </defs>
        <g filter={`url(#${svgId}bl)`} fill="none" strokeLinecap="round">
          <path d="M-20 90C120 40 230 150 400 150S640 90 820 140 1120 30 1300 60" stroke={`url(#${svgId}g1)`} strokeWidth="46" />
          <path d="M-20 190C140 140 250 250 440 230S700 170 880 230 1130 120 1300 160" stroke={`url(#${svgId}g2)`} strokeWidth="60" />
          <path d="M0 120C170 90 280 200 470 190S760 110 940 190 1140 90 1280 110" stroke={`url(#${svgId}g1)`} strokeWidth="22" opacity=".8" />
        </g>
      </svg>
      <img className="wl-a" src={img("icon-home.webp")} alt="" style={at({ x: 58, y: 38, w: 33 })} decoding="async" />
      <a className="wl-a wl-pill" href={safeHref(p.pillHref)} style={at({ x: 1115, y: 31, w: 117, h: 62 })}>
        <img src={img("btn-pill.webp")} alt="" />
        <span style={at({ fs: 13.56 })}>{p.pillLabel}</span>
      </a>
      <img className="wl-a wl-logo" src={img("logo-hero.webp")} alt="WaallooW" style={at({ x: 373, y: 31, w: 500 })} decoding="async" />
      <h1 className="wl-hl">
        <span className="wl-a wl-t wl-anton" style={at({ y: 167.62, fs: 106.36, lh: 106.36, x: 240 })}>{p.headlineTop}</span>
        <span className="wl-a wl-t wl-anton" style={at({ y: 277.11, fs: 101.5, lh: 101.5, x: 395 })}>{p.headlineBottom}</span>
      </h1>
      <p className="wl-a wl-t wl-ssp wl-tc" style={at({ y: 378.51, fs: 32.81, lh: 39, x: 641 })}>
        <Lines text={p.subtitle} />
      </p>
      <LandingCta {...p} x={394} y={470} waX={-77} arrowX={509} />
      <img className="wl-a" src={img("hero-phone-hands.webp")} alt="" style={at({ x: -11.6, y: 519.4, w: 1296.5 })} decoding="async" />
      <div ref={box} className="wl-a wl-compare wl-c-hero" style={at({ x: 292, y: 612, w: 686.5, h: 320 }, { "--pos": "65%" } as never)}>
        <img ref={before} className="wl-ca" src={src(first?.before ?? "")} alt={first?.beforeAlt ?? ""} decoding="async" />
        <div className="wl-cb"><img ref={after} src={src(first?.after ?? "")} alt={first?.afterAlt ?? ""} decoding="async" /></div>
        <span className="wl-cline" />
        <span className="wl-handle" role="slider" tabIndex={0} aria-label="Before and after" aria-valuemin={0} aria-valuemax={100} aria-valuenow={65}>
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <circle cx="20" cy="20" r="18" fill="var(--landing-white)" stroke="var(--landing-pink)" strokeWidth="3" />
            <path d="M17 13 8.5 20l8.5 7zM23 13l8.5 7-8.5 7z" fill="var(--landing-handle-arrow)" />
          </svg>
        </span>
        <div className="wl-a wl-ctrl" style={at({ x: 249, y: 257, w: 188, h: 45 })}><img className="wl-controls" src={img("call-controls.webp")} alt="" loading="lazy" decoding="async" /></div>
      </div>
      <img className="wl-a wl-island" src={img("phone-island.webp")} alt="" aria-hidden="true" style={at({ x: 293.65, y: 721.4, w: 37.74 })} decoding="async" />
      <div ref={group} className="wl-a wl-swgrp" style={at({ x: 0, y: 0, w: 1280, h: 1024 })}>
        <div className="wl-a wl-swdisc" style={at({ x: 259, y: 594, w: 138, h: 138 })} />
        <svg className="wl-a wl-swring" style={at({ x: 271, y: 606, w: 114, h: 114 })} viewBox="0 0 114 114" aria-hidden="true">
          <circle cx="57" cy="57" r="51" fill="none" stroke="var(--landing-purple)" strokeOpacity=".18" strokeWidth="6" transform="rotate(-90 57 57)" />
          <circle ref={ring} cx="57" cy="57" r="51" fill="none" stroke="var(--landing-purple)" strokeWidth="6" strokeLinecap="round" strokeDasharray="320.44" strokeDashoffset="0" transform="rotate(-90 57 57)" />
        </svg>
        <div className="wl-a wl-t wl-sw9" style={at({ x: 328, y: 620, fs: 66, lh: 66 })}>9</div>
        <div className="wl-a wl-t wl-sw9 wl-sw9s" style={at({ x: 326, y: 675, fs: 18, lh: 18 })}>sec</div>
        <img className="wl-a" src={img("stopwatch.webp")} alt="" style={at({ x: 235, y: 537, w: 186 })} decoding="async" />
      </div>
      <div className="wl-a wl-t wl-ssp wl-perfect" style={at({ y: 975.89, fs: 13.3, lh: 13.3, x: 507 })}>{p.perfectForLabel}</div>
      <img className="wl-a" src={img("apps-logos.webp")} alt="" style={at({ x: 576, y: 968, w: 196 })} loading="lazy" decoding="async" />
    </LandingStage>
  );
}
