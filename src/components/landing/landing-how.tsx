"use client";
import { useRef } from "react";
import { ASSETS, at, LandingStage } from "./layer";
import { Lines } from "./lines";
import { useParallax } from "./use-parallax";

export type LandingHowProps = {
  heading: string;
  script: string;
  subtitle: string;
  steps: { title: string; text: string }[];
};

const STEP_X = [193, 544, 894];
const TEXT_X = [281, 631, 982];

/** Landing how it works: the planet background with parallax, three numbered steps and the ship. */
export function LandingHow(p: LandingHowProps) {
  const section = useRef<HTMLElement>(null);
  useParallax(section);
  /* eslint-disable @next/next/no-img-element -- absolutely placed design layers at exact sizes */
  return (
    <LandingStage
      height={1024}
      background="var(--landing-navy)"
      className="wl-how"
      sectionRef={section}
      behind={<div className="wl-planet-bg" aria-hidden="true"><img src={`${ASSETS}planet.webp`} alt="" loading="lazy" decoding="async" /></div>}
    >
      <svg className="wl-a" style={at({ x: 163, y: 48, w: 144, h: 128 })} viewBox="0 0 144 128" aria-hidden="true">
        <defs>
          <radialGradient id="wl-orbit-body" cx=".38" cy=".3" r=".8">
            <stop offset="0" style={{ stopColor: "var(--landing-orbit-light)" }} />
            <stop offset=".45" style={{ stopColor: "var(--landing-orbit-mid)" }} />
            <stop offset="1" style={{ stopColor: "var(--landing-orbit-deep)" }} />
          </radialGradient>
          <radialGradient id="wl-orbit-core" cx=".5" cy=".5" r=".5">
            <stop offset="0" style={{ stopColor: "var(--landing-orbit-glow)" }} />
            <stop offset="1" style={{ stopColor: "var(--landing-orbit-glow)", stopOpacity: 0 }} />
          </radialGradient>
        </defs>
        <ellipse cx="72" cy="66" rx="68" ry="22" transform="rotate(-24 72 66)" fill="none" style={{ stroke: "var(--landing-orbit-ring)" }} strokeWidth="5" />
        <circle cx="72" cy="64" r="36" fill="url(#wl-orbit-body)" style={{ stroke: "var(--landing-orbit-rim)" }} strokeWidth="3" />
        <circle cx="72" cy="64" r="16" fill="url(#wl-orbit-core)" />
        <ellipse cx="72" cy="66" rx="68" ry="22" transform="rotate(-24 72 66)" fill="none" style={{ stroke: "var(--landing-orbit-ring-hi)" }} strokeWidth="4" strokeDasharray="86 400" strokeDashoffset="-160" />
        <circle cx="31" cy="30" r="7" style={{ fill: "var(--landing-orbit-dot)" }} />
        <circle cx="118" cy="98" r="6" style={{ fill: "var(--landing-orbit-dot)" }} />
      </svg>
      <div className="wl-a wl-t wl-anton wl-white" style={at({ y: 50.56, fs: 102.1, lh: 102.1, x: 332 })}>{p.heading}</div>
      <div className="wl-a wl-t wl-script" style={at({ y: 106.28, fs: 46.37, lh: 46.37, x: 907 })}>{p.script}</div>
      <div className="wl-a wl-t wl-ssp wl-tc wl-white" style={at({ y: 182.88, fs: 36.07, lh: 36.07, x: 636 })}>{p.subtitle}</div>
      <svg className="wl-a" style={at({ x: 508, y: 262, w: 256, h: 26 })} viewBox="0 0 256 26" aria-hidden="true">
        <g fill="none" style={{ stroke: "var(--landing-ornament)" }} strokeWidth="1.6" strokeLinecap="round">
          <path d="M4 13h96c8 0 12-9 20-9M252 13H156c-8 0-12-9-20-9M100 13c8 0 12 9 20 9M156 13c-8 0-12 9-20 9M110 13l18-8 18 8-18 8z" />
        </g>
        <path d="M4 13l6-5 6 5-6 5zM240 13l6-5 6 5-6 5z" style={{ fill: "var(--landing-ornament)" }} />
      </svg>
      {STEP_X.map((x, i) => (
        <div key={`b${i}`} className="wl-a wl-badge" style={at({ x, y: 370, w: 162, h: 163 })}>
          <img src={`${ASSETS}badge-octagon.webp`} alt="" loading="lazy" decoding="async" />
          <span className="wl-orb" />
          <b>{i + 1}</b>
        </div>
      ))}
      {TEXT_X.map((x, i) => (
        <div key={`t${i}`}>
          <div className="wl-a wl-t wl-ssp wl-tc wl-stt wl-white" style={at({ y: 543.14, fs: 33.36, lh: 33.36, x })}>{p.steps[i]?.title}</div>
          <div className="wl-a wl-t wl-ssp wl-tc wl-white" style={at({ y: 589.02, fs: 20.83, lh: 24, x })}><Lines text={p.steps[i]?.text ?? ""} /></div>
        </div>
      ))}
      <img className="wl-a" src={`${ASSETS}sparkles.webp`} alt="" style={at({ x: 144, y: 790, w: 108 })} loading="lazy" decoding="async" />
      <img className="wl-a wl-z4" src={`${ASSETS}spaceship.webp`} alt="" style={at({ x: 417, y: 632, w: 695 })} loading="lazy" decoding="async" />
      <img className="wl-a wl-z4 wl-ship-fire" src={`${ASSETS}ship-flames.webp`} alt="" aria-hidden="true" style={at({ x: 417, y: 632, w: 695 })} loading="lazy" decoding="async" />
    </LandingStage>
  );
}
